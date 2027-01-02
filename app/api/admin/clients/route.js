import {db} from '@/lib/supabase';
import {adminGuard,hash,owner} from '@/lib/auth';
import {encryptSecret} from '@/lib/crypto';
import {wa} from '@/lib/wa';
export const dynamic='force-dynamic';
const bad=error=>Response.json({error},{status:400});
export async function GET(){
 const deny=await adminGuard();if(deny)return deny;
 const {data,error}=await db().from('wa_clients').select('id,name,email,display_phone_number,status').order('created_at',{ascending:false});
 return error?bad('Cannot load clients'):Response.json({clients:data})
}
export async function POST(req){
 const deny=await adminGuard();if(deny)return deny;
 const b=await req.json(),name=b.name?.trim(),email=b.email?.trim().toLowerCase(),phone=b.phone_number_id?.trim(),waba=b.waba_id?.trim(),token=b.access_token?.trim();
 if(!name||!email||!token||!(b.password?.length>=12)||![phone,waba].every(v=>/^\d+$/.test(v))||phone===process.env.WA_PHONE_NUMBER_ID||waba===process.env.WA_WABA_ID)return bad('Provide a separate authorized client account and a 12+ character password.');
 const r=await wa(waba+'/phone_numbers?fields=id,display_phone_number&limit=100',{},{token});
 const number=r.data?.data?.find(x=>x.id===phone);
 if(!r.ok||!number)return bad('Cannot verify number ownership with this WABA and token.');
 const {error}=await db().from('wa_clients').insert({name,email,password_hash:await hash(b.password),phone_number_id:phone,waba_id:waba,display_phone_number:number.display_phone_number,access_token_ciphertext:encryptSecret(token)});
 return error?bad('Check duplicate email or phone ID.'):Response.json({ok:true})
}
export async function PATCH(req){
 const deny=await adminGuard();if(deny)return deny;
 const {id,status}=await req.json();
 if(!id||!['active','suspended'].includes(status))return bad('Invalid request');
 const {error}=await db().from('wa_clients').update({status}).eq('id',id).neq('id',owner).select('id').single();
 return error?bad('Unable to change access'):Response.json({ok:true})
}
