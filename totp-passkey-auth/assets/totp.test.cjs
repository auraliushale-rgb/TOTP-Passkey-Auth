const {test}=require('node:test'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const t=require('./totp.cjs');
const seed=t.encodeBase32(Buffer.from('12345678901234567890'));
test('RFC 6238 SHA1 values reduced to six digits and replay window',()=>{
  const known=[[59,'287082'],[1111111109,'081804'],[1111111111,'050471'],[1234567890,'005924'],[2000000000,'279037'],[20000000000,'353130']];
  for(const [time,code] of known) {const step=Math.floor(time/30);assert.equal(t.hotp(seed,step),code);assert.deepEqual(t.verifyTotp({seed,code,nowMs:time*1000,lastStep:step-1,window:0}),{valid:true,step});assert.equal(t.verifyTotp({seed,code,nowMs:time*1000,lastStep:step,window:0}).valid,false);}
  assert.equal(t.verifyTotp({seed,code:'287082',nowMs:60000,window:1}).valid,true);
  assert.equal(t.verifyTotp({seed,code:'287082',nowMs:90000,window:1}).valid,false);
  assert.equal(t.verifyTotp({seed,code:'abc123',nowMs:59000}).valid,false);
});
test('encrypted seed requires secret key and correct context',()=>{
  const key=crypto.randomBytes(32);const x=t.encryptSeed(seed,key,'synthetic-owner:credential');const y=t.encryptSeed(seed,key,'synthetic-owner:credential');
  assert.notEqual(x,y); assert.equal(t.decryptSeed(x,key,'synthetic-owner:credential'),seed);
  assert.equal(t.decryptSeed(x,key,'other-owner:credential'),null);
  assert.equal(t.decryptSeed(x,crypto.randomBytes(32),'synthetic-owner:credential'),null);
  const parts=x.split('.');const b=Buffer.from(parts[3],'base64url'); b[0]^=1;parts[3]=b.toString('base64url');
  assert.equal(t.decryptSeed(parts.join('.'),key,'synthetic-owner:credential'),null);
});
test('recovery generation and owner-bound HMAC',()=>{
  const key=crypto.randomBytes(32),codes=t.generateRecoveryCodes();assert.equal(codes.length,8);assert.equal(new Set(codes).size,8);
  const c=codes[0];assert.equal(t.hashRecoveryCode('A',c,key),t.hashRecoveryCode('A',c.toLowerCase().replaceAll('-',''),key));assert.notEqual(t.hashRecoveryCode('A',c,key),t.hashRecoveryCode('B',c,key));assert.equal(t.hashRecoveryCode('A','bad',key),null);
  assert.equal(t.generateSeed().length,32);assert.match(t.otpAuthUri({seed,issuer:'Example',account:'student@example.test'}),/algorithm=SHA1&digits=6&period=30$/);
});
