import { wa, normalizeNumber, buildTemplateMessage, buildTextMessage, waError } from '@/lib/wa';
import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';
export const dynamic='force-dynamic';
export async function POST(req){
 const stop=guard();if(stop)return stop;
 const body=await req.json().catch(()=>({}));
 const to=normalizeNumber(body.to);if(!to)return Response.json({error:'Invalid recipient number.'},{status:400});
 const isTemplate=body.mode==='template';if(isTemplate&&!body.template)return Response.json({error:'Select a message template.'},{status:400});if(!isTemplate&&!String(body.text||'').trim())return Response.json({error:'Message cannot be empty.'},{status:400});
 const client=db();
 if(!client)return Response.json({error:'Contact checks unavailable'},{status:503});
 const {data:person,error}=await client.from('contacts').select('opted_in,last_inbound').eq('wa_id',to).maybeSingle();
 if(error||person?.opted_in===false)return Response.json({error:'Contact opted out or unavailable'},{status:403});
 if(!isTemplate){
  const age=Date.now()-Date.parse(person?.last_inbound);
  if(!(age>=0&&age<86400000))return Response.json({error:'No incoming message within 24 hours. Use an approved template with consent.'},{status:403})
 }else{
  const r=await wa(process.env.WA_WABA_ID+'/message_templates?fields=name,status,language&name='+encodeURIComponent(body.template));
  if(!r.ok||!r.data.data?.some(x=>x.name===body.template&&x.language===body.language&&x.status==='APPROVED'))return Response.json({error:'Cannot verify approved template and language.'},{status:403})
 }
 const payload=isTemplate?buildTemplateMessage(to,body.template,body.language,body.vars||[]):buildTextMessage(to,body.text||'');
 const result=await wa(`${process.env.WA_PHONE_NUMBER_ID}/messages`,{method:'POST',body:payload});const wamid=result.data?.messages?.[0]?.id||null;const errorText=result.ok?null:waError(result.data);
 let dbError=null;
 if(client){const ins=await client.from('messages').insert({wa_id:to,direction:'out',kind:isTemplate?'template':'text',body:isTemplate?`[${body.template}] ${(body.vars||[]).join(' | ')}`:body.text,template_name:isTemplate?body.template:null,wamid,status:result.ok?'sent':'failed',error:errorText,campaign_id:body.campaignId||null});if(ins.error){dbError=ins.error.message;console.error('Outgoing DB insert:',ins.error.message,ins.error.code)}
 if(result.ok){const cu=await client.from('contacts').upsert({wa_id:to,last_outbound:new Date().toISOString()},{onConflict:'wa_id'});if(cu.error)console.error('Outgoing contact upsert:',cu.error.message)}
 }else{dbError='Supabase environment variables are missing';console.error(dbError)}
 if(!result.ok)return Response.json({ok:false,error:errorText,to,databaseError:dbError},{status:400});
 return Response.json({ok:true,to,wamid,databaseSaved:!dbError,databaseError:dbError});
}
