import {db} from '@/lib/supabase';
import {adminGuard} from '@/lib/auth';
import {encryptSecret} from '@/lib/crypto';
export const dynamic='force-dynamic';
export async function GET(){const denied=await adminGuard();if(denied)return denied;const {data,error}=await db().from('workspaces').select('id,name,slug,status,created_at,whatsapp_accounts(id,label,display_phone_number,phone_number_id,status),workspace_members(id,user_id,role)').order('created_at',{ascending:false});if(error)return Response.json({error:error.message},{status:500});return Response.json({clients:data||[]})}
export async function POST(req){
 const denied=await adminGuard();if(denied)return denied;const b=await req.json().catch(()=>({}));
 const name=String(b.name||'').trim(),email=String(b.email||'').trim().toLowerCase(),password=String(b.password||''),phone=String(b.phone_number_id||'').trim(),waba=String(b.waba_id||'').trim(),token=String(b.access_token||'');
 if(!name||!email||password.length<10||!phone||!waba||!token)return Response.json({error:'Name, email, password (10+ chars), Phone Number ID, WABA ID and access token required.'},{status:400});
 const c=db();try{
  const {data:u,error:ue}=await c.auth.admin.createUser({email,password,email_confirm:true});if(ue)throw ue;
  const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+u.user.id.slice(0,8);
  const {data:w,error:we}=await c.from('workspaces').insert({name,slug}).select('id').single();if(we)throw we;
  const {error:me}=await c.from('workspace_members').insert({workspace_id:w.id,user_id:u.user.id,role:'client'});if(me)throw me;
  const {error:ae}=await c.from('whatsapp_accounts').insert({workspace_id:w.id,label:b.account_label||'WhatsApp',phone_number_id:phone,waba_id:waba,display_phone_number:b.display_phone_number||null,access_token_ciphertext:encryptSecret(token),api_version:b.api_version||'v23.0',verify_token:b.verify_token||null});if(ae)throw ae;
  return Response.json({ok:true,workspace_id:w.id,email},{status:201})
 }catch(e){return Response.json({error:e.message||'Client creation failed'},{status:400})}
}
