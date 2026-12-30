import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cors = {
  "Access-Control-Allow-Origin": "https://punnukaran.cv",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (value: unknown, status=200) => new Response(JSON.stringify(value), {status,headers:cors});
async function adminRequest(path:string, init:RequestInit={}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`,{...init,headers:{apikey:ANON_KEY,Authorization:init.headers && (init.headers as Record<string,string>).Authorization || "", "Content-Type":"application/json",...(init.headers||{})}});
}
async function serviceRequest(path:string, init:RequestInit={}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`,{...init,headers:{apikey:SERVICE_KEY,Authorization:`Bearer ${SERVICE_KEY}`,"Content-Type":"application/json",...(init.headers||{})}});
}
function b64url(input:Uint8Array|string) {
  const bytes=typeof input==="string"?new TextEncoder().encode(input):input;
  let binary="";for(const b of bytes)binary+=String.fromCharCode(b);
  return btoa(binary).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
function pemBuffer(pem:string) {
  const clean=pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const binary=atob(clean),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}
async function fcmToken(account:Record<string,string>) {
  const now=Math.floor(Date.now()/1000);
  const head=b64url(JSON.stringify({alg:"RS256",typ:"JWT"}));
  const claim=b64url(JSON.stringify({iss:account.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600}));
  const unsigned=head+"."+claim;
  const key=await crypto.subtle.importKey("pkcs8",pemBuffer(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const sig=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned)));
  const form=new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64url(sig)});
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  const result=await response.json();
  if(!response.ok||!result.access_token)throw new Error("FCM OAuth failed");
  return result.access_token as string;
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response(null,{headers:cors});
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  const authorization=req.headers.get("Authorization")||"";
  if(!authorization.startsWith("Bearer "))return json({error:"Unauthorized"},401);
  let body:{event_id?:string;title?:string;body?:string};
  try{body=await req.json()}catch{return json({error:"Invalid JSON"},400)}
  const eventId=String(body.event_id||"").trim();
  const title=String(body.title||"").trim().slice(0,100);
  const message=String(body.body||"").trim().slice(0,3500);
  if(!/^[0-9a-f-]{36}$/i.test(eventId)||!title||!message)return json({error:"Event, title and message are required"},400);

  const userRes=await fetch(`${SUPABASE_URL}/auth/v1/user`,{headers:{apikey:ANON_KEY,Authorization:authorization}});
  if(!userRes.ok)return json({error:"Invalid session"},401);
  const user=await userRes.json();
  const adminRes=await adminRequest("rpc/is_current_user_admin",{method:"POST",headers:{Authorization:authorization},body:"{}"});
  if(!adminRes.ok||await adminRes.text()!=="true")return json({error:"Admin access required"},403);

  const eventRes=await serviceRequest(`events?id=eq.${encodeURIComponent(eventId)}&select=id,title`);
  if(!eventRes.ok)return json({error:"Could not validate event"},500);
  const events=await eventRes.json();
  if(!events.length)return json({error:"Event not found"},404);

  const raw=Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if(!raw)return json({error:"FCM service account is not configured"},503);
  const account=JSON.parse(raw) as Record<string,string>;
  const deviceRes=await serviceRequest("push_devices?select=token");
  if(!deviceRes.ok)return json({error:"Could not load registered devices"},500);
  const devices=(await deviceRes.json() as Array<{token:string}>).filter(x=>x.token);
  if(!devices.length){
    await serviceRequest("event_push_log",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({event_id:eventId,title,body:message,total_devices:0,actor_id:user.id})});
    return json({sent:0,failed:0,totalDevices:0});
  }
  const accessToken=await fcmToken(account);
  let sent=0,failed=0;
  for(const device of devices){
    const response=await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,{
      method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},
      body:JSON.stringify({message:{token:device.token,notification:{title,body:message},data:{type:"event_manual_push",event_id:eventId},android:{priority:"HIGH"}}})
    });
    if(response.ok){sent++;continue;}
    const detail=await response.text();failed++;
    if(detail.includes("UNREGISTERED")||detail.includes("registration-token-not-registered")){
      await serviceRequest("push_devices?token=eq."+encodeURIComponent(device.token),{method:"DELETE"});
    }
    console.error("Event manual push failed",response.status,detail);
  }
  await serviceRequest("event_push_log",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({event_id:eventId,title,body:message,sent_count:sent,failed_count:failed,total_devices:devices.length,actor_id:user.id})});
  return json({sent,failed,totalDevices:devices.length});
});
