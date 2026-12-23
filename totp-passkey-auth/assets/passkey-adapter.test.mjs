import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {createPasskeyAdapter} from './passkey-adapter.mjs';

const rpID='example.test',origin='https://example.test';
const hash=x=>createHash('sha256').update(x).digest();
const b64=x=>Buffer.from(x).toString('base64url');
function cborHead(major,n) {
  if(n<24) return Buffer.from([major*32+n]);
  if(n<256) return Buffer.from([major*32+24,n]);
  const b=Buffer.alloc(3);b[0]=major*32+25;b.writeUInt16BE(n,1);return b;
}
// Minimal CBOR encoder for synthetic test fixtures only, not a production parser.
function cbor(x) {
  if(Number.isInteger(x))return cborHead(x>=0?0:1,x>=0?x:-1-x);
  if(Buffer.isBuffer(x))return Buffer.concat([cborHead(2,x.length),x]);
  if(typeof x==='string'){const b=Buffer.from(x);return Buffer.concat([cborHead(3,b.length),b]);}
  if(x instanceof Map)return Buffer.concat([cborHead(5,x.size),...[...x].flatMap(([k,v])=>[cbor(k),cbor(v)])]);
  throw Error('Fixture type not supported');
}
function client(type,challenge,from=origin){return Buffer.from(JSON.stringify({type,challenge,origin:from,crossOrigin:false}));}
function data(flags,counter){const b=Buffer.alloc(37);hash(rpID).copy(b);b[32]=flags;b.writeUInt32BE(counter,33);return b;}
test('synthetic ES256 passkey registration and signed assertion',async()=>{
  const a=createPasskeyAdapter({rpID,rpName:'Synthetic',origins:[origin]});
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const jwk=publicKey.export({format:'jwk'});
  const id=randomBytes(32),id64=b64(id),handle=randomBytes(16);
  const opts=await a.registrationOptions({userHandle:handle,userName:'synthetic-user',displayName:'Synthetic'});
  const cose=cbor(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(jwk.x,'base64url')],[-3,Buffer.from(jwk.y,'base64url')]]));
  const idLen=Buffer.alloc(2);idLen.writeUInt16BE(id.length);
  const authData=Buffer.concat([data(0x45,0),Buffer.alloc(16),idLen,id,cose]);
  const att=cbor(new Map([['fmt','none'],['attStmt',new Map()],['authData',authData]]));
  const registration={id:id64,rawId:id64,type:'public-key',clientExtensionResults:{},response:{attestationObject:b64(att),clientDataJSON:b64(client('webauthn.create',opts.challenge)),transports:['internal']}};
  const info=await a.verifyRegistration(registration,opts.challenge);
  assert.equal(info.credential.id,id64);
  await assert.rejects(a.verifyRegistration(registration,b64(randomBytes(32))));
  const get=await a.authenticationOptions();
  const cd=client('webauthn.get',get.challenge),ad=data(0x05,1);
  const signature=sign('sha256',Buffer.concat([ad,hash(cd)]),privateKey);
  const assertion={id:id64,rawId:id64,type:'public-key',clientExtensionResults:{},response:{authenticatorData:b64(ad),clientDataJSON:b64(cd),signature:b64(signature),userHandle:b64(handle)}};
  assert.equal((await a.verifyAuthentication(assertion,get.challenge,info.credential)).newCounter,1);
  await assert.rejects(a.verifyAuthentication(assertion,b64(randomBytes(32)),info.credential));
  const wrongOrigin={...assertion,response:{...assertion.response,clientDataJSON:b64(client('webauthn.get',get.challenge,'https://evil.example.test'))}};
  await assert.rejects(a.verifyAuthentication(wrongOrigin,get.challenge,info.credential));
  const corrupted=Buffer.from(signature);corrupted[corrupted.length-1]^=1;
  await assert.rejects(a.verifyAuthentication({...assertion,response:{...assertion.response,signature:b64(corrupted)}},get.challenge,info.credential));
});
test('RP config must use a trusted matching origin',()=>{
  assert.throws(()=>createPasskeyAdapter({rpID,rpName:'Synthetic',origins:['https://other.test']}));
});
