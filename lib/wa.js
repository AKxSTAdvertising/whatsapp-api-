const DEFAULT_VERSION=process.env.WA_API_VERSION||'v23.0';
export function waConfigured(config={}){return Boolean((config.token||process.env.WA_TOKEN)&&(config.phoneNumberId||process.env.WA_PHONE_NUMBER_ID))}
export async function wa(path,{method='GET',body}={},config={}){
 const token=config.token||process.env.WA_TOKEN,version=config.apiVersion||DEFAULT_VERSION;
 if(!token)return {ok:false,status:0,data:{error:{message:'WhatsApp access token is not configured.'}}};
 try{const res=await fetch('https://graph.facebook.com/'+version+'/'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'});const data=await res.json().catch(()=>({}));return {ok:res.ok,status:res.status,data}}
 catch(e){return {ok:false,status:0,data:{error:{message:String(e?.message||e)}}}}
}
export function normalizeNumber(raw){if(!raw)return '';let n=String(raw).replace(/[^\d]/g,'').replace(/^0+/,'');const cc=process.env.DEFAULT_COUNTRY_CODE||'91';if(n.length===10&&cc)n=cc+n;return n}
export function buildTemplateMessage(to,name,lang,vars=[]){const msg={messaging_product:'whatsapp',to,type:'template',template:{name,language:{code:lang||'en_US'}}};const clean=(vars||[]).filter(v=>v!==undefined&&v!==null&&String(v).trim()!=='');if(clean.length)msg.template.components=[{type:'body',parameters:clean.map(v=>({type:'text',text:String(v)}))}];return msg}
export function buildTextMessage(to,text){return {messaging_product:'whatsapp',to,type:'text',text:{preview_url:true,body:text}}}
export function waError(data){const e=data?.error;if(!e)return 'Unknown error';return [e.message,e.error_data?.details,e.code?'(code '+e.code+')':null].filter(Boolean).join(' — ')}
