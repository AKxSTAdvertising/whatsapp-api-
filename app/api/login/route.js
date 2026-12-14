import {ADMIN_COOKIE,CLIENT_COOKIE,adminCookieValue} from '@/lib/auth';
import {db} from '@/lib/supabase';
export const dynamic='force-dynamic';
export async function POST(req){
 const b=await req.json().catch(()=>({}));
 if(b.admin_password!==undefined || (b.password && !b.email)){const adminPassword=b.admin_password ?? b.password;if(!process.env.DASHBOARD_PASSWORD||adminPassword!==process.env.DASHBOARD_PASSWORD)return Response.json({error:'Admin password galat hai'},{status:401});const r=Response.json({ok:true,role:'owner'});r.headers.append('Set-Cookie',ADMIN_COOKIE+'='+adminCookieValue()+'; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=28800');return r}
 const email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');if(!email||!password)return Response.json({error:'Email and password required'},{status:400});
 const c=db();if(!c)return Response.json({error:'Supabase not configured'},{status:500});const {data,error}=await c.auth.signInWithPassword({email,password});if(error||!data.session)return Response.json({error:'Email ya password galat hai'},{status:401});
 const r=Response.json({ok:true,role:'client'});r.headers.append('Set-Cookie',CLIENT_COOKIE+'='+data.session.access_token+'; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age='+(data.session.expires_in||3600));return r
}
export async function DELETE(){const r=Response.json({ok:true});for(const n of [ADMIN_COOKIE,CLIENT_COOKIE])r.headers.append('Set-Cookie',n+'=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0');return r}