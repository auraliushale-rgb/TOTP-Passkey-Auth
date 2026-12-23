// Portable verification adapter. The caller must enforce the session/challenge
// lifecycle, transaction, rate limit and user/credential bindings in the skill.
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
export function createPasskeyAdapter(config) {
  const {rpID,rpName,origins}=config;
  if(typeof rpID!=='string'||!rpID||typeof rpName!=='string'||!rpName||!Array.isArray(origins)||!origins.length)throw Error('Explicit RP configuration is required');
  for(const origin of origins) {
    const url=new URL(origin);
    if(url.origin!==origin || (url.protocol!=='https:'&&!(url.protocol==='http:'&&url.hostname==='localhost')) || !(url.hostname===rpID||url.hostname.endsWith('.'+rpID))) throw Error('Origin/RP mismatch');
  }
  return {
    registrationOptions({userHandle,userName,displayName}) {
      if(!(userHandle instanceof Uint8Array)||userHandle.length<1||userHandle.length>64)throw Error('Stable binary user handle required');
      return generateRegistrationOptions({rpName,rpID,userID:userHandle,userName,userDisplayName:displayName,attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},supportedAlgorithmIDs:[-7,-257,-8]});
    },
    async verifyRegistration(response,expectedChallenge) {
      if(!expectedChallenge)throw Error('Missing challenge');
      const result=await verifyRegistrationResponse({response,expectedChallenge,expectedOrigin:origins,expectedRPID:rpID,requireUserVerification:true});
      if(!result.verified||!result.registrationInfo)throw Error('Registration rejected');
      return result.registrationInfo; // persist credential.id, credential.publicKey, credential.counter and metadata
    },
    authenticationOptions(allowCredentials) {
      return generateAuthenticationOptions({rpID,userVerification:'required',...(allowCredentials?{allowCredentials}:{})});
    },
    async verifyAuthentication(response,expectedChallenge,credential) {
      if(!expectedChallenge||!credential?.id||response?.id!==credential.id)throw Error('Missing or mismatched credential');
      const result=await verifyAuthenticationResponse({response,expectedChallenge,expectedOrigin:origins,expectedRPID:rpID,credential,requireUserVerification:true});
      if(!result.verified)throw Error('Authentication rejected');
      return result.authenticationInfo; // update newCounter/backup metadata atomically before session issuance
    }
  };
}
