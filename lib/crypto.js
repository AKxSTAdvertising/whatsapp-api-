import {createCipheriv,createDecipheriv,randomBytes} from 'crypto';
function getKey(){const v=process.env.APP_ENCRYPTION_KEY||'';if(!/^[a-f0-9]{64}$/i.test(v))throw new Error('APP_ENCRYPTION_KEY must be 64 hex characters');return Buffer.from(v,'hex')}
export function encryptSecret(value){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',getKey(),iv),data=Buffer.concat([c.update(String(value),'utf8'),c.final()]);return [iv.toString('base64'),c.getAuthTag().toString('base64'),data.toString('base64')].join('.')}
export function decryptSecret(value){const [iv,tag,data]=String(value||'').split('.');if(!iv||!tag||!data)throw new Error('Invalid encrypted token');const d=createDecipheriv('aes-256-gcm',getKey(),Buffer.from(iv,'base64'));d.setAuthTag(Buffer.from(tag,'base64'));return Buffer.concat([d.update(Buffer.from(data,'base64')),d.final()]).toString('utf8')}

