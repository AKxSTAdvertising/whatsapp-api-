import {hash,same,session,owner} from '@/lib/auth';
import {db} from '@/lib/supabase';
export const dynamic='force-dynamic';
const cookie='; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=';
export async function POST(req){
 const b=await req.json().catch(()=>({}));
 const p=String(b.admin_password??b.password??'');
 let key=process.env.DASHBOARD_PASSWORD,id=owner,valid=false;
 if(b.email){
  if(!db())return Response.json({error:'Database unavailable'},{status:503});
  const {data:a}=await db().from('wa_clients').select('id,password_hash').eq('email',String(b.email).trim().toLowerCase()).eq('status','active').maybeSingle();
  key=a?.password_hash;id=a?.id;
  valid=same(await hash(p,key?.split(':')[0]),key);
 }else valid=!!key&&same(p,key);
 if(!valid)return Response.json({error:'Invalid credentials'},{status:401});
 return Response.json({ok:true,role:id===owner?'owner':'client'},{headers:{'Set-Cookie':'wa_session='+session(id,key)+cookie+28800}})
}
export async function DELETE(){return Response.json({ok:true},{headers:{'Set-Cookie':'wa_session='+cookie+'0'}})}
