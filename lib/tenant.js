import {decryptSecret} from '@/lib/crypto';
export function accountConfig(ctx){
 if(ctx?.account)return {token:decryptSecret(ctx.account.access_token_ciphertext),phoneNumberId:ctx.account.phone_number_id,wabaId:ctx.account.waba_id,apiVersion:process.env.WA_API_VERSION||'v23.0',verifyToken:ctx.account.verify_token};
 if(ctx?.admin)return {token:process.env.WA_TOKEN,phoneNumberId:process.env.WA_PHONE_NUMBER_ID,wabaId:process.env.WA_WABA_ID,apiVersion:process.env.WA_API_VERSION||'v23.0',verifyToken:process.env.WA_VERIFY_TOKEN};
 return {};
}
export function accountReady(ctx){const a=accountConfig(ctx);return Boolean(a.token&&a.phoneNumberId&&a.wabaId)}

