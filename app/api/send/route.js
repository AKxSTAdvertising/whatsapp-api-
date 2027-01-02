import {denied,secret} from '@/lib/policy.mjs';
import {wa,normalizeNumber,buildTemplateMessage,buildTextMessage,waError} from '@/lib/wa';
import {db} from '@/lib/supabase';
import {getAuthContext} from '@/lib/auth';
import {accountConfig} from '@/lib/tenant';
export const dynamic='force-dynamic';
export async function POST(req){
 const ctx=await getAuthContext();if(!ctx)return Response.json({error:'Login zaroori hai'},{status:401});
 const account=accountConfig(ctx);if(!account.phoneNumberId||!account.token)return Response.json({error:'WhatsApp account connected nahi hai.'},{status:400});
 const body=await req.json().catch(()=>({})),to=normalizeNumber(body.to);if(!to)return Response.json({error:'Invalid recipient number.'},{status:400});
 const isTemplate=body.mode==='template';if(isTemplate&&!body.template)return Response.json({error:'Select a message template.'},{status:400});if(!isTemplate&&!String(body.text||'').trim())return Response.json({error:'Message cannot be empty.'},{status:400});
 const fail=error=>Response.json({error},{status:403});
 if(!secret())return fail('Webhook signing secret missing. Sending paused for opt-out safety.');
 const c=db();
 if(body.campaignId){
  const {data:camp}=await c.from('wa_campaigns').select('id').eq('workspace_id',ctx.workspaceId).eq('id',body.campaignId).eq('status','running').eq('template_name',body.template).maybeSingle();
  if(!camp||!isTemplate)return fail('Invalid campaign');
 }
 let category=null;
 if(isTemplate){
  const r=await wa(account.wabaId+'/message_templates?fields=name,status,language,category&name='+encodeURIComponent(body.template),{},account);
  const t=r.ok&&r.data.data?.find(x=>x.status==='APPROVED'&&x.name===body.template&&x.language===body.language);
  if(!t?.category)return fail('Approved template and language could not be verified.');
  category=t.category;
 }
 const {data:contact,error}=await c.from('wa_contacts').select('*').eq('workspace_id',ctx.workspaceId).eq('wa_id',to).maybeSingle();
 if(error)return fail('Consent lookup failed');
 const reason=denied(contact,category);
 if(reason)return fail(reason);
 const payload=isTemplate?buildTemplateMessage(to,body.template,body.language,body.vars||[]):buildTextMessage(to,body.text||'');
 const result=await wa(account.phoneNumberId+'/messages',{method:'POST',body:payload},account),wamid=result.data?.messages?.[0]?.id||null,errorText=result.ok?null:waError(result.data);
 let dbError=null;
 const ins=await c.from('wa_messages').insert({workspace_id:ctx.workspaceId,wa_id:to,direction:'out',kind:isTemplate?'template':'text',body:isTemplate?'['+body.template+'] '+(body.vars||[]).join(' | '):body.text,template_name:isTemplate?body.template:null,wamid,status:result.ok?'sent':'failed',error:errorText,campaign_id:body.campaignId||null});
 if(ins.error){dbError=ins.error.message;console.error('Outgoing DB insert:',dbError)}
 if(result.ok){const cu=await c.from('wa_contacts').upsert({workspace_id:ctx.workspaceId,wa_id:to,last_outbound:new Date().toISOString()},{onConflict:'workspace_id,wa_id'});if(cu.error)console.error('Contact upsert:',cu.error.message)}
 if(!result.ok)return Response.json({ok:false,error:errorText,to,databaseError:dbError},{status:400});
 return Response.json({ok:true,to,wamid,databaseSaved:!dbError,databaseError:dbError});
}

