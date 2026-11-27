import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export async function GET(req) {
 const {searchParams}=new URL(req.url); const mode=searchParams.get('hub.mode'); const token=searchParams.get('hub.verify_token'); const challenge=searchParams.get('hub.challenge');
 if(mode==='subscribe'&&token&&token===process.env.WA_VERIFY_TOKEN)return new Response(challenge||'',{status:200});
 return new Response('Forbidden',{status:403});
}
export async function POST(req){
 let payload; try{payload=await req.json()}catch{console.error('Webhook invalid JSON');return new Response('EVENT_RECEIVED',{status:200})}
 const client=db(); if(!client){console.error('Supabase env vars missing');return new Response('EVENT_RECEIVED',{status:200})}
 try{
  for(const entry of payload.entry||[])for(const change of entry.changes||[]){const value=change.value||{};
   for(const msg of value.messages||[]){const from=msg.from;if(!from)continue;const profile=(value.contacts||[]).find(x=>x.wa_id===from);let body='';
    if(msg.type==='text')body=msg.text?.body||'';else if(msg.type==='button')body=msg.button?.text||'';else if(msg.type==='interactive')body=msg.interactive?.button_reply?.title||msg.interactive?.list_reply?.title||'';else if(msg.type==='image')body=msg.image?.caption||'[Image]';else if(msg.type==='video')body=msg.video?.caption||'[Video]';else if(msg.type==='document')body=msg.document?.filename||msg.document?.caption||'[Document]';else if(msg.type==='audio')body='[Audio]';else if(msg.type==='sticker')body='[Sticker]';else if(msg.type==='location')body='[Location]';else body='['+(msg.type||'Unknown')+']';
    const cr=await client.from('contacts').upsert({wa_id:from,name:profile?.profile?.name||null,last_inbound:new Date().toISOString()},{onConflict:'wa_id'});if(cr.error)console.error('Contact upsert:',cr.error.message);
    const mr=await client.from('messages').insert({wa_id:from,direction:'in',kind:msg.type||'text',body,wamid:msg.id||null,status:'received'});if(mr.error)console.error('Inbound message DB insert:',mr.error.message,mr.error.code);else console.log('Inbound saved',msg.id);
   }
   for(const st of value.statuses||[]){if(!st.id)continue;const patch={status:st.status};if(st.errors?.length)patch.error=st.errors[0]?.title||st.errors[0]?.message||'Delivery error';const sr=await client.from('messages').update(patch).eq('wamid',st.id);if(sr.error)console.error('Status update:',sr.error.message)}
  }
 }catch(e){console.error('Webhook exception:',e?.message||e)}
 return new Response('EVENT_RECEIVED',{status:200});
}