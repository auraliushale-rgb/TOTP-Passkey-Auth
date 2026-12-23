'use strict';
const crypto = require('node:crypto');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function encodeBase32(bytes) {
  let x = 0, bits = 0, out = '';
  for (const byte of bytes) {
    x = (x << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; out += B32[(x >>> bits) & 31]; }
  }
  if (bits) out += B32[(x << (5 - bits)) & 31];
  return out;
}
function decodeBase32(seed) {
  const s = String(seed || '').toUpperCase();
  if (!/^[A-Z2-7]+$/.test(s)) throw new Error('Invalid seed');
  let x = 0, bits = 0; const out = [];
  for (const char of s) {
    x = (x << 5) | B32.indexOf(char); bits += 5;
    if (bits >= 8) { bits -= 8; out.push((x >>> bits) & 255); }
  }
  const bytes = Buffer.from(out);
  if (bytes.length < 20 || encodeBase32(bytes) !== s) throw new Error('Invalid seed');
  return bytes;
}
function generateSeed() { return encodeBase32(crypto.randomBytes(20)); }
function hotp(seed, step) {
  if (!Number.isSafeInteger(step) || step < 0) throw new Error('Invalid step');
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const digest = crypto.createHmac('sha1', decodeBase32(seed)).update(counter).digest();
  return String((digest.readUInt32BE(digest[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
function verifyTotp({seed, code, lastStep = -1, nowMs = Date.now(), window = 1}) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code) ||
      !Number.isSafeInteger(lastStep) || lastStep < -1 ||
      !Number.isSafeInteger(window) || window < 0 || window > 1 ||
      !Number.isSafeInteger(nowMs) || nowMs < 0) return {valid:false};
  const current = Math.floor(nowMs / 30000);
  try {
    for (let step = current - window; step <= current + window; step++) {
      if (step < 0 || step <= lastStep) continue;
      if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(hotp(seed, step)))) return {valid:true,step};
    }
  } catch {}
  return {valid:false};
}
function otpAuthUri({seed,issuer,account}) {
  decodeBase32(seed);
  if (!issuer || !account || String(issuer).includes(':') || String(account).includes(':')) throw new Error('Invalid issuer or account');
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${encodeURIComponent(seed)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
function assertKey(key) { if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Dedicated 32-byte key required'); }
function aad(context) { if (typeof context !== 'string' || !context) throw new Error('Credential context required'); return Buffer.from('totp-v1:'+context); }
function encryptSeed(seed,key,context) {
  decodeBase32(seed); assertKey(key);
  const iv=crypto.randomBytes(12); const c=crypto.createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});
  c.setAAD(aad(context)); const ct=Buffer.concat([c.update(seed,'utf8'),c.final()]);
  return ['v1',iv.toString('base64url'),c.getAuthTag().toString('base64url'),ct.toString('base64url')].join('.');
}
function decryptSeed(envelope,key,context) {
  try {
    assertKey(key); const [v,i,t,c,...extra]=String(envelope).split('.');
    if (v!=='v1'||extra.length||![i,t,c].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]+$/.test(x))) return null;
    const iv=Buffer.from(i,'base64url'),tag=Buffer.from(t,'base64url');
    if(iv.length!==12||tag.length!==16) return null;
    const d=crypto.createDecipheriv('aes-256-gcm',key,iv,{authTagLength:16});d.setAAD(aad(context));d.setAuthTag(tag);
    const seed=Buffer.concat([d.update(Buffer.from(c,'base64url')),d.final()]).toString('utf8');decodeBase32(seed);
    return seed;
  }catch{return null}
}
function generateRecoveryCodes(count=8) {
  if(!Number.isInteger(count)||count<1||count>32) throw new Error('Invalid count');
  const codes=new Set();
  while(codes.size<count) { let raw=''; for(let i=0;i<16;i++) raw+=RECOVERY[crypto.randomInt(RECOVERY.length)];codes.add(raw.match(/.{4}/g).join('-')); }
  return [...codes];
}
function hashRecoveryCode(owner,raw,key) {
  assertKey(key);if(typeof owner!=='string'||!owner)throw new Error('Owner required');
  const s=String(raw||'').toUpperCase().replace(/[\s-]/g,'');
  if(s.length!==16||[...s].some(ch=>!RECOVERY.includes(ch))) return null;
  return crypto.createHmac('sha256',key).update(JSON.stringify(['recovery-v1',owner,s])).digest('hex');
}
module.exports={encodeBase32,decodeBase32,generateSeed,hotp,verifyTotp,otpAuthUri,encryptSeed,decryptSeed,generateRecoveryCodes,hashRecoveryCode};
