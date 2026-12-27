import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") || SERVICE_KEY;
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-slider-secret", "Access-Control-Allow-Methods":"GET, POST, OPTIONS", "Content-Type":"application/json" };
const json = (value: unknown, status=200) => new Response(JSON.stringify(value), {status, headers:{...cors, "Cache-Control":"no-store, no-cache, must-revalidate, max-age=0"}});

async function rest(path:string, init:RequestInit={}, privileged=false) {
  const key=privileged?SERVICE_KEY:PUBLIC_KEY;
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers:{ apikey:key, Authorization:`Bearer ${key}`, "Content-Type":"application/json", ...(init.headers||{}) } });
}
function parseArray(value:unknown): any[] { if(Array.isArray(value)) return value; if(typeof value==="string") { try { const x=JSON.parse(value); return Array.isArray(x)?x:[]; } catch { return value.split(String.fromCharCode(10)).flatMap(x=>x.split(/[,;]+/)).map(x=>x.trim()).filter(Boolean); } } return []; }
function parseObject(value:unknown): Record<string,any> { if(value&&typeof value==="object"&&!Array.isArray(value)) return value as Record<string,any>; if(typeof value==="string"){try{const x=JSON.parse(value);return x&&typeof x==="object"&&!Array.isArray(x)?x:{}}catch{return {}}} return {}; }
function saudiSlotKey(now=new Date()) {
  const shifted=new Date(now.getTime()+3*60*60*1000);
  let date=shifted.toISOString().slice(0,10),hour=shifted.getUTCHours(),slot:number;
  if(hour>=14)slot=14;
  else if(hour>=6)slot=6;
  else {shifted.setUTCDate(shifted.getUTCDate()-1);date=shifted.toISOString().slice(0,10);slot=14;}
  return date+"-"+String(slot).padStart(2,"0");
}
function stableHash(value:string) { let h=2166136261; for(const ch of value){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);} return h>>>0; }
function shuffled<T>(values:T[],seed=""):T[] {
  if(!seed){const result=[...values];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
  const key=(value:T)=>{const row=value as any;return String(row?.id??row?.category_id??row?.name??row?.title??value);};
  return [...values].sort((a,b)=>stableHash(seed+":"+key(a))-stableHash(seed+":"+key(b)));
}
function base64url(input:Uint8Array|string) {
  const bytes=typeof input==="string"?new TextEncoder().encode(input):input;
  let binary=""; for(const b of bytes) binary+=String.fromCharCode(b);
  return btoa(binary).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
function pemToArrayBuffer(pem:string) {
  const clean=pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const binary=atob(clean); const bytes=new Uint8Array(binary.length);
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
  const result=await response.json(); if(!response.ok||!result.access_token) throw new Error("FCM OAuth failed");
  return result.access_token as string;
}
async function snapshot() {
  const slotKey=saudiSlotKey();
  const [catsRes, itemsRes, countRes, catCountRes, settingsRes, searchRes]=await Promise.all([
    rest("categories?select=id,parent_id,name,hidden&hidden=eq.false"),
    rest("items?select=id,category_id,title,place,body,fields,created_at&status=eq.published&hidden=eq.false&order=created_at.desc&limit=1000"),
    rest("items?select=id&status=eq.published&hidden=eq.false",{headers:{Prefer:"count=exact",Range:"0-0"}}),
    rest("categories?select=id&hidden=eq.false",{headers:{Prefer:"count=exact",Range:"0-0"}}),
    rest("settings?select=key,value&key=in.(home_feature_titles,home_popular_terms)"),
    rest("rpc/get_popular_search_categories",{method:"POST",body:JSON.stringify({p_days:30,p_limit:1})})
  ]);
  for(const [label,response] of [["categories",catsRes],["items",itemsRes],["item count",countRes],["category count",catCountRes]] as const) if(!response.ok) throw new Error(label+" snapshot query failed: "+response.status+" "+(await response.text()).slice(0,240));
  const cats=await catsRes.json() as Array<{id:number,parent_id:number|null,name:string,hidden:boolean}>;
  const items=await itemsRes.json() as Array<any>;
  const settingRows=settingsRes.ok?await settingsRes.json() as Array<any>:[];
  const settings=Object.fromEntries(settingRows.map(row=>[row.key,row.value]));
  const configuredTitles=parseObject(settings.home_feature_titles);
  const titles={
    featured:String(configuredTitles.today||"കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്"),
    latest:String(configuredTitles.popular||"പുതിയതായി ചേർത്തവർ"),
    search:String(configuredTitles.latest||"കൂടുതൽ തിരഞ്ഞത്"),
    total:String(configuredTitles.total||"ലഭ്യമായ വിവരങ്ങൾ")
  };
  const searchRows=searchRes.ok?await searchRes.json() as Array<any>:[];
  const configuredSearchTerms=parseArray(settings.home_popular_terms);
  const searchTerms=configuredSearchTerms.length?configuredSearchTerms:["തേങ്ങ","ഫാൻസി കട","വിറക്","കേക്ക്"];
  const byId=new Map(cats.map(c=>[Number(c.id),c]));
  const descendants=(root:number) => {
    const ids=new Set<number>([root]); let changed=true;
    while(changed){changed=false; for(const c of cats){if(c.parent_id!==null&&ids.has(Number(c.parent_id))&&!ids.has(Number(c.id))){ids.add(Number(c.id));changed=true;}}}
    return ids;
  };
  const institutionIds=descendants(5);
  const allowedRootIds=[5,98,220,164];
  const allowedCategoryIds=new Set<number>();
  for(const rootId of allowedRootIds) for(const id of descendants(rootId)) allowedCategoryIds.add(id);
  const institutionItems=items.filter(x=>institutionIds.has(Number(x.category_id)));
  const latestItems=items.filter(x=>allowedCategoryIds.has(Number(x.category_id)));
  const operation=(entry:any) => {
    const raw=[entry.body,entry.fields].filter(Boolean).join("\n");
    const lines=raw.split("\n").map((s:string)=>s.trim()).filter(Boolean);
    const match=lines.find((s:string)=>/പ്രവർത്തന രീതി|പ്രവർത്തനം|operation|service/i.test(s));
    return (match?match.split(":").slice(1).join(":").trim():lines[0]||"സ്ഥാപനം").slice(0,90);
  };
  // The first three cards deliberately pick fresh random live directory data on every refresh.
  const featuredPool=shuffled(institutionItems.filter(x=>x.title),slotKey+":featured");
  const featured=featuredPool[0]||null;
  const randomLatestPool=shuffled(latestItems.filter(x=>x.title&&(!featured||Number(x.id)!==Number(featured.id))),slotKey+":latest");
  const latest=randomLatestPool.slice(0,2);
  const eligibleCats=cats.filter(c=>allowedCategoryIds.has(Number(c.id))&&c.parent_id!==null);
  const fallbackSearch=shuffled(searchTerms,slotKey+":search")[0]||"";
  const mostSearched=fallbackSearch||shuffled(eligibleCats,slotKey+":fallback")[0]?.name||"ഇപ്പോൾ തിരച്ചിൽ വിവരം ലഭ്യമല്ല";
  const totalItems=Number((countRes.headers.get("content-range")||"*/0").split("/").pop()||0);
  const totalCategories=Number((catCountRes.headers.get("content-range")||"*/0").split("/").pop()||0);
  return {
    titles,
    featured: featured?{title:featured.title,place:featured.place,operation:operation(featured)}:null,
    latest:latest.map(x=>({title:x.title,place:x.place||""})),
    mostSearched,
    totals:{items:totalItems,categories:totalCategories},
    updatedAt:new Date().toISOString()
  };
}
async function validateSecret(req:Request) {
  const supplied=req.headers.get("x-slider-secret")||"";
  if(!supplied)return false;
  const r=await rest("rpc/get_push_hook_secret",{method:"POST",body:"{}"},true);
  if(!r.ok)return false;
  return supplied===(await r.text()).replace(/^"|"$/g,"");
}
async function notifyDirectoryUpdate(body:any,req:Request) {
  if(body?.schema!=="public"||!["items","categories"].includes(body?.table)||!["INSERT","UPDATE","DELETE"].includes(body?.type)) return json({ignored:true});
  if(!(await validateSecret(req)))return json({error:"Unauthorized"},401);
  // Directory changes update the live slide, but do not trigger an extra push.
  // The concise digest is sent once daily at 10:00 India Standard Time.
  return json({ignored:true,reason:"scheduled daily 10:00 IST digest"});
}
async function sendScheduledPush(req:Request) {
  if(!(await validateSecret(req)))return json({error:"Unauthorized"},401);
  const claim=await rest("rpc/claim_dynamic_slide_push",{method:"POST",body:"{}"},true);
  if(!claim.ok) return json({error:"Could not verify notification schedule"},503);
  const claimed=await claim.json();
  if(claimed!==true) return json({sent:0,skipped:true,reason:"today's 10:00 IST digest was already sent"});
  const data=await snapshot();
  const lines:string[]=[];
  if(data.featured?.title) {
    const place=String(data.featured.place||"").trim();
    lines.push("ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ടത്: "+data.featured.title+(place?" · "+place:""));
  }
  const latest=data.latest.find((item:any)=>item?.title);
  if(latest) {
    const place=String(latest.place||"").trim();
    lines.push("പുതുതായി ചേർത്തത്: "+latest.title+(place?" · "+place:""));
  }
  if(data.mostSearched) lines.push("കൂടുതൽ തിരഞ്ഞത്: "+String(data.mostSearched));
  const bodyText=lines.slice(0,3).join("  ").slice(0,240);
  if(!bodyText) return json({sent:0,skipped:true,reason:"No current directory highlights"});
  const raw=Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if(!raw)return json({error:"FCM service account is not configured"},503);
  const account=JSON.parse(raw) as Record<string,string>;
  const [devicesRes,accessToken]=await Promise.all([rest("push_devices?select=token",{},true),getFcmAccessToken(account)]);
  if(!devicesRes.ok)return json({error:"Could not read registered devices"},500);
  const devices=await devicesRes.json() as Array<{token:string}>;
  let sent=0,failed=0;
  for(const device of devices) {
    const response=await fetch("https://fcm.googleapis.com/v1/projects/"+account.project_id+"/messages:send",{
      method:"POST",
      headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
      body:JSON.stringify({message:{
        token:device.token,
        notification:{title:"പുന്നുകാരൻ ആപ്പിലെ ഇന്നത്തെ വിവരങ്ങൾ",body:bodyText},
        data:{type:"dynamic_home_slide_digest"},
        android:{priority:"HIGH"}
      }})
    });
    if(response.ok){sent++;continue;}
    const detail=await response.text();failed++;
    if(detail.includes("UNREGISTERED"))await rest("push_devices?token=eq."+encodeURIComponent(device.token),{method:"DELETE"},true);
    console.error("Scheduled slide push failed",response.status,detail);
  }
  return json({sent,failed,total:devices.length,body:bodyText});
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{headers:cors});
  try{
    if(req.method==="GET")return json(await snapshot());
    if(req.method!=="POST")return json({error:"Method not allowed"},405);
    const body=await req.json();
    if(body?.action==="directory_update")return await notifyDirectoryUpdate(body,req);
    if(body?.action==="scheduled_push")return await sendScheduledPush(req);
    if(body?.action==="snapshot")return json(await snapshot());
    return json({error:"Unknown action"},400);
  }catch(error){console.error("Dynamic slide error",error);return json({error:"Dynamic slide could not be loaded"},500);}
});