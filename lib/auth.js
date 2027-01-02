import {cookies} from 'next/headers';
import {createHmac,timingSafeEqual,scrypt,randomBytes} from 'node:crypto';
import {promisify} from 'node:util';
import {db} from '@/lib/supabase';
export const owner='00000000-0000-4000-8000-000000000001';
export async function hash(p,salt=randomBytes(16).toString('hex')){
 return salt+':'+(await promisify(scrypt)(p,salt,64)).toString('hex')
}
export function same(a,b){
 const x=Buffer.from(String(a)),y=Buffer.from(String(b));
 return x.length===y.length&&timingSafeEqual(x,y)
}
export function session(id,key,exp=Date.now()+28800000){
 const v=id+'.'+exp;
 return v+'.'+createHmac('sha256',process.env.AUTH_SECRET).update(v+':'+key).digest('hex')
}
export async function getAuthContext(){
 const token=cookies().get('wa_session')?.value||'';
 const [id,exp]=token.split('.');
 if(!id||!(Number(exp)>Date.now()))return null;
 if(id===owner)return process.env.DASHBOARD_PASSWORD&&same(token,session(id,process.env.DASHBOARD_PASSWORD,exp))?{admin:true,workspaceId:id}:null;
 if(!db())return null; const {data:a}=await db().from('wa_clients').select('*').eq('id',id).eq('status','active').maybeSingle();
 if(!a?.password_hash||!same(token,session(id,a.password_hash,exp)))return null;
 return {admin:false,workspaceId:id,account:a}
}
export async function adminGuard(){return (await getAuthContext())?.admin?null:Response.json({error:'Owner access required'},{status:403})}
