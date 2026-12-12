import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';
import { db } from '@/lib/supabase';
export const ADMIN_COOKIE='avnor_admin', CLIENT_COOKIE='avnor_client';
function sig(v){const s=process.env.AUTH_SECRET;if(!s)throw new Error('AUTH_SECRET missing');return createHmac('sha256',s).update(v).digest('hex')}
export function adminCookieValue(){const v='super-admin';return v+'.'+sig(v)}
function valid(v,s){if(!v||!s)return false;const a=Buffer.from(sig(v)),b=Buffer.from(s);return a.length===b.length&&timingSafeEqual(a,b)}
export async function getAuthContext(){
 const jar=cookies(), raw=jar.get(ADMIN_COOKIE)?.value||'', [v,s]=raw.split('.');
 if(v==='super-admin'&&valid(v,s)){const c=db();const {data:w}=await c.from('workspaces').select('id').eq('slug','avnor-legacy').maybeSingle();return {admin:true,role:'owner',workspaceId:w?.id||null,account:null}}
 const token=jar.get(CLIENT_COOKIE)?.value;if(!token)return null;const c=db();if(!c)return null;
 const {data:u,error}=await c.auth.getUser(token);if(error||!u?.user)return null;
 const {data:m}=await c.from('workspace_members').select('workspace_id,role').eq('user_id',u.user.id).maybeSingle();if(!m)return null;
 const {data:w}=await c.from('workspaces').select('status').eq('id',m.workspace_id).maybeSingle();if(w?.status!=='active')return null;
 const {data:a}=await c.from('whatsapp_accounts').select('*').eq('workspace_id',m.workspace_id).eq('status','active').limit(1).maybeSingle();
 return {admin:false,role:m.role,workspaceId:m.workspace_id,user:u.user,account:a}
}
export async function guard(){return await getAuthContext()?null:Response.json({error:'Login zaroori hai'},{status:401})}
export async function adminGuard(){const c=await getAuthContext();return c?.admin?null:Response.json({error:'Super Admin access required'},{status:403})}
