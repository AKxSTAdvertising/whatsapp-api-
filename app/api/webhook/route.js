import {secret,verified,unsubscribe} from '@/lib/policy.mjs';
import {owner} from '@/lib/auth';
import {db} from '@/lib/supabase';
export const dynamic='force-dynamic';
export async function GET(req){
 const {searchParams}=new URL(req.url),mode=searchParams.get('hub.mode'),token=searchParams.get('hub.verify_token'),challenge=searchParams.get('hub.challenge');
 if(mode!=='subscribe'||!token)return new Response('Forbidden',{status:403});
 const matched=token===process.env.WA_VERIFY_TOKEN;
 return matched?new Response(challenge||'',{status:200}):new Response('Forbidden',{status:403});
}
export async function POST(req){
 const raw=Buffer.from(await req.arrayBuffer());
 if(!secret())return new Response('Configuration pending',{status:503});
 if(!verified(raw,req.headers.get('x-hub-signature-256'),secret()))return new Response('Forbidden',{status:403});
 const c=db();
 try{
  const payload=JSON.parse(raw.toString());
   for(const entry of payload.entry||[])for(const change of entry.changes||[]){
   const value=change.value||{},phoneId=value.metadata?.phone_number_id;
   if(!phoneId)continue;
   let workspaceId=owner;
   if(phoneId!==process.env.WA_PHONE_NUMBER_ID){
    const {data,error}=await c.from('wa_clients').select('id').eq('phone_number_id',phoneId).eq('waba_id',entry.id).maybeSingle();
    if(error)throw error;
    if(!data)continue;
    workspaceId=data.id;
   }else if(entry.id!==process.env.WA_WABA_ID)continue;
   for(const msg of value.messages||[]){const from=msg.from;if(!from)continue;const profile=(value.contacts||[]).find(x=>x.wa_id===from);let body='';
    if(msg.type==='text')body=msg.text?.body||'';else if(msg.type==='button')body=msg.button?.text||'';else if(msg.type==='interactive')body=msg.interactive?.button_reply?.title||msg.interactive?.list_reply?.title||'';else if(msg.type==='image')body=msg.image?.caption||'[Image]';else if(msg.type==='video')body=msg.video?.caption||'[Video]';else if(msg.type==='document')body=msg.document?.filename||msg.document?.caption||'[Document]';else if(msg.type==='audio')body='[Audio]';else if(msg.type==='sticker')body='[Sticker]';else if(msg.type==='location')body='[Location]';else body='['+(msg.type||'Unknown')+']';
    const time=Number(msg.timestamp)*1000;
    if(!msg.id||!Number.isFinite(time)||time<=0||time>Date.now()+60000)continue;
    const {error}=await c.rpc('wa_receive',{w:workspaceId,n:from,ts:new Date(time).toISOString(),mid:msg.id,k:msg.type||'text',msg:body,stop:unsubscribe([body,msg.button?.payload,msg.interactive?.button_reply?.id].join(' ')),person:profile?.profile?.name||null});
    if(error)throw error;
   }
   for(const st of value.statuses||[]){if(!st.id)continue;const patch={status:st.status};if(st.errors?.length)patch.error=st.errors[0]?.title||st.errors[0]?.message||'Delivery error';const sr=await c.from('wa_messages').update(patch).eq('workspace_id',workspaceId).eq('wamid',st.id);if(sr.error)throw sr.error}
  }
 }catch(e){return new Response('Retry',{status:503})}
 return new Response('EVENT_RECEIVED',{status:200});
}

