import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };
const json = (value: unknown, status=200) => new Response(JSON.stringify(value), {status, headers});
async function rest(path:string, init:RequestInit={}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers:{ apikey:SERVICE_KEY, Authorization:`Bearer ${SERVICE_KEY}`, "Content-Type":"application/json", ...(init.headers||{}) } });
}
async function validateSecret(req:Request) {
  const supplied=req.headers.get("x-slider-secret")||"";
  if(!supplied) return false;
  const r=await rest("rpc/get_push_hook_secret",{method:"POST",body:"{}"});
  if(!r.ok) return false;
  return supplied.trim()===(await r.text()).replace(/^"|"$/g,"").trim();
}
function base64url(input:Uint8Array|string) {
  const bytes=typeof input==="string"?new TextEncoder().encode(input):input;
  let binary=""; for(const b of bytes) binary+=String.fromCharCode(b);
  return btoa(binary).replace(/=/g,"").replace(/\\+/g,"-").replace(/\\//g,"_");
}
function pemToArrayBuffer(pem:string) {
  const clean=pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\\s/g,"");
  const binary=atob(clean),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}
async function getFcmAccessToken(account:Record<string,string>) {
  const now=Math.floor(Date.now()/1000);
  const head=base64url(JSON.stringify({alg:"RS256",typ:"JWT"}));
  const claim=base64url(JSON.stringify({iss:account.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600}));
  const unsigned=head+"."+claim;
  const key=await crypto.subtle.importKey("pkcs8",pemToArrayBuffer(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const sig=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned)));
  const form=new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+base64url(sig)});
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  const result=await response.json();
  if(!response.ok||!result.access_token) throw new Error("FCM OAuth failed");
  return result.access_token as string;
}
function parseSlots(value:unknown):any[] {
  let parsed=value;
  for(let i=0;i<3&&typeof parsed==="string";i++){try{parsed=JSON.parse(parsed)}catch{return []}}
  return Array.isArray(parsed)?parsed.slice(0,6):[];
}
async function run(req:Request) {
  if(req.method==="OPTIONS") return new Response(null,{headers:{...headers,"Access-Control-Allow-Headers":"content-type,x-slider-secret","Access-Control-Allow-Methods":"POST,OPTIONS"}});
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  if(!(await validateSecret(req))) return json({error:"Unauthorized"},401);
  const settingsRes=await rest("settings?key=eq.manual_push_slots&select=value");
  if(!settingsRes.ok) { const detail=await settingsRes.text(); console.error("Manual push settings query failed:",settingsRes.status,detail); return json({error:"Could not load manual push schedule",status:settingsRes.status,detail:detail.slice(0,300)},500); }
  const rows=await settingsRes.json() as Array<{value:string}>;
  if(!rows.length) return json({checked:6,due:0,sent:0,failed:0});
  const slots=parseSlots(rows[0].value);
  const now=Date.now();
  const due=slots.map((slot,index)=>({slot,index})).filter(({slot})=>slot&&((slot.status==="scheduled"&&slot.scheduled_at&&Date.parse(slot.scheduled_at)<=now)||(slot.status==="sending"&&slot.attempted_at&&Date.parse(slot.attempted_at)<now-5*60*1000)));
  if(!due.length) return json({checked:6,due:0,sent:0,failed:0});
  const raw=Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if(!raw) return json({error:"FCM service account is not configured"},503);
  const account=JSON.parse(raw) as Record<string,string>;
  const [devicesRes,accessToken]=await Promise.all([rest("push_devices?select=token"),getFcmAccessToken(account)]);
  if(!devicesRes.ok) return json({error:"Could not load registered devices"},500);
  const devices=await devicesRes.json() as Array<{token:string}>;
  let sent=0,failed=0;
  for(const {slot,index} of due) {
    // Mark this slot as in-flight before sending so the minute scheduler cannot duplicate it.
    slots[index]={...slot,status:"sending",attempted_at:new Date().toISOString()};
    const mark=await rest("settings?key=eq.manual_push_slots",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({value:JSON.stringify(slots)})});
    if(!mark.ok) { failed++; continue; }
    let slotSent=0,slotFailed=0;
    for(const device of devices) {
      const response=await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,{
        method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},
        body:JSON.stringify({message:{
          token:device.token,
          notification:{title:String(slot.title||"PUNNUKARAN 24×7").slice(0,100),body:String(slot.body||"").slice(0,3500)},
          data:{type:"admin_manual_push",slot_id:String(index+1)},
          android:{priority:"HIGH"}
        }})
      });
      if(response.ok){slotSent++;continue;}
      const detail=await response.text(); slotFailed++;
      if(detail.includes("UNREGISTERED")||detail.includes("registration-token-not-registered")) {
        await rest("push_devices?token=eq."+encodeURIComponent(device.token),{method:"DELETE"});
      }
      console.error("Manual push FCM failed:",response.status,detail);
    }
    sent+=slotSent; failed+=slotFailed;
    slots[index]={...slots[index],status:slotFailed?"failed":"sent",sent_at:new Date().toISOString(),sent_count:slotSent,failed_count:slotFailed,total_devices:devices.length};
    const finish=await rest("settings?key=eq.manual_push_slots",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({value:JSON.stringify(slots)})});
    if(!finish.ok) console.error("Could not save manual push result:",await finish.text());
  }
  return json({checked:6,due:due.length,sent,failed,totalDevices:devices.length});
}
Deno.serve(run);
