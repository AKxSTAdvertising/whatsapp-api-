import {createHmac,timingSafeEqual} from 'node:crypto';
export const secret=()=>process.env.WA_APP_SECRET||process.env.META_APP_SECRET;
export function verified(raw,signature,key){
 if(!key||!/^sha256=[0-9a-f]{64}$/.test(signature||''))return false;
 return timingSafeEqual(Buffer.from(signature.slice(7),'hex'),createHmac('sha256',key).update(raw).digest())
}
export function unsubscribe(text){
 return /\b(stop|unsubscribe|cancel subscription|opt[\s_-]?out|remove me|do not (?:contact|message|send|text)|don['’]?t (?:message|send|contact|text)|(?:msg|message|messages) mat (?:bhej\w*|kar\w*)|band karo)\b|मैसेज मत भेज|बंद करो/i.test(text)
}
export function denied(c,category,now=Date.now()){
 if(c?.blocked_at)return 'Contact opted out.';
 if(!category){
  const age=now-Date.parse(c?.verified_inbound);
  return age>=0&&age<86400000?null:'No verified customer reply within 24 hours. Use an approved template with consent.'
 }
 if(!c?.opted_in||!c.consent_at||!c.consent_source||!c.consent_proof)return 'Record permission in Contacts first.';
 if(!['UTILITY','AUTHENTICATION','MARKETING'].includes(category)||![category,'ALL'].includes(c.consent_scope))return 'Consent does not cover this category.';
 return null
}
export function limitLabel(tier){
 const s=String(tier??'').replace(/^TIER_/,'');
 if(s==='UNLIMITED')return 'Unlimited';
 const m=s.match(/^(\d+)(K|M)?$/);
 return m?Number(m[1])*(m[2]==='K'?1000:m[2]==='M'?1000000:1):null
}
