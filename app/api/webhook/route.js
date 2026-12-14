import {db} from '@/lib/supabase';
export const dynamic='force-dynamic';
export async function GET(req){
 const {searchParams}=new URL(req.url),mode=searchParams.get('hub.mode'),token=searchParams.get('hub.verify_token'),challenge=searchParams.get('hub.challenge');
 if(mode!=='subscribe'||!token)return new Response('Forbidden',{status:403});
 const c=db();const {data:accounts}=await c.from('whatsapp_accounts').select('verify_token').eq('status','active');
 const matched=(accounts||[]).some(a=>a.verify_token&&a.verify_token===token)||token===process.env.WA_VERIFY_TOKEN;
 return matched?new Response(challenge||'',{status:200}):new Response('Forbidden',{status:403});
}
export async function POST(req){
 let payload;try{payload=await req.json()}catch{return new Response('EVENT_RECEIVED',{status:200})}
 const c=db();if(!c)return new Response('EVENT_RECEIVED',{status:200});
 try{
  for(const entry of payload.entry||[])for(const change of entry.changes||[]){
   const value=change.value||{},phoneId=value.metadata?.phone_number_id;
   if(!phoneId)continue;
   let {data:account}=await c.from('whatsapp_accounts').select('workspace_id').eq('phone_number_id',phoneId).eq('status','active').maybeSingle();
   if(!account && phoneId===process.env.WA_PHONE_NUMBER_ID){const {data:legacy}=await c.from('workspaces').select('id').eq('slug','avnor-legacy').maybeSingle();if(legacy)account={workspace_id:legacy.id}}
   if(!account)continue;const workspaceId=account.workspace_id;
   for(const msg of value.messages||[]){const from=msg.from;if(!from)continue;const profile=(value.contacts||[]).find(x=>x.wa_id===from);let body='';
    if(msg.type==='text')body=msg.text?.body||'';else if(msg.type==='button')body=msg.button?.text||'';else if(msg.type==='interactive')body=msg.interactive?.button_reply?.title||msg.interactive?.list_reply?.title||'';else if(msg.type==='image')body=msg.image?.caption||'[Image]';else if(msg.type==='video')body=msg.video?.caption||'[Video]';else if(msg.type==='document')body=msg.document?.filename||msg.document?.caption||'[Document]';else if(msg.type==='audio')body='[Audio]';else if(msg.type==='sticker')body='[Sticker]';else if(msg.type==='location')body='[Location]';else body='['+(msg.type||'Unknown')+']';
    const cr=await c.from('contacts').upsert({workspace_id:workspaceId,wa_id:from,name:profile?.profile?.name||null,last_inbound:new Date().toISOString()},{onConflict:'workspace_id,wa_id'});if(cr.error)console.error(cr.error.message);
    const mr=await c.from('messages').insert({workspace_id:workspaceId,wa_id:from,direction:'in',kind:msg.type||'text',body,wamid:msg.id||null,status:'received'});if(mr.error)console.error(mr.error.message);
   }
   for(const st of value.statuses||[]){if(!st.id)continue;const patch={status:st.status};if(st.errors?.length)patch.error=st.errors[0]?.title||st.errors[0]?.message||'Delivery error';const sr=await c.from('messages').update(patch).eq('workspace_id',workspaceId).eq('wamid',st.id);if(sr.error)console.error(sr.error.message)}
  }
 }catch(e){console.error('Webhook exception:',e?.message||e)}
 return new Response('EVENT_RECEIVED',{status:200});
}
