const CFG=window.PK_CONFIG||{};
if(!window.supabase?.createClient) throw new Error('Supabase library did not load');
if(!CFG.SUPABASE_URL||!CFG.SUPABASE_KEY) throw new Error('Supabase configuration is missing');
const sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_KEY);
let passwordRecovery=false;

function withTimeout(promise,ms,message){
  let timer;
  return Promise.race([
    promise,
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})
  ]).finally(()=>clearTimeout(timer));
}
const ADMIN_IDLE_LIMIT=30*60*1000;
let adminIdleTimer=null,adminIdleHandler=null;
function stopAdminIdleMonitor(){
  if(adminIdleTimer)clearTimeout(adminIdleTimer);
  adminIdleTimer=null;
  if(adminIdleHandler){
    ['pointerdown','keydown','touchstart','scroll','wheel','click','input','change'].forEach(type=>document.removeEventListener(type,adminIdleHandler));
    adminIdleHandler=null;
  }
}
function resetAdminIdleTimer(){
  if(adminIdleTimer)clearTimeout(adminIdleTimer);
  adminIdleTimer=setTimeout(async()=>{
    stopAdminIdleMonitor();
    if(!location.pathname.startsWith('/admin'))return;
    try{
      const {error}=await sb.auth.signOut();
      if(error)throw error;
      A.edit=null;
      alert('30 മിനിറ്റ് പ്രവർത്തനമില്ലാത്തതിനാൽ സുരക്ഷയ്ക്കായി അഡ്മിൻ പാനലിൽ നിന്ന് ലോഗൗട്ട് ചെയ്തു.');
      await adminView();
    }catch(err){
      console.error('Automatic admin logout failed:',err);
      alert('ഓട്ടോമാറ്റിക് ലോഗൗട്ട് പൂർത്തിയാക്കാനായില്ല. ദയവായി സ്വയം ലോഗൗട്ട് ചെയ്യുക.');
    }
  },ADMIN_IDLE_LIMIT);
}
function startAdminIdleMonitor(){
  stopAdminIdleMonitor();
  adminIdleHandler=()=>resetAdminIdleTimer();
  ['pointerdown','keydown','touchstart','scroll','wheel','click','input','change'].forEach(type=>document.addEventListener(type,adminIdleHandler,{passive:true}));
  resetAdminIdleTimer();
}

sb.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){passwordRecovery=true;setTimeout(()=>{history.replaceState({},'','/admin?reset=1');adminView()},0)}});
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MONTHS=['ജനുവരി','ഫെബ്രുവരി','മാർച്ച്','ഏപ്രിൽ','മേയ്','ജൂൺ','ജൂലൈ','ഓഗസ്റ്റ്','സെപ്റ്റംബർ','ഒക്ടോബർ','നവംബർ','ഡിസംബർ'];
// Explicit public read field lists used by category, search, and detail pages.
const PUBLIC_CARD_FIELDS='id,category_id,title,subtitle,place,phone,whatsapp,image_url,unconfirmed,month,updated_at,fields';
const PUBLIC_ITEM_FIELDS='id,category_id,title,subtitle,place,phone,whatsapp,map_url,month,body,fields,image_url,unconfirmed,updated_at,gallery_images,theme_palette';
let CATS=[],SET={},CM={},ACTIVE_EVENT=null,festivalExpiryTimer=null,EVENTS=[];
// Admin dashboard state must exist before aLoad() populates it.
var A=window.A={edit:null,cats:[],items:[],events:[],msgs:[],polls:[],pollEdit:null,pollResults:{},pollComments:[],pollCommentsPoll:null,set:{},catQ:'',tab:'reports',q:'',cf:'',msgFilter:'all',msgQ:'',analytics:{search:[],views:[],audit:[]}};
let resetEmailDraft='';

const img=u=>u?(/^https?:/.test(u)?u:'/'+u):'';
const digits=p=>String(p||'').replace(/\D/g,'');
const wa=p=>{let d=digits(p);if(d.length==10)d='91'+d;return d};
const fdate=d=>new Date(d).toLocaleDateString('ml-IN',{day:'numeric',month:'long',year:'numeric'});
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
function visible(c){let n=0;while(c){if(c.hidden)return false;if(c.parent_id==null)return true;c=CM[c.parent_id];if(++n>20)return false}return false}
function chain(id){const a=[];let c=CM[id],n=0;while(c&&n++<20){a.unshift(c);c=CM[c.parent_id]}return a}
// Visiting cards are for individual service providers, not shops or institutions.
const label=id=>chain(id).map(c=>c.name).join(' › ');

const URL_ML_ROMAN={'അ':'a','ആ':'aa','ഇ':'i','ഈ':'ee','ഉ':'u','ഊ':'oo','ഋ':'ri','എ':'e','ഏ':'e','ഐ':'ai','ഒ':'o','ഓ':'oo','ഔ':'au','ാ':'a','ി':'i','ീ':'ee','ു':'u','ൂ':'oo','ൃ':'ri','െ':'e','േ':'e','ൈ':'ai','ൊ':'o','ോ':'o','ൌ':'au','ൗ':'au','ക':'k','ഖ':'kh','ഗ':'g','ഘ':'gh','ങ':'ng','ച':'ch','ഛ':'chh','ജ':'j','ഝ':'jh','ഞ':'nj','ട':'t','ഠ':'th','ഡ':'d','ഢ':'dh','ണ':'n','ത':'th','ഥ':'th','ദ':'d','ധ':'dh','ന':'n','പ':'p','ഫ':'ph','ബ':'b','ഭ':'bh','മ':'m','യ':'y','ര':'r','ല':'l','വ':'v','ശ':'sh','ഷ':'sh','സ':'s','ഹ':'h','ള':'l','ഴ':'zh','റ':'r','ൺ':'n','ൻ':'n','ർ':'r','ൽ':'l','ൾ':'l','്':'','ം':'m','ഃ':'h','ഽ':''};
function urlSlug(value){let out='';for(const ch of String(value||'').toLowerCase().normalize('NFC'))out+=URL_ML_ROMAN[ch]??(/[a-z0-9]/.test(ch)?ch:(/\s|[-_]/.test(ch)?'-':''));return out.replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').replace(/-{2,}/g,'-')||'item'}
const categoryUrl=id=>'/'+chain(id).map(c=>urlSlug(c.name)).join('/')+'/c-'+Number(id);
const itemUrl=item=>'/'+chain(item.category_id).map(c=>urlSlug(c.name)).join('/')+'/i-'+Number(item.id)+'/'+urlSlug(item.title);

function sortedCats(list=CATS){const isOther=n=>/(^|\s)മറ്റ്(?:\s|$)|മറ്റുള്ളവ|(^|\s)മറ്റു(?:\s|$)/.test(String(n||'').trim());return [...list].sort((a,b)=>Number(isOther(a.name))-Number(isOther(b.name))||(Number(a.sort)||0)-(Number(b.sort)||0)||(a.id-b.id))}

// Private search aliases: English queries resolve to Malayalam categories without changing visible labels.
const SEARCH_ALIASES={
  12:'emergency urgent help police fire ambulance forest snake catcher dog catcher',
  7:'driver taxi car auto rickshaw traveller pickup tipper tourist bus',
  6:'hospital healthcare health clinic dental dentist lab laboratory pharmacy medical doctor ambulance eye hospital home nurse physiotherapy',
  4:'workers labour labourer jobs services electrician plumber carpenter mason painter welder mechanic construction tile worker ac technician helper photographer tent worker well worker fisherman slab wall cleaner tailor aluminium fabrication interlock worker',
  5:'shops shop business store establishment supermarket grocery bakery hotel restaurant clothing textile mobile phone electronics workshop building materials medical shop vegetable shop optical eyewear fish meat barber salon tea shop thattukada car detailing akshaya online service fancy jewellery glass footwear shoe gift courier auditorium gas agency flex printing cycle tile iron scrap solar hardware cement pollution testing bank aluminium fabrication interlock car showroom bike showroom fast food juice flower shop religious items sports shop bag shop wood mill flour mill',
  98:'homemade home made products pickle pickles cake baking clothes dress',
  8:'bus time bus timing bus schedule timetable route',
  9:'government office panchayat village office krishi bhavan post office electricity board water authority',
  10:'education school anganwadi nursery lp up school high school higher secondary college madrasa tuition training centre',
  137:'catering food service',
  138:'event management auditorium function hall convention centre',
  144:'real estate property land house rent sale broker',
  149:'cottage industry small scale industry local products milk curd papad chicken eggs coconut',
  164:'tourism travel tourist places sightseeing',
  3:'local events festivals celebrations',
  11:'places of worship temple church mosque masjid',
  97:'clubs voluntary organisations association ngo',
  25:'festival utsavam temple festival',
  26:'church festival perunnal',
  27:'nercha',
  28:'religious events',
  29:'public events programmes',
  30:'cultural programmes',
  31:'electrician electrical wiring',
  32:'plumber plumbing',
  33:'carpenter woodwork',
  34:'painter painting',
  35:'welder welding',
  36:'mechanic',
  37:'construction workers building workers mason',
  38:'tile workers tiler',
  39:'ac technician air conditioner ac repair',
  135:'helper workers',
  139:'photographer photography',
  142:'tent workers pandal workers',
  143:'well workers well digging',
  145:'fishermen fishing workers',
  146:'slab wall',
  41:'cleaning workers cleaners',
  42:'other workers',
  112:'tailor tailoring',
  133:'aluminium fabrication worker',
  132:'interlock workers paving',
  43:'grocery groceries supermarket',
  44:'bakery bakeries',
  45:'hotel hotels',
  46:'restaurant restaurants',
  47:'textile shop clothes shop garments',
  48:'mobile shop phone shop',
  49:'electronics electronic shop',
  50:'workshop garage',
  51:'building materials construction materials',
  52:'medical shop pharmacy',
  136:'vegetables vegetable shop',
  141:'spectacles optical shop eyewear',
  147:'fish shop seafood',
  148:'meat shop butcher',
  53:'other shops',
  96:'barber shop salon hair cutting',
  103:'tea shop street food',
  108:'car detailing car wash',
  107:'akshaya centre',
  109:'online service centre',
  113:'fancy store accessories',
  114:'jewellery jewelry gold shop',
  115:'glass shop',
  116:'shoe shop footwear',
  117:'gift shop gifts',
  118:'courier',
  119:'auditorium hall',
  120:'gas agency',
  121:'flex printing printing shop',
  122:'cycle shop bicycle',
  123:'tile shop',
  124:'iron shop steel',
  125:'scrap shop',
  126:'solar dealer',
  127:'hardware cement shop',
  128:'pollution testing vehicle emission test',
  130:'bank atm',
  134:'aluminium fabrication shop',
  131:'interlock shop',
  155:'car showroom',
  157:'bike showroom motorcycle showroom',
  156:'fast food',
  159:'juice shop',
  153:'flower shop florist',
  154:'religious items shop',
  158:'sports shop',
  152:'bag shop luggage',
  160:'wood mill timber mill saw mill',
  161:'flour mill flower mill',
  54:'hospital',
  55:'clinic',
  56:'dental clinic dentist',
  57:'lab laboratory',
  58:'pharmacy medical store',
  59:'private doctor consultant',
  60:'ambulance service',
  140:'eye hospital ophthalmology',
  162:'home nurse nursing',
  163:'physiotherapy physio',
  61:'car taxi',
  62:'auto rickshaw tuk tuk',
  63:'traveller van',
  64:'tourist bus',
  67:'pickup',
  68:'tipper lorry',
  69:'other vehicles',
  70:'Edakkara',
  71:'Chavakkad',
  72:'Kunnamkulam',
  73:'Althara',
  95:'Chemmannur',
  74:'panchayat local government',
  75:'village office',
  76:'krishi bhavan agriculture office',
  77:'post office',
  78:'electricity board kseb',
  79:'water authority',
  80:'other offices',
  81:'anganwadi nursery preschool',
  82:'primary school elementary school',
  83:'high school higher secondary school',
  84:'college',
  85:'madrasa',
  86:'tuition coaching training centre',
  87:'temple',
  88:'church',
  89:'mosque masjid',
  90:'other worship places',
  91:'police station',
  92:'fire force fire station',
  93:'ambulance',
  94:'police control room',
  104:'forest department',
  105:'snake catcher snake rescuer',
  106:'dog catcher',
  111:'bike workshop motorcycle repair',
  110:'car workshop car repair garage',
  129:'bike puncture tyre repair',
  99:'pickles achar',
  100:'cake making cakes',
  101:'clothes garments',
  102:'others',
  150:'local milk curd',
  151:'papad pappadam',
  165:'local chicken eggs poultry',
  166:'coconut'
};
// Convert Malayalam text to a searchable Latin phonetic form. This lets users type
// Malayalam names in English letters while every visible result remains Malayalam.
function romanizeMalayalam(value){
 const independent={'അ':'a','ആ':'aa','ഇ':'i','ഈ':'ee','ഉ':'u','ഊ':'oo','ഋ':'ri','എ':'e','ഏ':'e','ഐ':'ai','ഒ':'o','ഓ':'o','ഔ':'au'};
 const consonants={'ക':'k','ഖ':'kh','ഗ':'g','ഘ':'gh','ങ':'ng','ച':'ch','ഛ':'chh','ജ':'j','ഝ':'jh','ഞ':'nj','ട':'t','ഠ':'th','ഡ':'d','ഢ':'dh','ണ':'n','ത':'th','ഥ':'th','ദ':'d','ധ':'dh','ന':'n','പ':'p','ഫ':'ph','ബ':'b','ഭ':'bh','മ':'m','യ':'y','ര':'r','റ':'r','ല':'l','ള':'l','ഴ':'zh','വ':'v','ശ':'sh','ഷ':'sh','സ':'s','ഹ':'h'};
 const signs={'ാ':'aa','ി':'i','ീ':'ee','ു':'u','ൂ':'oo','ൃ':'ri','െ':'e','േ':'e','ൈ':'ai','ൊ':'o','ോ':'o','ൌ':'au'};
 const chillus={'ൺ':'n','ൻ':'n','ർ':'r','ൽ':'l','ൾ':'l','ൿ':'k'};
 const chars=Array.from(String(value||'').toLocaleLowerCase());let out='';
 for(let i=0;i<chars.length;i++){
  const c=chars[i];
  if(chillus[c]){out+=chillus[c];continue}
  if(independent[c]){out+=independent[c];continue}
  if(consonants[c]){out+=consonants[c];if(chars[i+1]!=='്')out+='a';continue}
  if(signs[c]){out=out.replace(/a$/,'')+signs[c];continue}
  if(c==='്'){out=out.replace(/a$/,'');continue}
  if(/[a-z0-9]/.test(c))out+=c;else if(/\s/.test(c))out+=' ';
 }
 return out.replace(/aa+/g,'aa').replace(/(.)\\1{2,}/g,'$1$1').replace(/\\s+/g,' ').trim();
}
function hindiToLatin(value){
 const independent={'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au'};
 const consonants={'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ng','च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'ny','ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n','प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'sh','ष':'sh','स':'s','ह':'h','क़':'k','ख़':'kh','ग़':'g','ज़':'z','ड़':'r','ढ़':'rh','फ़':'f'};
 const signs={'ा':'aa','ि':'i','ी':'ee','ु':'u','ू':'oo','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au'};
 const chars=Array.from(String(value||'').toLocaleLowerCase());let out='';
 for(let i=0;i<chars.length;i++){
  const c=chars[i];
  if(independent[c]){out+=independent[c];continue}
  if(consonants[c]){out+=consonants[c];if(chars[i+1]!=='्')out+='a';continue}
  if(signs[c]){out=out.replace(/a$/,'')+signs[c];continue}
  if(c==='्'){out=out.replace(/a$/,'');continue}
  if(c==='ं'||c==='ँ'){out+='n';continue}
  if(c==='ः'){out+='h';continue}
  if(/[a-z0-9]/.test(c))out+=c;else if(/\s/.test(c))out+=' ';
 }
 return out.replace(/\s+/g,' ').trim();
}
function searchTextMatch(haystack,term){
 const h=String(haystack||'').toLocaleLowerCase(),t=String(term||'').toLocaleLowerCase().trim();
 if(!t)return false;
 const words=t.split(/\s+/).filter(Boolean);
 if(h.includes(t)||words.every(w=>h.includes(w)))return true;
 const roman=romanizeMalayalam(haystack),romanTerm=romanizeMalayalam(term),hindiTerm=hindiToLatin(term);
 const phoneticKey=x=>String(x||'').replace(/thh?/g,'t').replace(/[dt]/g,'t').replace(/[bp]/g,'p').replace(/[kg]/g,'k').replace(/[aeiou]+$/,'');
 const romanKey=phoneticKey(roman),termKeys=[phoneticKey(romanTerm),phoneticKey(hindiTerm)].filter(Boolean);
 return termKeys.some(termKey=>roman.includes(romanTerm)||romanKey.includes(termKey)||termKey.split(/\s+/).filter(Boolean).every(w=>romanKey.includes(w)));
}
function customSearchAliases(){const raw=SET.search_aliases_custom;if(raw&&typeof raw==='object'&&!Array.isArray(raw))return raw;if(typeof raw==='string'){try{const parsed=JSON.parse(raw);return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}}catch{}}return {}}
let APPROVED_SEARCH_ALIASES={categories:{},items:{}};
function approvedAliasMatches(type,id,term){const aliases=APPROVED_SEARCH_ALIASES[type]?.[String(id)]||[];return aliases.some(alias=>searchTextMatch(alias,term))}
function itemSearchMatches(item,term){return searchTextMatch([item.title,item.subtitle,item.place,item.body,item.fields,item.phone,item.whatsapp].join(' '),term)||approvedAliasMatches('items',item.id,term)}
function categorySearchMatch(c,term){
 const aliases=[SEARCH_ALIASES[c.id]||'',customSearchAliases()[c.id]||'',...(APPROVED_SEARCH_ALIASES.categories[String(c.id)]||[])].join(' ');
 return searchTextMatch(label(c.id)+' '+c.name+' '+aliases,term);
}
let romanizedSearchItems=null,romanizedSearchItemsPromise=null,romanizedSearchItemsFetchedAt=0;
async function allPublishedSearchItems(){
 if(romanizedSearchItems&&Date.now()-romanizedSearchItemsFetchedAt<30000)return romanizedSearchItems;
 if(!romanizedSearchItemsPromise)romanizedSearchItemsPromise=(async()=>{
  const rows=[];let start=0;
  while(true){
   const {data,error}=await sb.from('items').select('id,category_id,title,subtitle,place,body,fields,phone,whatsapp,updated_at').eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).range(start,start+999);
   if(error)throw error;
   rows.push(...(data||[]).filter(item=>!websiteItemHidden(item.id)));if(!data||data.length<1000)break;start+=1000;
  }
  romanizedSearchItems=rows;romanizedSearchItemsFetchedAt=Date.now();return rows;
 })().finally(()=>{romanizedSearchItemsPromise=null});
 return romanizedSearchItemsPromise;
}
function categoryDepth(c){let d=0;while(c?.parent_id!=null&&d<20){d++;c=CM[c.parent_id]}return d;}
function suggestionSort(a,b){return categoryDepth(b)-categoryDepth(a)||(Number(a.sort)||0)-(Number(b.sort)||0)||(a.id-b.id);}

async function loadApprovedSearchAliases(){
  try{
    const {data,error}=await sb.from('search_aliases').select('target_type,target_id,alias').eq('status','approved');
    if(error)throw error;
    const aliasMap={categories:{},items:{}};
    (data||[]).forEach(row=>{const type=row.target_type==='category'?'categories':row.target_type==='item'?'items':null;if(!type||row.target_id==null||!row.alias)return;(aliasMap[type][String(row.target_id)]??=[]).push(row.alias)});
    APPROVED_SEARCH_ALIASES=aliasMap;
  }catch(error){console.warn('Approved search aliases could not be refreshed:',error)}
}
async function loadPublic(){
  // Render the directory as soon as its essential category and homepage settings are ready.
  // Approved search aliases load independently and must not block the homepage or navigation.
  const [c,s,events]=await Promise.all([
    sb.from('categories').select('id,parent_id,name,icon,kind,image_url,sort,hidden').eq('hidden',false).order('sort').order('id'),
    sb.from('settings').select('key,value').in('key',['home_slider_images','home_feature_titles','search_aliases_custom','home_page_copy','website_directory_published','website_hidden_item_ids']),
    sb.from('events').select('id,slug,title,edition_label,year,venue,starts_at,ends_at,history,summary,background_url,theme,status,show_on_home').eq('status','published').gt('ends_at',new Date().toISOString()).order('starts_at')]);
  if(c.error)throw c.error;if(s.error)throw s.error;if(events.error)throw events.error;EVENTS=events.data||[];
  const allCats=c.data||[];
  const allMap=Object.fromEntries(allCats.map(x=>[x.id,x]));
  const excludedNames=new Set(['നമ്മുടെ നാട്','പുന്നയൂരിന്റെ ചരിത്രം','പഴയകാല ചിത്രങ്ങളും ഓർമകളും']);
  const excludedRoots=new Set(allCats.filter(x=>x.parent_id==null&&excludedNames.has(String(x.name||'').trim())).map(x=>x.id));
  const belongsToExcludedRoot=x=>{let n=0;while(x&&n++<20){if(excludedRoots.has(x.id))return true;x=allMap[x.parent_id]}return false};
  CM=allMap;
  CATS=allCats.filter(x=>visible(x)&&!belongsToExcludedRoot(x));
  CM=Object.fromEntries(CATS.map(x=>[x.id,x]));
  SET=Object.fromEntries((s.data||[]).map(r=>[r.key,r.value]));
  applyWebsiteVisibilityMode();
  // Refresh aliases in the background; category rendering does not wait for them.
  loadApprovedSearchAliases();
  // Christmas season: keep the portal's normal design and suppress all event themes.
  ACTIVE_EVENT=null;
  applyFestivalTheme();
}


function eventDateLabel(v){return new Intl.DateTimeFormat('ml-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}).format(new Date(v))}
function eventHomeCard(){
 const ev=(EVENTS||[]).find(x=>x.show_on_home);if(!ev)return '';
 const t=ev.theme||{},safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 const primary=safeColor(t.primary,'#5b1024'),accent=safeColor(t.accent,'#d8b65b'),surface=safeColor(t.surface,'#fff8e9');
 const themed=t.enabled!==false,themeStyle=themed?'--pk-event-primary:'+primary+';--pk-event-accent:'+accent+';--pk-event-surface:'+surface+';':'';
 return '<a class="pk-event-home" style="'+themeStyle+'" data-l href="/e/'+encodeURIComponent(ev.slug)+'"><span>'+esc(ev.edition_label||'')+' · '+ev.year+'</span><b>'+esc(ev.title)+'</b><small>'+esc(ev.venue)+' · '+eventDateLabel(ev.starts_at)+' – '+eventDateLabel(ev.ends_at)+'</small><strong>ആഘോഷ വിവരങ്ങൾ കാണുക →</strong></a>';
}
async function eventView(slug,request=routeRequest){
 view('<div class="empty">ആഘോഷ വിവരങ്ങൾ തുറക്കുന്നു…</div>');
 const q=await withTimeout(sb.from('events').select('*').eq('slug',slug).eq('status','published').gt('ends_at',new Date().toISOString()).maybeSingle(),12000,'ആഘോഷ വിവരം ലഭിക്കാൻ വൈകുന്നു.');
 if(request!==routeRequest)return;if(q.error)throw q.error;const ev=q.data;
 if(!ev)return view('<div class="empty">ഈ ആഘോഷം ഇപ്പോൾ ലഭ്യമല്ല.</div>');
 const results=await Promise.all([
  sb.from('event_sights').select('*').eq('event_id',ev.id).eq('status','published').order('sort_order'),
  sb.from('event_programs').select('*').eq('event_id',ev.id).eq('status','published').order('sort_order'),
  sb.from('event_notices').select('*').eq('event_id',ev.id).eq('status','published').order('created_at',{ascending:false})
 ]);
 if(request!==routeRequest)return;for(const r of results)if(r.error)throw r.error;
 const sights=results[0].data||[],programs=results[1].data||[],notices=results[2].data||[];
 const t=ev.theme||{},safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 const themed=t.enabled!==false,primary=safeColor(t.primary,'#5b1024'),accent=safeColor(t.accent,'#d8b65b'),surface=safeColor(t.surface,'#fff8e9');
 const pageStyle=themed?'--pk-event-primary:'+primary+';--pk-event-accent:'+accent+';--pk-event-surface:'+surface+';':'';
 const heroOverlay=themed?'linear-gradient(180deg,rgba(0,0,0,.12),rgba(0,0,0,.88))':'linear-gradient(180deg,rgba(48,5,20,.2),rgba(48,5,20,.86))';
 const heroStyle=(pageStyle? pageStyle:'')+(ev.background_url?'background-image:'+heroOverlay+',url('+JSON.stringify(ev.background_url)+');':'');
 const fullTitle=[ev.edition_label,ev.title,ev.year].filter(Boolean).join(' '),displayTitle=[ev.title,ev.year].filter(Boolean).join(' ');
 setTitle(fullTitle);
 const section=(heading,content)=>content?'<section class="pk-event-section"><h2>'+heading+'</h2>'+content+'</section>':'';
 view('<main class="pk-event-page" style="'+pageStyle+'"><header class="pk-event-hero" style="'+heroStyle+'"><span>'+esc(ev.edition_label||'')+' പതിപ്പ്</span><h1>'+esc(displayTitle)+'</h1><p>'+esc(ev.venue)+' · '+eventDateLabel(ev.starts_at)+' – '+eventDateLabel(ev.ends_at)+'</p></header><section class="pk-event-intro"><p>'+esc(ev.summary||'')+'</p><h2>നേർച്ചയുടെ സ്മരണ</h2><p>'+esc(ev.history||'')+'</p></section>'+
 section('അറിയിപ്പുകൾ',notices.map(x=>'<article class="pk-event-card"><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p></article>').join(''))+
 section('കാഴ്ചകൾ',sights.map(x=>'<article class="pk-event-card"><b>'+esc(x.name)+'</b>'+(x.origin?'<small>'+esc(x.origin)+'</small>':'')+(x.description?'<p>'+esc(x.description)+'</p>':'')+(x.features?.length?'<p>'+x.features.map(esc).join(' · ')+'</p>':'')+'</article>').join(''))+
 section('പരിപാടികൾ',programs.map(x=>'<article class="pk-event-card"><b>'+esc(x.title)+'</b>'+(x.starts_at?'<small>'+new Date(x.starts_at).toLocaleString('ml-IN',{timeZone:'Asia/Kolkata'})+'</small>':'')+(x.details?'<p>'+esc(x.details)+'</p>':'')+'</article>').join(''))+
 '<p class="pk-event-back"><a data-l href="/">ഹോം പേജിലേക്ക് മടങ്ങുക</a></p></main>','wrap pk-event-wrap');
}

const eventImages=item=>Array.isArray(item?.gallery_images)?item.gallery_images.filter(u=>typeof u==='string'&&(u.startsWith('https://')||u.startsWith('http://'))):[];
const randomEventImage=item=>{const images=eventImages(item);if(!images.length)return '';const p=item?.theme_palette||{};if(p.random===false&&Number.isInteger(p.cover)&&images[p.cover])return images[p.cover];return images[Math.floor(Math.random()*images.length)]};
const crumbs=(id,last)=>`<div class="crumbs"><a data-l href="/">ഹോം</a>${chain(id).map((c,k,a)=>` › ${k==a.length-1&&!last?esc(c.name):`<a data-l href="${categoryUrl(c.id)}">${esc(c.name)}</a>`}`).join('')}${last?' › '+esc(last):''}</div>`;
function itemContextLine(i){const rows=String(i.fields||'').split('\\n').map(x=>x.trim()).filter(Boolean).map(line=>{const k=line.search(/[:|]/);return k<0?['',line]:[line.slice(0,k).trim(),line.slice(k+1).trim()]});const get=pattern=>rows.find(([k,v])=>pattern.test(k)&&v)?.[1]||'';const institution=isInstitutionCategory(i.category_id)||!!get(/സ്ഥാപനത്തിന്റെ തരം/i);const role=get(/സ്ഥാപനത്തിന്റെ \/ ജോലിയുടെ പ്രവർത്തന രീതി|തൊഴിൽ|തൊഴിൽ \/ സേവനം|സേവനം|പ്രൊഫഷൻ|സ്ഥാപനത്തിന്റെ തരം/i)||i.subtitle||((institution?'സ്ഥാപനം: ':'ജോലി: ')+(CM[i.category_id]?.name||label(i.category_id)));return [i.place?'📍 '+i.place:'',role?'🏢 '+role:''].filter(Boolean).join(' · ')}
const card=i=>{const cover=i.image_url||randomEventImage(i);const phone=digits(i.phone);const whatsapp=wa(i.whatsapp||i.phone);const actions=(phone||whatsapp)?`<div class="directory-card-actions"><span>${phone?`<a class="directory-action-call" href="tel:${phone}" aria-label="${esc(i.title)} വിളിക്കുക" title="വിളിക്കുക"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.8 9 3.2l2.1 5.1-2 1.5a15.2 15.2 0 0 0 5.1 5.1l1.5-2 5.1 2.1-.6 2.4a2 2 0 0 1-2 1.5A15.9 15.9 0 0 1 5.1 5.8a2 2 0 0 1 1.5-2Z"/></svg></a>`:''}</span>${whatsapp?`<a class="directory-action-whatsapp" href="https://wa.me/${whatsapp}" target="_blank" rel="noopener" aria-label="${esc(i.title)} WhatsApp ചെയ്യുക" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.8a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.3-5a8.4 8.4 0 1 1 16.2-3.7Z"/><path d="M8.2 7.8c-.3-.6-.6-.6-.9-.6h-.7c-.2 0-.6.1-.9.5-.3.4-1.1 1.1-1.1 2.6s1.1 3 1.3 3.2c.2.2 2.1 3.4 5.2 4.6 2.6 1 3.1.8 3.7.7.6-.1 1.9-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.7-.4l-2.2-1.1c-.3-.1-.5-.2-.7.2-.2.3-.8 1.1-1 1.3-.2.2-.4.2-.7.1-.3-.1-1.4-.5-2.7-1.7-1-.9-1.7-2.1-1.9-2.4-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6Z"/></svg></a>`:''}</div>`:'';return `<div class="directory-card-row"><a data-l href="${itemUrl(i)}" class="card">${cover?`<img loading="lazy" decoding="async" fetchpriority="low" src="${esc(img(cover))}" alt="">`:`<span class="ph">${esc((CM[i.category_id]||{}).icon||'📍')}</span>`}<div class="ci"><b>${esc(i.title)}</b>${i.subtitle?`<span>${esc(i.subtitle)}</span>`:''}${itemContextLine(i)?'<span>'+esc(itemContextLine(i))+'</span>':''}${i.unconfirmed?'<em class="unc">സ്ഥിരീകരിച്ചിട്ടില്ല</em>':''}</div></a>${actions}</div>`};
// Banner images are reserved for top-level categories only; subcategories use icons only.
const categoryImage=c=>{if(c.parent_id!==null&&c.parent_id!==undefined)return '';return (c.id===3&&ACTIVE_EVENT&&ACTIVE_EVENT.theme_palette?.category!==false?randomEventImage(ACTIVE_EVENT):'')||c.image_url};
const iconSpecs={
  home:{color:'#294568',bg:'#f4f1e8',svg:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'},
  history:{color:'#b88745',bg:'#fbf3e5',svg:'<path d="M4 5h16v15H4z"/><path d="M8 3v4m8-4v4M8 11h8m-8 4h5"/>'},
  festival:{color:'#d58a52',bg:'#fff1e8',svg:'<path d="M12 3v3m0 0 2-2m-2 2-2-2M5 10h14l-1 10H6z"/><path d="M8 14h.01M12 14h.01M16 14h.01"/>'},
  worker:{color:'#294568',bg:'#f4f1e8',svg:'<path d="m14 6 4-3 3 3-3 4"/><path d="m13 7 4 4-7 7a2 2 0 0 1-3-3z"/><path d="m5 5 4 4m-5 1 4 4"/>'},
  shop:{color:'#bd8750',bg:'#fbf2e8',svg:'<path d="M4 10h16v10H4zM3 10l2-6h14l2 6"/><path d="M3 10a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/><path d="M9 20v-5h6v5"/>'},
  health:{color:'#d16f78',bg:'#fff0f1',svg:'<path d="M4 20V7l8-4 8 4v13"/><path d="M12 9v7m-3.5-3.5h7"/>'},
  vehicle:{color:'#5d91c2',bg:'#edf5fc',svg:'<path d="M3 13h18l-2-6H6z"/><path d="M5 13v5h14v-5m-11 5v2m8-2v2"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/>'},
  bus:{color:'#5a9b9a',bg:'#eaf6f4',svg:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M5 13h14M8 7h8M8 17h.01M16 17h.01M8 21v1m8-1v1"/>'},
  office:{color:'#8a82b8',bg:'#f1effa',svg:'<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4"/>'},
  school:{color:'#6593c5',bg:'#edf4fc',svg:'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v6c3 3 9 3 12 0v-6m4-2v7"/>'},
  worship:{color:'#9b86b5',bg:'#f5f0fa',svg:'<path d="M4 20h16M6 17h12M7 17V9h10v8M5 9h14L12 3z"/>'},
  emergency:{color:'#d66f68',bg:'#fff0ed',svg:'<path d="M12 3 21 19H3z"/><path d="M12 9v5m0 3h.01"/>'},
  gallery:{color:'#9b8bc2',bg:'#f3f0fb',svg:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 5 6"/>'},
  phone:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M7 3h10v18H7z"/><path d="M10 6h4m-3 12h2"/>'},
  club:{color:'#d8c58e',bg:'#f4f1e8',svg:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.5-3.5 2.5-5.5 6-5.5s5.5 2 6 5.5m0-4c3.5-.5 5.5 1 6 4"/>'},
  barber:{color:'#8d83b8',bg:'#f3f0fa',svg:'<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="m8 8 12 10M8 16 20 6"/>'},
  forest:{color:'#294568',bg:'#f4f1e8',svg:'<path d="m12 3 5 7h-3l4 6h-5v5h-2v-5H6l4-6H7z"/>'},
  snake:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M5 7c2-3 6-3 8 0s-1 6 2 8 5 0 5-2-2-3-4-2"/><circle cx="5" cy="7" r="1.5"/><path d="M16 11h.01"/>'},
  dog:{color:'#bd8a58',bg:'#fbf3e9',svg:'<path d="M7 9 4 6 3 11l3 2m11-4 3-3 1 5-3 2"/><path d="M6 11c0-3 2.5-5 6-5s6 2 6 5v5a6 6 0 0 1-12 0z"/><circle cx="9" cy="13" r=".7"/><circle cx="15" cy="13" r=".7"/><path d="M10 17q2 2 4 0"/>'},
  location:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'},
  foodstall:{color:'#d58b4e',bg:'#fff3e8',svg:'<path d="M3 10h18l-2 10H5z"/><path d="M4 10 6 4h12l2 6"/><path d="M3 10a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/><path d="M9 20v-5h6v5M12 4V2"/>'},
  homemade:{color:'#294568',bg:'#f4f1e8',svg:'<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>'},
  pickle:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M8 4h8v2l1 2v10a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V8l1-2z"/><path d="M8 8h8M10 12h.01M14 15h.01M11 18h.01"/>'},
  cake:{color:'#d58a9a',bg:'#fff0f3',svg:'<path d="M4 13h16v7H4z"/><path d="M4 13c0-2 2-3 4-2 1-3 4-3 5 0 2-2 5-1 5 2"/><path d="M12 3v3m-2-1 2 2 2-2"/><path d="M8 16h.01M12 16h.01M16 16h.01"/>'},
  clothing:{color:'#8c83b8',bg:'#f3f0fa',svg:'<path d="M8 5 5 7l-3 3 3 3 3-2v9h8v-9l3 2 3-3-3-3-3-2c-.5 2-1.5 3-4 3S8.5 7 8 5Z"/>'},
  other:{color:'#c09255',bg:'#fbf4e9',svg:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'},

  electrician:{color:'#d4a52f',bg:'#fff8df',svg:'<path d="m13 2-8 12h6l-1 8 9-13h-6z"/>'},
  plumber:{color:'#4d9bb4',bg:'#eaf7fb',svg:'<path d="M7 3v5a5 5 0 0 0 10 0V3M5 3h4m6 0h4M12 13v8m-3-3h6"/>'},
  carpenter:{color:'#a8794b',bg:'#fbf1e7',svg:'<path d="m14 4 6 6M4 20l9-9m-6-6 4-4 5 5-4 4zM3 21l5-5"/>'},
  painter:{color:'#a47bb8',bg:'#f6effa',svg:'<path d="m14 4 6 6-9 9-6-6zM5 13l-2 8 8-2M14 4l2-2 6 6-2 2"/>'},
  welder:{color:'#d47b43',bg:'#fff1e7',svg:'<path d="m12 2 2.2 6H21l-5.5 4 2.1 7L12 15l-5.6 4 2.1-7L3 8h6.8z"/>'},
  mechanic:{color:'#66869b',bg:'#edf4f8',svg:'<path d="M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>'},
  construction:{color:'#bd8750',bg:'#fbf2e8',svg:'<path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6M3 9h18"/>'},
  tileworker:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'},
  ac:{color:'#579eb6',bg:'#eaf7fb',svg:'<path d="M12 2v20M4 7l16 10M4 17 20 7M9 4l3 3 3-3M9 20l3-3 3 3"/>'},
  cleaning:{color:'#294568',bg:'#f4f1e8',svg:'<path d="M9 3h6l1 4H8zM10 7v4l-4 9h12l-4-9V7M9 14h6"/>'}

};
function categoryIconKey(name){
 const n=String(name||'').toLowerCase();
 if(/ഇലക്ട്രീഷ്യൻ|ഇലക്ട്രിക്കൽ|വൈദ്യുതി/.test(n))return 'electrician';
 if(/പ്ലംബർ|പ്ലംബിംഗ്/.test(n))return 'plumber';
 if(/ആശാരി|കാർപെന്റർ|മരപ്പണി|മരമിൽ|മര മിൽ|ഫർണ്ണീച്ചർ/.test(n))return 'carpenter';
 if(/പെയിന്റർ|പെയിന്റിംഗ്/.test(n))return 'painter';
 if(/വെൽഡർ|വെൽഡിംഗ്/.test(n))return 'welder';
 if(/മെക്കാനിക്|വർക്ക്ഷോപ്പ്|റിപ്പയർ|പഞ്ചർ/.test(n))return 'mechanic';
 if(/ടൈൽ|ഇന്റർലോക്ക്|സ്ലാബ് മതിൽ|കെട്ടിട നിർമ്മാണ|ബിൽഡിംഗ് മെറ്റീരിയൽ|കിണർ|സിമന്റ്|ഹാർഡ്‌വെയർ|പണി സാധനങ്ങൾ|നിർമാണം/.test(n))return 'construction';
 if(/എസി ടെക്നീഷ്യൻ|എയർ കണ്ടീഷൻ|ഫ്രിഡ്ജ്|ടിവി|ഫാൻ|സ്റ്റെബിലൈസർ/.test(n))return 'ac';
 if(/ക്ലീനിംഗ്|ഹെൽപ്പർ|തൊഴിലാളി|ഡ്രൈവർ|മറ്റ് തൊഴിലാളി|മേക്കപ്പ് ആർട്ടിസ്റ്റ്|സെപ്റ്റിക്/.test(n))return 'worker';
 if(/ടെയ്ലർ|തയ്യൽ|തുണി|വസ്ത്രം|ബാഗ്|ബ്രൈഡൽ|ഗ്രൂം|കോട്ട്/.test(n))return 'clothing';
 if(/ഫോട്ടോഗ്രാഫ|ചിത്രം|ഫോട്ടോ|ഗാലറി|മാധ്യമം|സ്റ്റിക്കർ|ഡിസൈൻ/.test(n))return 'gallery';
 if(/പന്തൽ|ഉത്സവ|പെരുന്നാൾ|നേർച്ച|ആഘോഷ|പരിപാടി|ഇവന്റ്|വിവാഹം|ഓഡിറ്റോറിയം|ഹാൾ|സാംസ്കാരിക/.test(n))return 'festival';
 if(/മത്സ്യ|ഫിഷ്|മീറ്റ്|അച്ചാർ|കേക്ക്|ബേക്കറി|ഭക്ഷണം|ഹോട്ടൽ|റെസ്റ്റോറന്റ്|കാറ്ററിംഗ്|തട്ടുകട|ജ്യൂസ്|ഫാസ്റ്റ് ഫുഡ്|പലചരക്ക്|നേവി ബ്ലൂ–ഗോൾഡ്ക്കറി|പാൽ|തൈര്|പപ്പടം|കോഴി|മുട്ട|തേങ്ങ|ഫ്ലവർ മിൽ/.test(n))return 'foodstall';
 if(/വനം വകുപ്പ്|ഫോറസ്റ്റ്/.test(n))return 'forest';
 if(/പാമ്പ് പിടുത്ത|സ്നേക്ക്/.test(n))return 'snake';
 if(/പട്ടി പിടുത്ത|നായ പിടുത്ത|ഡോഗ്/.test(n))return 'dog';
 if(/ബാർബർ|ബ്യൂട്ടി പാർലർ/.test(n))return 'barber';
 if(/കാർ ഷോറൂം|കാർ ഡീറ്റെയിലിംഗ്|പുക പരിശോധന|കാർ$|ഓട്ടോ|ട്രാവലർ|ട്രാവൽസ്|ടൂറിസ്റ്റ്|ജീപ്പ്|പിക്കപ്പ്|ലോറി|ടിപ്പർ|വാഹനം|ബൈക്ക്|സൈക്കിൾ|റെന്റൽ|റെന്റ്/.test(n))return 'vehicle';
 if(/ഫ്ലവർ|പൂക്കട|ജ്വല്ലറി|ഗ്ലാസ്|ചെരുപ്പ്|ഗിഫ്റ്റ്|ഫാൻസി|കട|ഷോപ്പ്|മാർക്കറ്റ്|സോളാർ|ഗ്യാസ്|കൊറിയർ|പക്ഷികൾ|ബേർഡ്|വെണ്ടർ/.test(n))return 'shop';
 if(/മതപരമായ സാധനങ്ങൾ|പള്ളി|ക്ഷേത്ര|ആരാധന|മസ്ജിദ്|മദ്രസ/.test(n))return 'worship';
 if(/സ്പോർട്സ്|കായിക|ക്ലബ്ബ്|സന്നദ്ധ സംഘടന|യുവജന|ആർട്സ്|ഫുട്ബോൾ|ക്രിക്കറ്റ്|വോളിബോൾ/.test(n))return 'club';
 if(/ബസ്|ട്രെയിൻ|യാത്ര|റൂട്ട്/.test(n))return 'bus';
 if(/ആശുപത്രി|ക്ലിനിക്|ഡോക്ടർ|ലാബ്|ഫാർമസി|മെഡിക്കൽ|ആംബുലൻസ്|നഴ്സ്|ഫിസിയോ|കണ്ണട|ഡെന്റൽ/.test(n))return 'health';
 if(/സ്കൂൾ|കോളേജ്|മദ്രസ|നഴ്സറി|വിദ്യാഭ്യാസ|ട്യൂഷൻ|അങ്കണവാടി|പരിശീലന/.test(n))return 'school';
 if(/പോലീസ്|ഫയർ|അടിയന്തര|ഹെൽപ് ലൈൻ|എമർജൻസി/.test(n))return 'emergency';
 if(/പഞ്ചായത്ത്|വില്ലേജ്|കൃഷിഭവൻ|പോസ്റ്റ് ഓഫീസ്|ബോർഡ്|അതോറിറ്റി|ബാങ്ക്|റിയൽ എസ്റ്റേറ്റ്|ഓഫീസ്|അക്ഷയ|ഓൺലൈൻ സർവീസ്|പ്രിന്റിംഗ്|ഫ്ലെക്സ്/.test(n))return 'office';
 if(/മൊബൈൽ|ഇലക്ട്രോണിക്|കമ്പ്യൂട്ടർ|ഫോൺ|ബന്ധപ്പെടുക/.test(n))return 'phone';
 if(/വിനോദ സഞ്ചാരം|ടൂറിസം|സ്ഥലം|വാർഡ്|പ്രദേശം|കൃഷി|പ്രകൃതി|എടക്കര|ചാവക്കാട്|കുന്നംകുളം|ആൽത്തറ|ചെമ്മണ്ണൂർ/.test(n))return 'location';
 if(/ഹോം മെയ്ഡ്|കുടിൽ വ്യവസായ|നാടൻ ഉൽപ്പന്ന/.test(n))return 'homemade';
 if(/മറ്റ് സ്ഥാപനങ്ങൾ|മറ്റുള്ളവ/.test(n))return null;
 return null;
}
function categoryIcon(c){
 // Give each category/subcategory its own semantic icon; never inherit the parent's icon.
 const key=categoryIconKey(c.name);
 const spec=key?(iconSpecs[key]||iconSpecs.location):null;
 const cls=c.parent_id==null?'category-icon-main':'category-icon-sub';
 // Keep any existing category emoji as a meaningful fallback for names without a dedicated SVG.
 const raw=String(c.icon||'').trim();
 const safeEmoji=raw&&!/[<>]/.test(raw)&&raw.length<=12?raw:'';
 if(spec){
  return '<span class="tile-icon '+cls+'" style="--icon-color:#172943;--icon-bg:#f4f1e8" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+spec.svg+'</svg></span>';
 }
 if(safeEmoji){
  return '<span class="tile-icon '+cls+'" style="--icon-color:#172943;--icon-bg:#f4f1e8" aria-hidden="true">'+esc(safeEmoji)+'</span>';
 }
 const keys=Object.keys(iconSpecs);
 const fallback=iconSpecs[keys[(Math.abs(Number(c.id)||0)+keys.length-1)%keys.length]]||iconSpecs.location;
 return '<span class="tile-icon '+cls+'" style="--icon-color:#172943;--icon-bg:#f4f1e8" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+fallback.svg+'</svg></span>';
}
const tile=c=>'<a data-l href="'+categoryUrl(c.id)+'" class="tile">'+categoryIcon(c)+'<span class="tile-name">'+esc(c.name)+'</span></a>';

function categoryMenuBranch(c){
  const kids=sortedCats(CATS.filter(x=>x.parent_id==c.id));
  const link='<a class="category-menu-link" data-l href="'+categoryUrl(c.id)+'">'+categoryIcon(c)+'<span>'+esc(c.name)+'</span></a>';
  if(!kids.length)return '<div class="category-menu-row">'+link+'</div>';
  return '<div class="category-menu-group"><div class="category-menu-row">'+link+'<button class="category-menu-expand" type="button" aria-label="'+esc(c.name)+' ഉപവിഭാഗങ്ങൾ തുറക്കുക" onclick="toggleCategorySubmenu(this)">＋</button></div><div class="category-menu-children" hidden>'+kids.map(categoryMenuBranch).join('')+'</div></div>';
}
window.toggleCategorySubmenu=button=>{
  const children=button.closest('.category-menu-group')?.querySelector(':scope > .category-menu-children');
  if(!children)return;
  const opening=children.hidden;children.hidden=!opening;button.textContent=opening?'−':'＋';button.setAttribute('aria-expanded',String(opening));
};
window.closeCategoryMenu=()=>{
  const overlay=document.getElementById('category-menu-overlay');
  if(!overlay)return;overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');
  document.querySelector('.category-menu-trigger')?.setAttribute('aria-expanded','false');
};
window.toggleCategoryMenu=()=>{
  let overlay=document.getElementById('category-menu-overlay');
  if(!overlay){
    overlay=document.createElement('div');overlay.id='category-menu-overlay';overlay.className='category-menu-overlay';overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML='<div class="category-menu-panel" role="dialog" aria-modal="true" aria-label="പ്രധാന വിഭാഗങ്ങളും ഉപവിഭാഗങ്ങളും"><div class="category-menu-head"><b>വിഭാഗങ്ങൾ തിരഞ്ഞെടുക്കാം</b><button class="category-menu-close" type="button" aria-label="അടയ്ക്കുക" onclick="closeCategoryMenu()">×</button></div><div class="category-menu-list" id="category-menu-list"></div></div>';
    overlay.addEventListener('click',e=>{if(e.target===overlay)closeCategoryMenu()});
    document.body.appendChild(overlay);
  }
  const list=document.getElementById('category-menu-list');
  const roots=sortedCats(CATS.filter(c=>c.parent_id==null));
  list.innerHTML=roots.length?roots.map(categoryMenuBranch).join(''):'<p class="category-menu-empty">വിഭാഗങ്ങൾ ലോഡ് ചെയ്യുന്നു. കുറച്ച് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.</p>';
  overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');
  document.querySelector('.category-menu-trigger')?.setAttribute('aria-expanded','true');
};

function setTitle(t){document.title=(t?t+' – ':'')+'PUNNU_KARAN'}
// Keep the public homepage discoverable, but prevent directory routes from appearing in search engines.
function setRouteRobots(path){
  let meta=document.querySelector('meta[name="robots"]');
  if(!meta){meta=document.createElement('meta');meta.name='robots';document.head.appendChild(meta)}
  meta.content=(path==='/'?'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1':'noindex,nofollow,noarchive,nosnippet');
}
function nav(k){document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.k==k))}
const view=(h,cls='wrap')=>{document.body.classList.remove('pk-home-page');app.innerHTML=`<div class="${cls}">${h}</div>`;if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)window.scrollTo({top:0,behavior:'smooth'});else window.scrollTo(0,0)};

// ---------- ROUTER ----------
function go(p){closeCategoryMenu();history.pushState({},'',p);route()}
document.addEventListener('click',e=>{const a=e.target.closest('a[data-l]');if(a&&!e.metaKey){e.preventDefault();go(a.getAttribute('href'))}});
window.addEventListener('popstate',route);
async function ensurePublic(){
  if(window._loaded)return;
  if(!window._publicLoading){
    window._publicLoading=Promise.race([
      loadPublic(),
      new Promise((_,reject)=>setTimeout(()=>reject(new Error('ഡാറ്റ ലഭിക്കാൻ സമയപരിധി കഴിഞ്ഞു. നെറ്റ്‌വർക്ക് അല്ലെങ്കിൽ Supabase കണക്ഷൻ പരിശോധിക്കുക.')),12000))
    ]).then(()=>{window._loaded=1}).finally(()=>{window._publicLoading=null});
  }
  await window._publicLoading;
}
let routeRequest=0;
async function route(){
  const request=++routeRequest;
  const u=new URL(location.href),p=u.pathname.replace(/\/+$/,'')||'/';
  setRouteRobots(p);
  document.body.classList.toggle('admin-route',p.startsWith('/admin'));
  if(!p.startsWith('/admin'))stopAdminIdleMonitor();
  try{
    if(p.startsWith('/admin')){nav('');return await adminView()}
    if(!window._loaded&&p==='/'){
      nav('home');homeView();
      await ensurePublic();
      if(request!==routeRequest)return;
      if((location.pathname.replace(/\/+$/,'')||'/')==='/')homeView();
      return;
    }
    if(!window._loaded)await ensurePublic();
    if(request!==routeRequest)return;
    let m;
    if(p=='/'){nav('home');return homeView()}
    if(m=p.match(/^\/e\/([a-z0-9-]+)/))return await eventView(m[1],request);
    if(m=p.match(/^\/c\/(\d+)/))return await catView(+m[1],request);
    if(m=p.match(/(?:^|\/)c-(\d+)$/))return await catView(+m[1],request);
    if(m=p.match(/^\/i\/(\d+)/))return await itemView(+m[1],request);
    if(m=p.match(/(?:^|\/)i-(\d+)(?:\/|$)/))return await itemView(+m[1],request);
    if(p=='/search'){nav('search');return await searchView(u.searchParams.get('q')||'',request)}
    if(p=='/submit'){nav('submit');return submitView(+(u.searchParams.get('category')||0))}
    if(p=='/contact'){nav('contact');return contactView()}
    view('<p class="empty">ഈ പേജ് കണ്ടെത്താനായില്ല. <a data-l href="/"><u>ഹോമിലേക്ക്</u></a></p>');
  }catch(err){if(request!==routeRequest)return;console.error(err);view(`<div class="wrap"><div class="empty"><b>ദയവായി ക്ഷമിക്കണം, സൈറ്റ് ഡൗൺ ആണ്. ഞങ്ങൾ പരിശോധിച്ചു വരികയാണ്.</b><p style="margin-top:12px"><button class="btn" onclick="location.reload()">വീണ്ടും ശ്രമിക്കുക</button></p></div></div>`)}
}


/* Shared database live-sync: public content updates across desktop, mobile and Android. */
let pkLiveSyncTimer=null,pkLiveSyncBusy=false,pkLiveSyncQueued=false,pkLiveSyncChannel=null;
function pkScheduleLiveRefresh(){
 if(!navigator.onLine||document.hidden||location.pathname.startsWith('/admin'))return;
 if(pkLiveSyncBusy){pkLiveSyncQueued=true;return}
 if(pkLiveSyncTimer)clearTimeout(pkLiveSyncTimer);
 pkLiveSyncTimer=setTimeout(async()=>{
  pkLiveSyncTimer=null;
  if(!navigator.onLine||document.hidden||location.pathname.startsWith('/admin'))return;
  if(pkLiveSyncBusy){pkLiveSyncQueued=true;return}
  pkLiveSyncBusy=true;
  try{
   romanizedSearchItems=null;
   romanizedSearchItemsFetchedAt=0;
   categoryItemsCache.clear();
   await loadPublic();
   window._loaded=1;
   await route();
  }catch(error){
   console.warn('Punnukaran live refresh deferred:',error);
  }finally{
   pkLiveSyncBusy=false;
   if(pkLiveSyncQueued){
    pkLiveSyncQueued=false;
    pkScheduleLiveRefresh();
   }
  }
 },300);
}
function startPunnukaranLiveSync(){
 if(pkLiveSyncChannel)return;
 const changed=()=>pkScheduleLiveRefresh();
 pkLiveSyncChannel=sb.channel('punnukaran-public-data-sync')
  .on('postgres_changes',{event:'*',schema:'public',table:'categories'},changed)
  .on('postgres_changes',{event:'*',schema:'public',table:'items'},changed)
  .on('postgres_changes',{event:'*',schema:'public',table:'settings'},changed)
  .subscribe(status=>{
   if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Punnukaran live-sync connection:',status);
  });
 let wasHidden=document.hidden;
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){wasHidden=true;return}
  if(wasHidden){wasHidden=false;pkScheduleLiveRefresh()}
 });
 window.addEventListener('online',pkScheduleLiveRefresh,{passive:true});
}
startPunnukaranLiveSync();


// ---------- PUBLIC VIEWS ----------
function searchBox(q=''){
 const id='search-suggest-'+(++searchBox.count);
 return '<div class="search-autocomplete"><form class="sbox" onsubmit="event.preventDefault();go(\'/search?q=\'+encodeURIComponent(this.q.value.trim()))"><input name="q" value="'+esc(q)+'" placeholder="തിരയേണ്ടത് ഇവിടെ കൊടുക്കുക" enterkeyhint="search" aria-label="തിരയേണ്ടത് ഇവിടെ കൊടുക്കുക" autocomplete="off" aria-autocomplete="list" aria-controls="'+id+'" oninput="showSearchSuggestions(this)" onfocus="showSearchSuggestions(this)"><button type="submit" class="search-submit"><span aria-hidden="true">🔍</span><span>തിരയുക</span></button></form><div class="search-suggestions" id="'+id+'" hidden></div></div>';
}
searchBox.count=0;
const searchSuggestTimers=new WeakMap();
const searchSuggestVersions=new WeakMap();
const searchSuggestCache=new Map();
const SEARCH_SUGGEST_CACHE_TTL=90000;
const SEARCH_SUGGEST_CACHE_MAX=160;
function searchSuggestCacheGet(key){
 const hit=searchSuggestCache.get(key);
 if(!hit)return null;
 if(Date.now()-hit.time>SEARCH_SUGGEST_CACHE_TTL){searchSuggestCache.delete(key);return null}
 searchSuggestCache.delete(key);searchSuggestCache.set(key,hit);
 return hit.value;
}
function searchSuggestCacheSet(key,value){
 searchSuggestCache.delete(key);searchSuggestCache.set(key,{time:Date.now(),value});
 while(searchSuggestCache.size>SEARCH_SUGGEST_CACHE_MAX)searchSuggestCache.delete(searchSuggestCache.keys().next().value);
}
window.showSearchSuggestions=input=>{
 const box=input.closest('.search-autocomplete'),panel=box?.querySelector('.search-suggestions');
 if(!panel)return;
 const raw=String(input.value||'').trim(),term=raw.toLocaleLowerCase();
 const prior=searchSuggestTimers.get(input);
 if(prior)clearTimeout(prior);
 const version=(searchSuggestVersions.get(input)||0)+1;
 searchSuggestVersions.set(input,version);
 if(!term){panel.hidden=true;panel.innerHTML='';return}
 const cached=searchSuggestCacheGet(term);
 const render=(found=[])=>{
  if(!input.isConnected||searchSuggestVersions.get(input)!==version||String(input.value||'').trim().toLocaleLowerCase()!==term)return;
  const matches=CATS.filter(c=>visible(c)&&categorySearchMatch(c,term)).sort(suggestionSort).slice(0,8);
  const categoryLinks=matches.map(c=>'<a data-l href="'+categoryUrl(c.id)+'"><span class="suggestion-text"><b>'+esc(c.name)+'</b><small>'+esc(label(c.id))+'</small></span><span class="suggestion-arrow">›</span></a>').join('');
  const itemLinks=found.map(i=>'<a data-l class="suggestion-item suggestion-listing" href="'+itemUrl(i)+'"><span class="suggestion-text"><b>'+esc(i.title)+'</b><small>'+esc(itemContextLine(i)||label(i.category_id))+'</small></span><span class="suggestion-arrow">›</span></a>').join('');
  const search='<a data-l class="suggestion-search" href="/search?q='+encodeURIComponent(raw)+'">⌕ <span>“'+esc(raw)+'” തിരയുക</span><span class="suggestion-arrow">→</span></a>';
  panel.innerHTML=(itemLinks?'<div class="suggestion-group-title">ലഭ്യമായ വിവരങ്ങൾ</div>'+itemLinks:'')+(categoryLinks?'<div class="suggestion-group-title">വിഭാഗങ്ങൾ</div>'+categoryLinks:'')+search;
  panel.hidden=false;
 };
 if(cached){render(cached);return}
 // Show matching categories and the search action immediately; fetch listing matches in the background.
 render([]);
 if(term.length<2)return;
 const timer=setTimeout(async()=>{
  if(!input.isConnected||searchSuggestVersions.get(input)!==version)return;
  const safe=raw.replace(/[%_(),]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
  if(!safe){searchSuggestCacheSet(term,[]);render([]);return}
  const fields=['title','subtitle','place','body','fields','phone','whatsapp'];
  const filters=fields.map(k=>k+'.ilike.%'+safe+'%').join(',');
  try{
   const ids=CATS.filter(c=>visible(c)&&categorySearchMatch(c,term)).map(c=>c.id);
   const aliasItemIds=Object.entries(APPROVED_SEARCH_ALIASES.items).filter(([,aliases])=>aliases.some(alias=>searchTextMatch(alias,term))).map(([id])=>Number(id)).filter(Number.isFinite);
   const directQuery=sb.from('items').select('id,category_id,title,subtitle,place,fields').eq('status','published').eq('hidden',false).or(filters).order('updated_at',{ascending:false}).limit(8);
   const categoryQuery=ids.length?sb.from('items').select('id,category_id,title,subtitle,place,fields').in('category_id',ids).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(8):Promise.resolve({data:[],error:null});
   const aliasQuery=aliasItemIds.length?sb.from('items').select('id,category_id,title,subtitle,place,fields').in('id',aliasItemIds).eq('status','published').eq('hidden',false).limit(8):Promise.resolve({data:[],error:null});
   const [direct,byCategory,byAlias]=await Promise.all([directQuery,categoryQuery,aliasQuery]);
   if(direct.error||byCategory.error||byAlias.error)console.warn('Search suggestions:',direct.error||byCategory.error||byAlias.error);
   const found=[...new Map([...(direct.data||[]),...(byCategory.data||[]),...(byAlias.data||[])].map(i=>[i.id,i])).values()].slice(0,6);
   searchSuggestCacheSet(term,found);
   render(found);
  }catch(error){console.warn('Search suggestions failed:',error);render([])}
 },100);
 searchSuggestTimers.set(input,timer);
};
let homeSlideIndex=0,homeSlideTimer=null,homePopularRotationTimer=null,homePopularBucketSeen=null;
function homeVisibleSlides(){return 1;}
function websiteDirectoryPublished(){return String(SET.website_directory_published||'false').trim().toLowerCase()==='true'}
function websiteHiddenItemIds(){const raw=SET.website_hidden_item_ids;if(Array.isArray(raw))return raw.map(Number).filter(Number.isFinite);if(typeof raw==='string'){try{const parsed=JSON.parse(raw);if(Array.isArray(parsed))return parsed.map(Number).filter(Number.isFinite)}catch{}}return []}
function websiteItemHidden(id){return websiteHiddenItemIds().includes(Number(id))}
function applyWebsiteVisibilityMode(){const active=!websiteDirectoryPublished();document.body.classList.toggle('website-collection-mode',active);let style=document.getElementById('pk-website-collection-style');if(!style){style=document.createElement('style');style.id='pk-website-collection-style';document.head.appendChild(style)}style.textContent='body.website-collection-mode .nav a[data-k="search"],body.website-collection-mode .nav a[data-k="contact"],body.website-collection-mode footer{display:none!important}';}
function homePageCopy(){const raw=SET.home_page_copy;let v={};if(raw&&typeof raw==='object'&&!Array.isArray(raw))v=raw;else if(typeof raw==='string'){try{v=JSON.parse(raw)||{}}catch{}}return {categoryHeading:v.categoryHeading||'ആവശ്യമുള്ളത് തിരഞ്ഞെടുക്കൂ',comingSoon:v.comingSoon||'Coming Soon',joinLine1:v.joinLine1||'നിങ്ങൾക്കും ചേരാം',joinLine2:v.joinLine2||'നാടിന്റെ ഡയറക്ടറിയിൽ',joinButton:v.joinButton||'വിവരങ്ങൾ ചേർക്കുക'};}
function homeFeatureTitles(){const raw=SET.home_feature_titles;let value={};if(raw&&typeof raw==='object'&&!Array.isArray(raw))value=raw;else if(typeof raw==='string'){try{value=JSON.parse(raw)||{}}catch{}}return {header:value.header||'Punnukaran ആപ്പിലെ പുതിയ വിവരങ്ങൾ',today:value.today||'കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്',popular:value.popular||'പുതിയതായി ചേർത്തവർ',latest:value.latest||'കൂടുതൽ തിരഞ്ഞത്',total:value.total||'ലഭ്യമായ വിവരങ്ങൾ',filters:value.filters&&typeof value.filters==='object'?value.filters:{}};}
function homeFeatureCard(title,icon,tone,entries){const rows=entries.length?entries.map(item=>'<div class="home-feature-entry"><b>'+esc(item.name)+'</b><span>'+esc([item.place,item.detail].filter(Boolean).join(' · '))+'</span></div>').join(''):'<p>വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും.</p>';return '<section class="home-daily-block home-daily-'+tone+'"><h3>'+icon+' '+title+'</h3><div class="home-feature-entries home-feature-entries-list">'+rows+'</div></section>';}
function homeDailyCard(data={}){
 const titles=homeFeatureTitles();
 const countBlock='<section class="home-daily-block home-daily-total"><h3>📚 '+esc(titles.total)+'</h3><div class="home-feature-total">'+(Number.isFinite(Number(data.total))?Number(data.total).toLocaleString('en-IN'):'—')+'</div><small>പ്രസിദ്ധീകരിച്ച വിവരങ്ങൾ</small></section>';
 const parts=[homeFeatureCard(titles.today,'🏢','new',data.featured||[]),homeFeatureCard(titles.popular,'✨','views',data.latest||[]),homeFeatureCard(titles.latest,'🔎','popular',data.search||[]),countBlock];
 return '<article class="home-slide home-feature-slide home-feature-daily"><div class="home-daily-card"><header><span>📊</span><div><small>PUNNUKARAN 24x7</small><h2>'+esc(titles.header)+'</h2></div></header><div class="home-daily-grid">'+parts.join('')+'</div></div></article>';
 }
function homeSlides(top){const items=homeSliderItems().slice(0,5);return '<section class="home-rotator" aria-label="പ്രധാന വിവരങ്ങൾ സ്ലൈഡർ"><div class="home-slide-window"><div class="home-slide-track" id="home-slide-track" data-original-count="'+(items.length+1)+'">'+homeDailyCard()+homeSliderMarkup(items)+'</div></div></section>';}
function pollVoterId(){try{let id=localStorage.getItem('pk_daily_poll_voter');if(!id){id=crypto.randomUUID();localStorage.setItem('pk_daily_poll_voter',id)}return id}catch{return crypto.randomUUID()}}
window.voteDailyPoll=async(pollId,optionIndex)=>{try{const {data,error}=await sb.rpc('cast_daily_poll_vote',{p_poll_id:pollId,p_option_index:optionIndex,p_voter_id:pollVoterId()});if(error)throw error;if(!data?.accepted){toast(data?.message||'വോട്ട് സ്വീകരിക്കാനായില്ല.');return}toast('നിങ്ങളുടെ വോട്ട് രേഖപ്പെടുത്തി.');await refreshHomeFeatureSlides()}catch(error){console.warn('Poll vote failed:',error);toast('വോട്ട് രേഖപ്പെടുത്താനായില്ല. വീണ്ടും ശ്രമിക്കുക.')}};
function eightHourCategorySet(rows){const bucket=Math.floor(Date.now()/(8*60*60*1000));const source=(rows||[]).filter(x=>isInstitutionCategory(x.category_id??x.id));const candidates=source.length?source:CATS.filter(c=>isInstitutionCategory(c.id)).map(c=>({category_id:c.id,name:c.name,search_count:0}));const hash=value=>{let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};return candidates.slice().sort((a,b)=>hash(bucket+':'+(a.category_id??a.id))-hash(bucket+':'+(b.category_id??b.id))).slice(0,4).map(x=>({name:x.name||CM[x.category_id??x.id]?.name||'വിഭാഗം',place:Number(x.search_count)>0?x.search_count+' തിരച്ചിലുകൾ':'സ്ഥാപന വിഭാഗം'}));}
function homeFeatureRootId(categoryId){
 let current=CM[Number(categoryId)]||CATS.find(c=>Number(c.id)===Number(categoryId)),guard=0;
 while(current&&guard++<24){if(current.parent_id==null)return Number(current.id);const parentId=Number(current.parent_id);current=CM[parentId]||CATS.find(c=>Number(c.id)===parentId);}
 return 0;
}
function isAllowedHomeFeatureCategory(categoryId){return [5,98,220,164].includes(homeFeatureRootId(categoryId));}
const HOME_FEATURE_DEFAULT_CATEGORIES=[5,98,220,164];
function homeFeatureSelectedIds(key){const filters=homeFeatureTitles().filters||{};const raw=filters[key];const selected=Array.isArray(raw)?raw.map(Number).filter(Number.isFinite):(key==='featured'?[5]:HOME_FEATURE_DEFAULT_CATEGORIES);const ids=new Set(selected);let changed=true;while(changed){changed=false;for(const c of CATS){if(c.parent_id!=null&&ids.has(Number(c.parent_id))&&!ids.has(Number(c.id))){ids.add(Number(c.id));changed=true}}}return ids;}
function homeFeatureFilterKey(){return ['featured','latest','search'].map(key=>key+':'+[...homeFeatureSelectedIds(key)].sort((a,b)=>a-b).join(',')).join('|');}
function saudiHomeFeatureSlot(){
 const shifted=new Date(Date.now()+3*60*60*1000);
 let date=shifted.toISOString().slice(0,10),hour=shifted.getUTCHours(),slot;
 if(hour>=14)slot=14;
 else if(hour>=6)slot=6;
 else {shifted.setUTCDate(shifted.getUTCDate()-1);date=shifted.toISOString().slice(0,10);slot=14;}
 return date+'-'+String(slot).padStart(2,'0');
}
async function refreshHomeFeatureSlides(){try{
 const slot=saudiHomeFeatureSlot();
 let cached=window.__pkHomeFeatureCache||null;
 if(!cached){try{cached=JSON.parse(localStorage.getItem('pk_home_feature_cards')||'null')}catch{}}
 const [countResult,settingsResult]=await Promise.all([
  sb.from('items').select('id',{count:'exact',head:true}).eq('status','published').eq('hidden',false),
  sb.from('settings').select('key,value').eq('key','home_feature_titles')
 ]);
 if(countResult.error)throw countResult.error;
 if(settingsResult.error)throw settingsResult.error;
 (settingsResult.data||[]).forEach(row=>{SET[row.key]=row.value});
 const filterKey=homeFeatureFilterKey();
 const needsNewCards=!cached||cached.slot!==slot||!cached.data||cached.filterKey!==filterKey;
 let cardData=cached?.data||null;
 if(needsNewCards){
  const [itemsResult,popularResult]=await Promise.all([
   sb.from('items').select('id,title,place,fields,subtitle,category_id,created_at').eq('status','published').eq('hidden',false).order('created_at',{ascending:false}).limit(1000),
   sb.rpc('get_popular_search_categories',{p_days:30,p_limit:50})
  ]);
  if(itemsResult.error)throw itemsResult.error;
  const rows=(itemsResult.data||[]).filter(x=>!websiteItemHidden(x.id));
  const featuredIds=homeFeatureSelectedIds('featured'),latestIds=homeFeatureSelectedIds('latest'),searchIds=homeFeatureSelectedIds('search');
  const pickRandom=list=>list.length?list[Math.floor(Math.random()*list.length)]:null;
  const featured=pickRandom(rows.filter(x=>featuredIds.has(Number(x.category_id))));
  const recent=rows.filter(x=>latestIds.has(Number(x.category_id))).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,3).map(x=>({id:x.id,name:x.title,place:''}));
  const popularRows=!popularResult.error?(popularResult.data||[]):[];
  const popularRow=popularRows.find(x=>searchIds.has(Number(x.category_id??x.id)));
  const searchCandidates=CATS.filter(c=>searchIds.has(Number(c.id)));
  const searchRow=popularRow||pickRandom(searchCandidates);
  const search=searchRow?[{id:searchRow.category_id??searchRow.id,name:searchRow.name||CM[searchRow.category_id??searchRow.id]?.name||'',place:''}].filter(x=>x.name):[];
  cardData={featured:featured?[{id:featured.id,name:featured.title,place:[featured.subtitle,itemContextLine(featured)].filter(Boolean).join(' · ')||featured.place||'സ്ഥലം ചേർത്തിട്ടില്ല'}]:[],latest:recent,search};
  cached={slot,filterKey,data:cardData};
  window.__pkHomeFeatureCache=cached;
  try{localStorage.setItem('pk_home_feature_cards',JSON.stringify(cached))}catch{}
 }else{
  window.__pkHomeFeatureCache=cached;
 }
 const total=Math.max(0,(countResult.count??0)-websiteHiddenItemIds().length);
 const data={...cardData,total};
 const card=document.querySelector('#home-slide-track>.home-feature-daily');
 if(card)card.outerHTML=homeDailyCard(data);
 updateHomeSlidePosition();
}catch(error){console.warn('Dynamic home slide could not be refreshed:',error)}}
function pkEngagementVisitorId(){try{let id=localStorage.getItem('pk_engagement_visitor');if(!id){id=crypto.randomUUID();localStorage.setItem('pk_engagement_visitor',id)}return id}catch{return crypto.randomUUID()}}
async function trackItemView(itemId){try{const {error}=await sb.from('item_views').insert({item_id:itemId,visitor_id:pkEngagementVisitorId()});if(error&&error.code!=='23505')throw error}catch(error){console.warn('Item view tracking skipped:',error)}}
async function trackSearchCategories(categoryIds){try{const ids=[...new Set((categoryIds||[]).map(Number).filter(Number.isFinite))].slice(0,8);if(!ids.length)return;const visitor=pkEngagementVisitorId(),day=new Date().toISOString().slice(0,10),pending=ids.filter(id=>!localStorage.getItem('pk_search_'+id+'_'+day));if(!pending.length)return;const {error}=await sb.from('search_events').insert(pending.map(category_id=>({category_id,visitor_id:visitor})));if(error&&error.code!=='23505')throw error;pending.forEach(id=>localStorage.setItem('pk_search_'+id+'_'+day,'1'))}catch(error){console.warn('Search analytics skipped:',error)}}
function updateHomeSlidePosition(){
 const track=document.getElementById('home-slide-track');if(!track||track._homeMoving)return;
 const slides=Array.from(track.children),count=slides.length;if(!count)return;
 const visible=homeVisibleSlides();
 const viewport=track.parentElement.clientWidth;
 const gap=window.innerWidth>=1024?16:0;
 const slideWidth=Math.max(0,(viewport-gap*(visible-1))/visible);
 track.style.height='auto';
 track.style.setProperty('--home-slide-width',slideWidth+'px');
 track.style.setProperty('width',(count*slideWidth+gap*Math.max(0,count-1))+'px','important');
 track.style.setProperty('gap',gap+'px','important');
 slides.forEach(slide=>{
  slide.style.setProperty('flex','0 0 '+slideWidth+'px','important');
  slide.style.height='auto';slide.style.minHeight='0';
  slide.style.setProperty('width',slideWidth+'px','important');
 });
 track.style.transform='translate3d(0,0,0)';
 warmHomeSlideImages();
}
window.addEventListener('resize',()=>{
 const track=document.getElementById('home-slide-track');
 if(track)track._homeMoving=false;
 homeSlideIndex=0;/* No clone pass: slides are reordered directly. */updateHomeSlidePosition();
});
window.homeSlideTo=index=>{
 const track=document.getElementById('home-slide-track');if(!track||track._homeMoving)return;
 const count=track.children.length;if(!count)return;
 const target=Math.max(0,Math.min(count-1,Number(index)||0));
 for(let i=0;i<target;i++)if(track.firstElementChild)track.appendChild(track.firstElementChild);
 homeSlideIndex=0;updateHomeSlidePosition();
};
window.homeSlide=step=>{
 const track=document.getElementById('home-slide-track');if(!track||track._homeMoving)return;
 // Move forward one slide, then recycle the outgoing slide to the end.
 if(step<0)return;
 const count=track.children.length;if(count<2)return;
 const visible=homeVisibleSlides();
 const gap=window.innerWidth>=1024?16:0;
 const viewport=track.parentElement.clientWidth;
 const slideWidth=Math.max(0,(viewport-gap*(visible-1))/visible);
 const distance=slideWidth+gap;
 track._homeMoving=true;
 const finish=()=>{
  if(!track._homeMoving)return;
  track.style.transition='none';
  if(track.firstElementChild)track.appendChild(track.firstElementChild);
  track.style.transform='translate3d(0,0,0)';
  track.offsetHeight;
  track.style.transition='';
  track._homeMoving=false;
  warmHomeSlideImages();
 };
 const onEnd=e=>{if(e.target===track&&e.propertyName==='transform')finish()};
 track.addEventListener('transitionend',onEnd,{once:true});
 track.style.transform='translate3d(-'+distance+'px,0,0)';
 // Fallback for browsers that suppress transitionend (including reduced-motion mode).
 setTimeout(finish,750);
};
function renderHomeSlideControls(count){
 return '';
}
function homeHeroText(device,part,fallback=''){const raw=SET['home_hero_'+part+'_'+device];return typeof raw==='string'&&raw.trim()?raw.trim():fallback;}
function homeHeroImageDesktop(){
 const raw=Object.prototype.hasOwnProperty.call(SET,'home_hero_image_desktop')?SET.home_hero_image_desktop:SET.home_hero_image;
 return typeof raw==='string'&&/^https?:\/\//.test(raw)?raw:'';
}
function homeHeroImageMobile(){
 const raw=Object.prototype.hasOwnProperty.call(SET,'home_hero_image_mobile')?SET.home_hero_image_mobile:(Object.prototype.hasOwnProperty.call(SET,'home_hero_image_desktop')?SET.home_hero_image_desktop:SET.home_hero_image);
 return typeof raw==='string'&&/^https?:\/\//.test(raw)?raw:'';
}
async function removeHomeHeroImageIfUnused(oldUrl){
 if(!oldUrl||!oldUrl.startsWith('http'))return;
 const {data,error}=await sb.from('settings').select('key,value').in('key',['home_hero_image','home_hero_image_desktop','home_hero_image_mobile']);
 if(error)throw error;
 if((data||[]).some(row=>row.value===oldUrl))return;
 const path=storageImagePath(oldUrl);if(!path)return;
 const {error:removeError}=await sb.storage.from('images').remove([path]);
 if(removeError)throw removeError;
}
function homeSliderItems(rawValue=SET.home_slider_images){
 const raw=rawValue;let list=[];
 if(Array.isArray(raw))list=raw;
 else if(typeof raw==='string'){try{const parsed=JSON.parse(raw);if(Array.isArray(parsed))list=parsed}catch{}}
 return list.map(item=>typeof item==='string'?{url:item}:{url:item?.url||''}).filter(item=>/^https?:\/\//.test(item.url)).slice(0,9);
}
function homeSliderImages(){return homeSliderItems().map(item=>item.url)}
function homeSliderMarkup(items){
  return items.map((item,index)=>'<article class="home-slide home-slide-image"><img src="'+esc(item.url)+'" alt="ഹോം സ്ലൈഡർ ചിത്രം '+(index+1)+'" loading="lazy" fetchpriority="low" decoding="async"></article>').join('');
 }
function warmHomeSlideImages(){
 const track=document.getElementById('home-slide-track');if(!track)return;
 const images=[...track.querySelectorAll('.home-slide-image img')];
 const current=Math.max(0,homeSlideIndex||0);
 let warmed=0;
 for(let offset=0;offset<images.length&&warmed<3;offset++){
  const img=images[(current+offset)%images.length];
  if(!img||img.dataset.warmed==='1')continue;
  img.dataset.warmed='1';img.loading='eager';img.fetchPriority=warmed===0?'high':'auto';
  if(img.complete){warmed++;continue}
  img.decode?.().catch(()=>{});
  warmed++;
 }
 }
function homeView(){
 document.body.classList.add('pk-home-page');
 setTitle('punnukaran.cv');const copy=homePageCopy();const top=sortedCats(CATS.filter(c=>c.parent_id==null));if(homeSlideTimer)clearInterval(homeSlideTimer);if(homePopularRotationTimer)clearInterval(homePopularRotationTimer);homePopularRotationTimer=null;homeSlideIndex=0;
 const categoryColumns=window.innerWidth>=900?4:window.innerWidth>=601?3:2;
 const firstThreeRows=categoryColumns*3;
 const categoryTiles=top.map(tile);
 const categoryGrid=items=>items.length?`<div class="home-category-grid">${items.join('')}</div>`:'';
 const firstCategoryContent=top.length
  ?categoryGrid(categoryTiles.slice(0,firstThreeRows))
  :!window._loaded?`<div class="home-category-grid" aria-hidden="true">${Array.from({length:8},()=>'<div class="tile category-skeleton"></div>').join('')}</div>`:'<p class="empty">വിഭാഗങ്ങൾ ഉടൻ ലഭ്യമാകും.</p>';
 const remainingCategoryContent=categoryGrid(categoryTiles.slice(firstThreeRows));
 const addInfoCard='<section class="add-info-card" aria-label="'+esc(copy.joinLine1+' '+copy.joinLine2)+'"><div class="add-info-copy"><b>'+esc(copy.joinLine1)+'<br>'+esc(copy.joinLine2)+'</b></div><a data-l href="/submit" class="add-info-button">'+esc(copy.joinButton)+' <span class="add-info-arrow">→</span></a></section>';
  const homeIdentityCard='<section class="home-identity-join" aria-label="PUNNUKARAN 24×7"><div class="home-identity-brand"><img src="/punnukaran-logo.svg?v=2" alt="Punnukaran logo" width="42" height="42"><div><b>PUNNUKARAN</b><strong>24×7</strong></div><span>LAUNCHING SOON</span></div><div class="home-identity-invite"><b>'+esc(copy.joinLine1)+' '+esc(copy.joinLine2)+'</b><a data-l href="/submit" class="add-info-button">'+esc(copy.joinButton)+' <span class="add-info-arrow">→</span></a></div></section>';
 const celebrationCard=eventHomeCard();
 const websitePublished=websiteDirectoryPublished();applyWebsiteVisibilityMode();
 app.innerHTML=websitePublished
  ?`<div class="wrap home-content">${homeIdentityCard}${celebrationCard}${homeSlides(top)}<div class="home-search-first">${searchBox()}</div><section class="home-section home-categories-first"><div class="launch-note" role="status">${esc(copy.comingSoon)}</div><div class="home-section-head"><h2>${esc(copy.categoryHeading)}</h2></div>${firstCategoryContent}${remainingCategoryContent}</section></div>`
  :`<div class="wrap home-content"><section class="home-section home-categories-first"><div class="launch-note" role="status">താൽക്കാലികമായി വിവരങ്ങൾ പുതുക്കുന്ന പ്രവർത്തനം</div><div class="home-section-head"><h2>കാറ്റഗറികൾ / ഉപവിഭാഗങ്ങൾ</h2></div>${firstCategoryContent}${remainingCategoryContent}</section></div>`;
 /* No clone pass: slides are reordered directly. */
 if(websitePublished){
  warmHomeSlideImages();
  refreshHomeFeatureSlides();
  homePopularRotationTimer=setInterval(()=>refreshHomeFeatureSlides(),60000);
  const rotator=document.querySelector('.home-rotator');let startX=0;rotator?.addEventListener('touchstart',e=>{startX=e.changedTouches[0].clientX},{passive:true});rotator?.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>45)homeSlide(dx<0?1:-1)},{passive:true});updateHomeSlidePosition();if(document.querySelectorAll('#home-slide-track>.home-slide').length>1)homeSlideTimer=setInterval(()=>homeSlide(1),4000);if(isChristmasGreetingActive()){const expiry=Date.parse('2026-12-26T18:30:00Z');setTimeout(()=>document.querySelector('.silent-christmas-greeting')?.remove(),Math.max(0,expiry-Date.now()));}
 }
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)window.scrollTo({top:0,behavior:'smooth'});else window.scrollTo(0,0);
}
const categoryItemsCache=new Map();
async function getCategoryItems(id){
 const key=Number(id),cached=categoryItemsCache.get(key);
 if(cached&&Date.now()-cached.savedAt<60000)return {data:cached.rows,error:null};
 const result=await withTimeout(sb.from('items').select(PUBLIC_CARD_FIELDS).eq('category_id',key).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(40),12000,'വിവരങ്ങൾ ലഭിക്കാൻ വൈകുന്നു. വീണ്ടും ശ്രമിക്കുക.');
 if(result.error)throw result.error;
 const rows=(result.data||[]).filter(item=>!websiteItemHidden(item.id));
 categoryItemsCache.set(key,{rows,savedAt:Date.now()});
 return {data:rows,error:null};
}
function bloodBankDescendantIds(rootId=204){const ids=[Number(rootId)];let changed=true;while(changed){changed=false;for(const c of CATS){if(c.parent_id!=null&&ids.includes(Number(c.parent_id))&&!ids.includes(Number(c.id))){ids.push(Number(c.id));changed=true;}}}return ids;}
window.filterBloodBankResults=()=>{const group=document.getElementById('blood-filter-group')?.value||'',place=document.getElementById('blood-filter-place')?.value||'',active=!!(group||place);const rows=[...document.querySelectorAll('[data-blood-result]')];rows.forEach(row=>{const okGroup=!group||row.dataset.bloodGroup===group;const okPlace=!place||row.dataset.bloodPlace===place;row.hidden=!(active&&okGroup&&okPlace)});const count=rows.filter(row=>!row.hidden).length;const label=document.getElementById('blood-filter-count');if(label)label.textContent=active?count+' ദാതാക്കൾ':'ദാതാക്കളെ കാണാൻ ബ്ലഡ് ഗ്രൂപ്പോ സ്ഥലമോ തിരഞ്ഞെടുക്കുക';document.querySelectorAll('[data-blood-location]').forEach(button=>{const id=button.dataset.bloodLocation;const n=rows.filter(row=>(!group||row.dataset.bloodGroup===group)&&row.dataset.bloodPlace===id).length;button.hidden=n===0;const counter=button.querySelector('[data-location-count]');if(counter)counter.textContent=n+' പേർ';button.setAttribute('aria-pressed',String(place===id));});const list=document.getElementById('blood-bank-results');if(list)list.hidden=!active;};
window.selectBloodBankLocation=id=>{const field=document.getElementById('blood-filter-place');if(!field)return;field.value=field.value===String(id)?'':String(id);window.filterBloodBankResults();};
async function catView(id,request=routeRequest){
  const c=CM[id];if(!c)return view('<p class="empty">ഈ വിഭാഗം ലഭ്യമല്ല.</p>');
  if(c.kind=='contact')return contactView(c);
  nav(c.parent_id?'':'home');setTitle(c.name);
  const kids=sortedCats(CATS.filter(x=>Number(x.parent_id)===Number(id)));
  if(!websiteDirectoryPublished()){
    const categoryOnlyBody=kids.length?`<div class="tiles" style="margin:12px 0">${kids.map(tile).join('')}</div>`:'<p class="empty">ഈ വിഭാഗത്തിൽ ഉപവിഭാഗങ്ങളില്ല. ഈ വിഭാഗത്തിലെ വിവരങ്ങൾ പുതുക്കാൻ താഴെയുള്ള ഓപ്ഷൻ ഉപയോഗിക്കുക.</p>';
    const updateLink=`<section class="add-info-card"><div class="add-info-copy"><b>ഈ വിഭാഗത്തിലെ വിവരങ്ങൾ ചേർക്കുക / പുതുക്കുക</b></div><a data-l href="/submit?category=${id}" class="add-info-button">വിവരം നൽകുക <span class="add-info-arrow">→</span></a></section>`;
    return view(`${crumbs(id)}<div class="pagehead">${categoryIcon(c)}<h1>${esc(c.name)}</h1></div>${categoryOnlyBody}${updateLink}`);
  }
  view('<div class="empty" role="status">വിഭാഗം തുറക്കുന്നു…</div>');
  let its=[];
  if(Number(id)===204){
    const ids=bloodBankDescendantIds(204);
    const {data,error}=await withTimeout(sb.from('items').select(PUBLIC_CARD_FIELDS).in('category_id',ids).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(500),12000,'ബ്ലഡ് ബാങ്ക് വിവരങ്ങൾ ലഭിക്കാൻ വൈകുന്നു. വീണ്ടും ശ്രമിക്കുക.');
    if(error)throw error;
    its=(data||[]).filter(item=>!websiteItemHidden(item.id));
  }else{
    const result=await getCategoryItems(id);
    if(request!==routeRequest)return;
    if(result.error)throw result.error;its=result.data||[];
  }
  if(request!==routeRequest)return;
  let body='';
  if(Number(id)===204){
    const groups=['A+','A−','B+','B−','O+','O−','AB+','AB−'];
    const locations=kids.flatMap(function collect(c){return [c,...sortedCats(CATS.filter(x=>Number(x.parent_id)===Number(c.id))).flatMap(collect)]});
    const locationOptions=[...new Map(locations.map(c=>[String(c.id),c])).values()].filter(c=>its.some(item=>Number(item.category_id)===Number(c.id)));
    body+='<section class="blood-filter-panel" style="display:grid;grid-template-columns:1fr;gap:10px;margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:13px;background:#fff"><label style="font-weight:700;font-size:13px">ബ്ലഡ് ഗ്രൂപ്പ്<select id="blood-filter-group" onchange="filterBloodBankResults()" style="display:block;width:100%;min-height:42px;margin-top:5px;border:1px solid var(--line);border-radius:9px;padding:7px;background:#fff"><option value="">ബ്ലഡ് ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക</option>'+groups.map(g=>'<option value="'+g+'">'+g+'</option>').join('')+'</select></label><input type="hidden" id="blood-filter-place" value=""><div><b style="font-size:13px">രജിസ്റ്റർ ചെയ്ത സ്ഥലങ്ങൾ</b><div class="blood-location-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:7px">'+locationOptions.map(c=>'<button type="button" data-blood-location="'+c.id+'" onclick="selectBloodBankLocation('+c.id+')" aria-pressed="false" style="min-height:42px;padding:7px 9px;border:1px solid var(--line);border-radius:9px;background:#fbfaf6;color:var(--ink);text-align:left;display:flex;justify-content:space-between;align-items:center;gap:5px"><span>'+esc(c.name)+'</span><small data-location-count style="white-space:nowrap;color:var(--mut)">'+its.filter(item=>Number(item.category_id)===Number(c.id)).length+' പേർ</small></button>').join('')+'</div></div><small id="blood-filter-count" style="color:var(--mut)">ദാതാക്കളെ കാണാൻ ബ്ലഡ് ഗ്രൂപ്പോ സ്ഥലമോ തിരഞ്ഞെടുക്കുക</small></section>';
    body+='<div class="list" id="blood-bank-results" hidden>'+its.map(item=>{const loc=CM[item.category_id]?.id??item.category_id;const group=String(item.subtitle||'').trim();return '<div data-blood-result data-blood-group="'+esc(group)+'" data-blood-place="'+esc(loc)+'" hidden>'+card(item)+'</div>'}).join('')+'</div>';
  }else if(kids.length)body+=`<div class="tiles" style="margin:12px 0">${kids.map(tile).join('')}</div>`;
  if(c.kind=='calendar'){
    const now=new Date().getMonth()+1;
    for(let m=1;m<=12;m++){const l=its.filter(x=>x.month==m);if(l.length)body+=`<span class="month ${m==now?'now':''}">${MONTHS[m-1]}</span><div class="list">${l.map(card).join('')}</div>`}
    const o=its.filter(x=>!x.month);if(o.length)body+=`<span class="month">മാസം ചേർത്തിട്ടില്ല</span><div class="list">${o.map(card).join('')}</div>`;
  }else if(Number(id)!==204&&its.length)body+=`<div class="list" style="margin-top:12px">${its.map(card).join('')}</div>`;
  if(!kids.length&&!its.length)body+=`<p class="empty">ഇവിടെ ഇതുവരെ വിവരങ്ങൾ ചേർത്തിട്ടില്ല. നിങ്ങൾക്കറിയാമെങ്കിൽ <a data-l href="/submit?category=${id}"><u>ഈ വിഭാഗത്തിൽ വിവരം ചേർക്കുക</u></a>.</p>`;
  const lu=its.map(x=>x.updated_at).sort().pop();
  view(`${crumbs(id)}<div class="pagehead">${categoryIcon(c)}<h1>${esc(c.name)}</h1></div>${categoryImage(c)?`<img class="cover" loading="lazy" decoding="async" src="${esc(img(categoryImage(c)))}" alt="">`:''}${body}${lu?`<p class="upd">അവസാനം പുതുക്കിയത്: ${fdate(lu)}</p>`:''}`);
}
async function itemView(id,request=routeRequest){
  if(!websiteDirectoryPublished()||websiteItemHidden(id))return view('<div class="empty"><b>വിവരങ്ങൾ വെബ്സൈറ്റിൽ താൽക്കാലികമായി മറച്ചിരിക്കുന്നു.</b><p>വിഭാഗങ്ങൾ വഴി വിവരങ്ങൾ പുതുക്കാം.</p><a data-l class="btn" href="/">വിഭാഗങ്ങളിലേക്ക് മടങ്ങുക</a></div>');
  view('<div class="empty" role="status">വിവരം തുറക്കുന്നു…</div>');
  const r=await withTimeout(sb.from('items').select(PUBLIC_ITEM_FIELDS).eq('id',id).eq('status','published').eq('hidden',false).maybeSingle(),12000,'വിവരം ലഭിക്കാൻ വൈകുന്നു. വീണ്ടും ശ്രമിക്കുക.');
  if(request!==routeRequest)return;
  if(r.error)throw r.error;
  const i=r.data;
  if(!i)return view('<p class="empty">ഈ വിവരം ലഭ്യമല്ല.</p>');
  trackItemView(i.id);
  setTitle(i.title);
  const rows=(i.fields||'').split('\\n').map(l=>l.trim()).filter(Boolean).map(l=>{const k=l.search(/[:|]/);return k<0?['',l]:[l.slice(0,k).trim(),l.slice(k+1).trim()]});
  const b=[];
  if(i.phone)b.push(`<a class="btn" href="tel:${digits(i.phone)}">📞 വിളിക്കുക</a>`);
  if(i.whatsapp||i.phone)b.push(`<a class="btn wa" href="https://wa.me/${wa(i.whatsapp||i.phone)}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
  if(i.map_url)b.push(`<a class="btn alt" href="${esc(i.map_url)}" target="_blank" rel="noopener">🗺️ മാപ്പ്</a>`);
  b.push(`<button type="button" class="btn alt" onclick="shareItemDetails(${i.id})">↗ വിവരങ്ങൾ ഷെയർ ചെയ്യുക</button>`);
  const showRating=false;
  view(`${crumbs(i.category_id,i.title)}<h1 style="color:var(--primary);font-size:1.5rem;line-height:1.35">${esc(i.title)}</h1>
  ${i.subtitle?`<p style="color:var(--mut)">${esc(i.subtitle)}</p>`:''}${i.unconfirmed?'<p><em class="unc">⚠️ സ്ഥിരീകരിച്ചിട്ടില്ലാത്ത വിവരം</em></p>':''}
  ${i.image_url?`<img class="cover" style="max-height:340px" src="${esc(img(i.image_url))}" alt="${esc(i.title)}">`:''}
  ${eventImages(i).length?`<section class="event-gallery"><h3>ആഘോഷ ചിത്രങ്ങൾ</h3><div class="event-gallery-grid">${eventImages(i).map((u,k)=>`<figure class="event-gallery-item"><img loading="lazy" decoding="async" src="${esc(u)}" alt="${esc(i.title)} - ചിത്രം ${k+1}">${i.theme_palette?.photoCaptions?.[k]?`<figcaption>${esc(i.theme_palette.photoCaptions[k])}</figcaption>`:''} </figure>`).join('')}</div></section>`:''}
   ${itemDirectoryDetailsMarkup(i)}
  <div class="btns">${b.join('')}</div>${showRating?'<section class="item-rating" id="item-rating"><p class="rating-muted">റേറ്റിംഗ് വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…</p></section>':''}${i.body&&!itemDirectoryDetails(i).some(([k])=>k==='കൂടുതൽ വിവരം')?`<div class="body">${esc(i.body)}</div>`:''}
  <p class="upd">അവസാനം പുതുക്കിയത്: ${fdate(i.updated_at)}</p>
  <section class="report-card" style="margin:14px 0;padding:14px;border:1px solid var(--line);border-radius:14px">
   <h3 style="margin:0 0 6px">ഈ വിവരം മെച്ചപ്പെടുത്താൻ സഹായിക്കൂ</h3>
   <p class="report-help">വിവരം തിരുത്താനോ നീക്കം ചെയ്യാനോ ആരും അഭ്യർത്ഥിക്കാം. അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ചാൽ മാത്രമേ മാറ്റം വരൂ.</p>
   <button type="button" class="btn alt" onclick="toggleEditRequest()">✎ വിവരങ്ങൾ തിരുത്താൻ നിർദ്ദേശിക്കുക</button>
   <div id="edit-request-wrap" hidden><form class="f" style="margin-top:10px" onsubmit="sendEditRequest(event,${i.id})">
    <p class="report-help">തിരുത്തേണ്ട ഫീൽഡുകളുടെ ചെക്ക്ബോക്സ് മാത്രം തിരഞ്ഞെടുക്കുക. തിരഞ്ഞെടുക്കാത്തവ പഴയപടി തുടരും.</p>
    ${[['title','പേര് / തലക്കെട്ട്',i.title,'text'],['subtitle','ചെറു വിവരണം',i.subtitle,'text'],['place','സ്ഥലം',i.place,'text'],['phone','ഫോൺ നമ്പർ',i.phone,'tel'],['whatsapp','WhatsApp നമ്പർ',i.whatsapp,'tel'],['map_url','മാപ്പ് ലിങ്ക്',i.map_url,'url'],['image_url','ചിത്രത്തിന്റെ ലിങ്ക്',i.image_url,'url'],['month','മാസം',i.month,'number'],['body','കൂടുതൽ വിവരങ്ങൾ',i.body,'textarea'],['fields','മറ്റ് വിശദാംശങ്ങൾ',i.fields,'textarea']].map(([key,label,value,type])=>'<label class="contribution-field"><span><input type="checkbox" name="field_select" value="'+key+'"> '+label+' തിരുത്തണം</span>'+(type==='textarea'?'<textarea name="'+key+'" rows="3" maxlength="1500">'+esc(value||'')+'</textarea>':'<input name="'+key+'" type="'+type+'" maxlength="1200" value="'+esc(value??'')+'">')+'</label>').join('')}
    <label>നിങ്ങളുടെ പേര്<input name="sender" maxlength="80" required></label>
    <label>നിങ്ങളുടെ ഫോൺ നമ്പർ<input name="sender_phone" type="tel" maxlength="20" required></label>
    <input type="hidden" name="item_snapshot" value="${esc(JSON.stringify({id:i.id,title:i.title,subtitle:i.subtitle,place:i.place,phone:i.phone,whatsapp:i.whatsapp,map_url:i.map_url,image_url:i.image_url,month:i.month,body:i.body,fields:i.fields,category_id:i.category_id}))}">
    <input class="hp" name="website" tabindex="-1" autocomplete="off">
    <div class="btns"><button class="btn" type="submit">തിരുത്തൽ അഭ്യർത്ഥന അയയ്ക്കുക</button><button type="button" class="btn alt" onclick="toggleEditRequest(false)">റദ്ദാക്കുക</button></div>
   </form></div>
   <div id="delete-request-wrap" hidden><form class="f" style="margin-top:10px" onsubmit="sendDeleteRequest(event,${i.id})">
    <p class="report-help">അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ചാൽ മാത്രമേ ഈ രേഖ നീക്കം ചെയ്യൂ.</p>
    <label>നിങ്ങളുടെ പേര്<input name="sender" maxlength="80" required></label>
    <label>നിങ്ങളുടെ ഫോൺ നമ്പർ<input name="sender_phone" type="tel" maxlength="20" required></label>
    <input type="hidden" name="item_snapshot" value="${esc(JSON.stringify({id:i.id,title:i.title,subtitle:i.subtitle,place:i.place,phone:i.phone,whatsapp:i.whatsapp,map_url:i.map_url,month:i.month,body:i.body,fields:i.fields,category_id:i.category_id}))}">
    <label>നീക്കം ചെയ്യാനുള്ള കാരണം<textarea name="reason" rows="3" maxlength="700" required></textarea></label>
    <input class="hp" name="website" tabindex="-1" autocomplete="off">
    <div class="btns"><button class="btn del" type="submit">നീക്കം ചെയ്യൽ അപേക്ഷ അയയ്ക്കുക</button><button type="button" class="btn alt" onclick="toggleDeleteRequest(false)">റദ്ദാക്കുക</button></div>
   </form></div>
   <button type="button" class="btn del" style="margin-top:8px" onclick="toggleDeleteRequest()">✕ ഈ വിവരം നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക</button>
  </section>
  <section class="report-card"><button type="button" class="btn alt report-open" onclick="toggleReportForm()">⚑ തെറ്റായ വിവരം അറിയിക്കുക</button><div id="report-form-wrap" hidden><p class="report-help">ഈ വിവരത്തിൽ എന്തെങ്കിലും തെറ്റുണ്ടെങ്കിൽ ഞങ്ങളെ അറിയിക്കൂ. പരിശോധിച്ച് തിരുത്താം.</p><form class="f report-form" onsubmit="sendItemReport(event,${i.id})"><label>എന്താണ് തെറ്റ്?<select name="reason" required><option value="">ഒരു വിഷയം തിരഞ്ഞെടുക്കുക</option><option>ഫോൺ നമ്പർ തെറ്റാണ്</option><option>വിലാസം / സ്ഥലം തെറ്റാണ്</option><option>സ്ഥാപനം പ്രവർത്തിക്കുന്നില്ല</option><option>വിവരങ്ങൾ പഴയതാണ്</option><option>മറ്റൊരു തെറ്റ്</option></select></label><label>കൂടുതൽ വിശദീകരണം (ഓപ്ഷണൽ)<textarea name="details" rows="3" maxlength="1000" placeholder="ശരിയായ വിവരം അറിയാമെങ്കിൽ ഇവിടെ എഴുതാം"></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off"><div class="btns"><button class="btn" type="submit">അറിയിക്കുക</button><button class="btn alt" type="button" onclick="toggleReportForm(false)">റദ്ദാക്കുക</button></div></form></div></section>`);
  if(showRating)await loadItemRating(i.id);
}

function isInstitutionCategory(categoryId){
  if(topCategoryId(+categoryId)===204)return false;
  const names=chain(categoryId).map(c=>c.name).join(' ');
  return /സ്ഥാപന|ഓഫീസ്|സംഘടന|ക്ലബ്ബ്|ക്ലബ്|സ്കൂൾ|കോളേജ്|ആശുപത്രി|മസ്ജിദ്|പള്ളി|ക്ഷേത്ര|ബാങ്ക്|പഞ്ചായത്ത്|സർക്കാർ|വകുപ്പ്/i.test(names);
}
function itemDirectoryDetails(i){
  const rows=String(i.fields||'').split('\\n').map(x=>x.trim()).filter(Boolean).map(line=>{const k=line.search(/[:|]/);return k<0?['',line]:[line.slice(0,k).trim(),line.slice(k+1).trim()]});
  const get=(pattern)=>rows.find(([k,v])=>pattern.test(k)&&v)?.[1]||'';
  const institutionType=get(/സ്ഥാപനത്തിന്റെ തരം/i);
  const operationMode=get(/സ്ഥാപനത്തിന്റെ \/ ജോലിയുടെ പ്രവർത്തന രീതി/i);
  const institution=isInstitutionCategory(i.category_id)||!!institutionType;
  const profession=get(/തൊഴിൽ|സേവനം|പ്രൊഫഷൻ/i)||CM[i.category_id]?.name||label(i.category_id);
  const details=institution
    ?[['സ്ഥാപനത്തിന്റെ പേര്',i.title],['സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി',operationMode],['ഫോൺ നമ്പർ',i.phone],['സ്ഥലം',i.place],['കൂടുതൽ വിവരം',i.body]]
    :[['പേര്',i.title],['തൊഴിൽ',profession],['ഫോൺ നമ്പർ',i.phone],['സ്ഥലം',i.place]];
  if(operationMode&&!details.some(([k])=>k==='സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി'))details.push(['സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി',operationMode]);
  if(topCategoryId(i.category_id)===204&&i.subtitle)details.push(['ബ്ലഡ് ഗ്രൂപ്പ്',i.subtitle]);
  if(i.month)details.push(['മാസം',MONTHS[i.month-1]]);
  rows.filter(([k,v])=>v&&!/^(സ്ഥാപനത്തിന്റെ തരം|സ്ഥാപനത്തിന്റെ \/ ജോലിയുടെ പ്രവർത്തന രീതി(?: \(ഓപ്ഷണൽ\))?|തൊഴിൽ|തൊഴിൽ \/ സേവനം|സേവനം)$/i.test(k)).forEach(([k,v])=>details.push([k||'കൂടുതൽ വിവരം',v]));
  return details.filter(([,v])=>String(v||'').trim());
}
function itemDirectoryDetailsMarkup(i){
 if(Number(i.category_id)!==203)return '<table class="detail-list">'+itemDirectoryDetails(i).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(v)+'</td></tr>').join('')+'</table>';
 const lines=String(i.fields||'').split('\\n').map(x=>x.trim()).filter(Boolean);
 const directions=[{title:'ഗുരുവായൂരിൽ നിന്ന് തൃശ്ശൂരിലേക്ക്',tone:'#123b68',rows:[]},{title:'തൃശ്ശൂരിൽ നിന്ന് ഗുരുവായൂരിലേക്ക്',tone:'#7a263a',rows:[]}];
 let active=-1;
 for(const line of lines){
  if(/ഗുരുവായൂരിൽ നിന്ന് തൃശ്ശൂരിലേക്ക്/.test(line)){active=0;continue;}
  if(/തൃശ്ശൂരിൽ നിന്ന് ഗുരുവായൂരിലേക്ക്/.test(line)){active=1;continue;}
  if(active>=0)directions[active].rows.push(line);
 }
 const sections=directions.map((d,index)=>'<section class="train-time-direction" style="margin:12px 0;border:1px solid '+d.tone+'55;border-radius:12px;overflow:hidden"><h2 style="margin:0;padding:11px 12px;background:'+d.tone+';color:#fff;font-size:1rem;font-weight:800;line-height:1.4;border-bottom:2px solid #d6b45a">'+esc(d.title)+'</h2><div style="padding:5px 12px;background:var(--card,#fff)">'+(d.rows.length?d.rows.map(line=>{const parts=line.split('|').map(x=>x.trim());return '<div style="display:flex;gap:12px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--line,#ddd);font-size:.94rem;line-height:1.45"><strong style="min-width:132px;color:var(--primary);font-variant-numeric:tabular-nums">'+esc(parts[0]||'')+'</strong><span style="color:var(--text);font-weight:600">'+esc(parts.slice(1).join(' | '))+'</span></div>'}).join(''):'<p class="empty">സമയവിവരങ്ങൾ ലഭ്യമല്ല.</p>')+'</div></section>').join('');
 return '<div class="train-time-table">'+sections+'</div>';
}

window.shareItemDetails=async itemId=>{
  try{
    const {data:i,error}=await sb.from('items').select(PUBLIC_ITEM_FIELDS).eq('id',itemId).eq('status','published').eq('hidden',false).maybeSingle();
    if(error)throw error;
    if(!i)throw new Error('ഈ വിവരം ലഭ്യമല്ല.');
    const url=location.origin+itemUrl(i);
    const text= itemDirectoryDetails(i).map(([k,v])=>k+': '+v).join('\\n')+'\\n\\nPunnukaran • '+url;
    if(navigator.share){
      await navigator.share({title:i.title,text,url});
    }else if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      toast('വിവരങ്ങൾ കോപ്പി ചെയ്തു. ഇനി ഷെയർ ചെയ്യാം.');
    }else{
      window.prompt('വിവരങ്ങൾ കോപ്പി ചെയ്ത് ഷെയർ ചെയ്യാം:',text);
    }
  }catch(err){if(err?.name!=='AbortError'){console.error(err);alert(err.message||'ഷെയർ ചെയ്യാൻ കഴിഞ്ഞില്ല.')}}
};

async function loadItemRating(itemId){
  const box=document.getElementById('item-rating');if(!box)return;
  try{
    const [summaryResult,sessionResult]=await Promise.all([
      sb.rpc('get_worker_rating_summary',{p_item_id:itemId}),
      sb.auth.getSession()
    ]);
    if(summaryResult.error)throw summaryResult.error;
    const summary=Array.isArray(summaryResult.data)?summaryResult.data[0]:summaryResult.data;
    const avg=summary?.avg_rating==null?'—':Number(summary.avg_rating).toFixed(1);
    const count=Number(summary?.rating_count||0);
    const session=sessionResult.data?.session;
    const mine=summary?.my_rating==null?0:Number(summary.my_rating);
    const stars='<span class="rating-stars" aria-label="അഞ്ചിൽ '+avg+'">'+(count?'★'.repeat(Math.max(0,Math.round(Number(avg))))+'☆'.repeat(5-Math.max(0,Math.round(Number(avg)))):'☆☆☆☆☆')+'</span>';
    let action='';
    if(session){
      action='<p class="rating-help">'+(mine?'നിങ്ങളുടെ റേറ്റിംഗ്: '+mine+'/5 · മാറ്റണമെങ്കിൽ മറ്റൊരു സ്റ്റാർ തിരഞ്ഞെടുക്കാം':'നിങ്ങളുടെ അനുഭവം അനുസരിച്ച് റേറ്റിംഗ് നൽകൂ')+'</p><div class="rating-pick" role="group" aria-label="റേറ്റിംഗ് തിരഞ്ഞെടുക്കുക">'+[1,2,3,4,5].map(n=>'<button type="button" class="rating-star '+(mine>=n?'selected':'')+'" aria-label="'+n+' സ്റ്റാർ" onclick="saveItemRating('+itemId+','+n+')">★</button>').join('')+'</div><button type="button" class="btn alt sm rating-signout" onclick="signOutRatingUser('+itemId+')">ലോഗ് ഔട്ട്</button>';
    }else{
      action='<p class="rating-help">റേറ്റിംഗ് നൽകാൻ രജിസ്റ്റർ ചെയ്ത് ലോഗിൻ ചെയ്യണം.</p><button type="button" class="btn alt" onclick="toggleRatingAuth()">ലോഗിൻ / രജിസ്റ്റർ ചെയ്യുക</button><div id="rating-auth-panel" hidden></div>';
    }
    box.innerHTML='<div class="rating-top"><div><b>നാട്ടുകാരുടെ റേറ്റിംഗ്</b><p class="rating-muted">ഈ വിവരത്തെക്കുറിച്ചുള്ള അഭിപ്രായം</p></div><div class="rating-score"><strong>'+avg+'</strong>'+stars+'<small>'+count+' റേറ്റിംഗ്</small></div></div>'+action;
    if(!session)window.setRatingAuthMode('login',itemId,false);
  }catch(err){
    console.error('Directory rating unavailable',err);
    box.innerHTML='<p class="rating-muted">റേറ്റിംഗ് ഇപ്പോൾ ലഭ്യമല്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.</p>';
  }
}
window.toggleRatingAuth=()=>{
  const panel=document.getElementById('rating-auth-panel');if(!panel)return;
  panel.hidden=!panel.hidden;
  if(!panel.hidden)panel.scrollIntoView({behavior:'smooth',block:'nearest'});
};
window.setRatingAuthMode=(mode,itemId,show=true)=>{
  const panel=document.getElementById('rating-auth-panel');if(!panel)return;
  panel.innerHTML='<div class="rating-auth-tabs"><button type="button" class="btn sm '+(mode==='login'?'':'alt')+'" onclick="setRatingAuthMode(\'login\','+itemId+')">ലോഗിൻ</button><button type="button" class="btn sm '+(mode==='signup'?'':'alt')+'" onclick="setRatingAuthMode(\'signup\','+itemId+')">പുതിയ രജിസ്ട്രേഷൻ</button></div><form class="f rating-auth-form" onsubmit="submitRatingAuth(event,'+itemId+',\''+mode+'\')"><label>ഇമെയിൽ<input name="email" type="email" required autocomplete="email" placeholder="name@example.com"></label><label>പാസ്‌വേഡ്<input name="password" type="password" minlength="8" required autocomplete="'+(mode==='login'?'current-password':'new-password')+'" placeholder="കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ"></label><button class="btn" type="submit">'+(mode==='login'?'ലോഗിൻ ചെയ്യുക':'അക്കൗണ്ട് സൃഷ്ടിക്കുക')+'</button></form><p class="rating-muted">'+(mode==='login'?'അക്കൗണ്ട് ഇല്ലെങ്കിൽ പുതിയ രജിസ്ട്രേഷൻ തിരഞ്ഞെടുക്കുക.':'രജിസ്ട്രേഷനുശേഷം ഇമെയിൽ സ്ഥിരീകരണം ആവശ്യമായി വരാം.')+'</p>';
  if(show)panel.hidden=false;
};
window.submitRatingAuth=async(e,itemId,mode)=>{
  e.preventDefault();const f=new FormData(e.target),email=String(f.get('email')||'').trim(),password=String(f.get('password')||'');
  const button=e.submitter||e.target.querySelector('button[type="submit"]');if(button){button.disabled=true;button.textContent='കാത്തിരിക്കൂ…'}
  try{
    let result;
    if(mode==='signup')result=await sb.auth.signUp({email,password});
    else result=await sb.auth.signInWithPassword({email,password});
    if(result.error)throw result.error;
    if(mode==='signup'&&!result.data.session){
      const panel=document.getElementById('rating-auth-panel');
      if(panel)panel.innerHTML='<p class="rating-help">രജിസ്ട്രേഷൻ സ്വീകരിച്ചു. ഇമെയിലിൽ ലഭിച്ച സ്ഥിരീകരണ ലിങ്ക് തുറന്ന ശേഷം ഇവിടെ തിരിച്ചെത്തി ലോഗിൻ ചെയ്യുക.</p><button type="button" class="btn alt" onclick="setRatingAuthMode(\'login\','+itemId+')">ലോഗിൻ ചെയ്യുക</button>';
      return;
    }
    toast(mode==='signup'?'രജിസ്ട്രേഷൻ വിജയിച്ചു!':'ലോഗിൻ ചെയ്തു!');
    await loadItemRating(itemId);
  }catch(err){
    if(button){button.disabled=false;button.textContent=mode==='login'?'ലോഗിൻ ചെയ്യുക':'അക്കൗണ്ട് സൃഷ്ടിക്കുക'}
    alert('തുടരാനായില്ല: '+(err.message||err));
  }
};
window.saveItemRating=async(itemId,rating)=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session){toast('ആദ്യം ലോഗിൻ ചെയ്യുക.');await loadItemRating(itemId);return}
  try{
    const {error}=await sb.rpc('submit_worker_rating',{p_item_id:itemId,p_rating:rating});
    if(error)throw error;
    toast('നിങ്ങളുടെ റേറ്റിംഗ് രേഖപ്പെടുത്തി.');
    await loadItemRating(itemId);
  }catch(err){alert('റേറ്റിംഗ് നൽകാനായില്ല: '+(err.message||err))}
};
window.signOutRatingUser=async(itemId)=>{
  const {error}=await sb.auth.signOut();if(error){alert('ലോഗ് ഔട്ട് ചെയ്യാനായില്ല: '+error.message);return}
  toast('ലോഗ് ഔട്ട് ചെയ്തു.');await loadItemRating(itemId);
};
async function searchView(q,request=routeRequest){
  if(!websiteDirectoryPublished())return homeView();
  setTitle('തിരയുക');
  const term=String(q||'').trim().replace(/[%_(),]/g,' ').replace(/\s+/g,' ').slice(0,60);
  let res='';
  if(term){
    const cs=CATS.filter(c=>categorySearchMatch(c,term)).sort(suggestionSort);
    trackSearchCategories(cs.map(c=>c.id));
    const safe=term.replace(/[^\p{L}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim();
    const fields=['title','subtitle','place','body','fields','phone','whatsapp'];
    const filters=fields.map(k=>k+'.ilike.%'+safe+'%').join(',');
    const matchedIds=cs.map(c=>c.id);
    view('<h2 style="margin-top:6px">തിരയുക</h2>'+searchBox(q)+'<div class="empty" role="status">തിരയുന്നു…</div>');
    const [direct,byCategory]=await withTimeout(Promise.all([
      sb.from('items').select(PUBLIC_CARD_FIELDS).eq('status','published').eq('hidden',false).or(filters).order('updated_at',{ascending:false}).limit(40),
      matchedIds.length?sb.from('items').select(PUBLIC_CARD_FIELDS).in('category_id',matchedIds).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(40):Promise.resolve({data:[],error:null})
    ]),12000,'തിരച്ചിൽ പൂർത്തിയാക്കാൻ വൈകുന്നു. വീണ്ടും ശ്രമിക്കുക.');
    if(request!==routeRequest)return;
    if(direct.error)throw direct.error;if(byCategory.error)throw byCategory.error;
    const baseItems=[...new Map([...(direct.data||[]),...(byCategory.data||[])].filter(item=>!websiteItemHidden(item.id)).map(x=>[x.id,x])).values()].slice(0,40);
    trackSearchCategories([...cs.map(c=>c.id),...baseItems.map(i=>i.category_id)]);
    const categoryHtml=cs.length?'<h3>വിഭാഗങ്ങൾ</h3><div class="list">'+cs.slice(0,20).map(c=>'<a data-l href="'+categoryUrl(c.id)+'" class="card"><span class="ph">'+esc(c.icon||'📍')+'</span><div class="ci"><b>'+esc(c.name)+'</b><span>'+esc(label(c.id))+'</span></div></a>').join('')+'</div>':'';
    const itemHtml='<h3>വിവരങ്ങൾ</h3><div class="list" id="search-item-results">'+(baseItems.length?baseItems.map(card).join(''):'<p class="empty">കൂടുതൽ ഫലങ്ങൾ പരിശോധിക്കുന്നു…</p>')+'</div>';
    view('<h2 style="margin-top:6px">തിരയുക</h2>'+searchBox(q)+categoryHtml+itemHtml);
    // Transliteration matching runs after the fast server results are visible.
    allPublishedSearchItems().then(allRows=>{
      if(request!==routeRequest)return;
      const box=document.getElementById('search-item-results');if(!box||!box.isConnected)return;
      const romanMatches=allRows.filter(i=>itemSearchMatches(i,term));
      trackSearchCategories([...cs.map(c=>c.id),...baseItems.map(i=>i.category_id),...romanMatches.map(i=>i.category_id)]);
      const merged=[...new Map([...baseItems,...romanMatches].map(x=>[x.id,x])).values()].slice(0,40);
      box.innerHTML=merged.length?merged.map(card).join(''):'<p class="empty">ഒന്നും കണ്ടെത്താനായില്ല. മറ്റൊരു വാക്ക് ശ്രമിക്കുക.</p>';
    }).catch(err=>console.warn('Extended transliteration search unavailable:',err));
    return;
  }
  view('<h2 style="margin-top:6px">തിരയുക</h2>'+searchBox(q)+res);
}
function catOptions(sel=''){return sortedCats().map(c=>[label(c.id),c.id]).map(([l,id])=>`<option value="${id}" ${id==sel?'selected':''}>${esc(l)}</option>`).join('')}
function rootCategories(){return sortedCats(CATS.filter(c=>c.parent_id==null&&c.kind!=='contact'))}
function childCategories(parentId){return sortedCats(CATS.filter(c=>c.parent_id===Number(parentId)))}
function rootOptions(selected=0){return rootCategories().map(c=>`<option value="${c.id}" ${c.id==selected?'selected':''}>${esc(c.name)}</option>`).join('')}
function childOptions(parentId,selected=0){return '<option value="">ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക (ഓപ്ഷണൽ)</option>'+childCategories(parentId).map(c=>`<option value="${c.id}" ${c.id==selected?'selected':''}>${esc(c.name)}</option>`).join('')}

function topCategoryId(id){let c=CM[id],n=0;while(c&&c.parent_id!=null&&n++<20)c=CM[c.parent_id];return c?.id||id}
function contributionFields(id){
  const numericId=Number(id),top=topCategoryId(numericId);
  // Bus and train schedules retain their dedicated route fields.
  if(top===8){
    const route=[['from_place','എവിടുന്നു','text','ആരംഭിക്കുന്ന സ്ഥലം'],['to_place','എവിടേക്ക്','text','പോകുന്ന സ്ഥലം'],['stop_times','ഓരോ സ്ഥലത്തെയും സമയം','textarea','സ്ഥലം - എത്തുന്ന സമയം എന്ന രീതിയിൽ ഓരോ സ്റ്റോപ്പും ചേർക്കുക'],['start_place_time','സ്റ്റാർട്ട് ചെയ്യുന്ന സ്ഥലം / സമയം','text','ഉദാ: ഗുരുവായൂർ / രാവിലെ 6:30']];
    if(numericId===203)route.push(['thrissur_arrival_time','തൃശൂരിൽ എത്തുന്ന സമയം','time','']);
    return route;
  }
  // Match the Native Android submission form: Blood Bank-specific fields only.
  if(numericId===204||top===204)return [
    ['blood_group','ബ്ലഡ് ഗ്രൂപ്പ്','select:A+|A−|B+|B−|O+|O−|AB+|AB−',''],
    ['donated_last_6_months','കഴിഞ്ഞ 6 മാസത്തിനുള്ളിൽ രക്തദാനം ചെയ്തിട്ടുണ്ടോ?','select:അതെ|ഇല്ല',''],
    ['current_country','നിലവിൽ താമസിക്കുന്ന രാജ്യം','text','രാജ്യത്തിന്റെ പേര് നൽകുക'],
    ['club_or_organization','ക്ലബ് / സംഘടന (ഓപ്ഷണൽ)','text','ഉണ്ടെങ്കിൽ പേര് നൽകുക']
  ];
  return [['operation_mode','സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി (ഓപ്ഷണൽ)','text','ഉദാ: കടയിലെ സേവനങ്ങൾ, ജോലി / സേവനത്തിന്റെ രീതി']];
}
function renderContributionFields(id){
  if(!id)return '<p style="color:var(--mut);margin:8px 0">ആദ്യം ഒരു വിഭാഗം തിരഞ്ഞെടുക്കുക.</p>';
  return contributionFields(id).map(([k,l,t,p])=>{
    if(String(t).startsWith('select:')){const opts=String(t).slice(7).split('|');return '<label>'+l+'<select name="extra_'+k+'" required><option value="">തിരഞ്ഞെടുക്കുക</option>'+opts.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('')+'</select></label>';}
    if(t==='textarea')return '<label>'+l+'<textarea name="extra_'+k+'" rows="4" maxlength="3000" placeholder="'+p+'" required></textarea></label>';
    const required=['current_country','from_place','to_place','stop_times','start_place_time'].includes(k);
    return '<label>'+l+'<input name="extra_'+k+'" type="'+t+'" placeholder="'+p+'" maxlength="3000" '+(required?'required':'')+'></label>';
  }).join('');
}
window.refreshSubmitCategory=()=>{
  const form=document.querySelector('form.f');if(!form)return;
  const main=Number(form.elements.main_category_id.value||0);
  const child=form.elements.subcategory_id;
  const previousValue=String(child.value||'');
  const selected=Number(previousValue||0);
  const bloodMain=main===204;
  const subcategoryLabel=document.getElementById('submit-subcategory-label');
  if(subcategoryLabel)subcategoryLabel.textContent=bloodMain?'സ്ഥലം / പ്രദേശം തിരഞ്ഞെടുക്കുക':'ഉപവിഭാഗം (ഓപ്ഷണൽ)';
  child.innerHTML=bloodMain?childOptions(main,selected).replace(/<option value="[^"]*">[^<]*മറ്റു സ്ഥലങ്ങൾ[^<]*<\/option>/g,''):childOptions(main,selected);
  if(bloodMain){
    child.insertAdjacentHTML('beforeend','<option value="custom">ബ്ലഡ് ബാങ്കിൽ പുതിയ സ്ഥലം ചേർക്കുക</option>');
    if(previousValue==='custom')child.value='custom';
  }
  child.disabled=!childCategories(main).length&&!bloodMain;
  child.required=bloodMain;
  const customBloodLocation=bloodMain&&child.value==='custom';
  const finalId=customBloodLocation?main:Number(child.value||main);
  const el=document.getElementById('submit-extra-fields');
  if(el)el.innerHTML=renderContributionFields(finalId);
  const isBlood=Number(finalId)===204||topCategoryId(finalId)===204;
  const placeLabel=document.getElementById('submit-place-label');
  const titleLabel=document.getElementById('submit-title-label');
  const bodyWrap=document.getElementById('submit-body-wrap');
  const phoneInput=form.elements.phone;
  const isTransport=topCategoryId(finalId)===8;
  const phoneLabel=phoneInput?.closest('label');
  const consentText=document.getElementById('submit-consent-text');
  if(titleLabel)titleLabel.innerHTML=(isBlood?'വ്യക്തിയുടെ പേര്':'പേര് / സ്ഥാപനത്തിന്റെ പേര്')+'<input name="title" required maxlength="150" placeholder="'+(isBlood?'വ്യക്തിയുടെ പേര് നൽകുക':'പേര് / സ്ഥാപനത്തിന്റെ പേര് നൽകുക')+'">';
  if(bodyWrap){bodyWrap.style.display='';bodyWrap.innerHTML='കൂടുതൽ വിവരങ്ങൾ (ഓപ്ഷണൽ)<textarea name="body" rows="3" maxlength="500" placeholder="ആവശ്യമെങ്കിൽ മാത്രം എഴുതുക"></textarea>';}
  if(placeLabel){
    if(isBlood&&customBloodLocation){placeLabel.hidden=false;placeLabel.innerHTML='സ്ഥലം / പ്രദേശം<input name="place" maxlength="100" placeholder="നിങ്ങളുടെ സ്ഥലം നൽകുക" required>';}
    else if(isBlood){placeLabel.hidden=true;placeLabel.innerHTML='<input name="place" type="hidden" value="'+esc(CM[finalId]?.name||'')+'">';}
    else if(isTransport){placeLabel.hidden=true;placeLabel.innerHTML='<input name="place" type="hidden" value="">';}
    else{placeLabel.hidden=false;placeLabel.innerHTML='സ്ഥലം / പ്രദേശം<input name="place" maxlength="100" placeholder="സ്ഥലം / പ്രദേശം" required>';}
  }
  if(phoneLabel)phoneLabel.hidden=isTransport;
  if(phoneInput){phoneInput.required=!isTransport;phoneInput.value=isTransport?'':phoneInput.value;phoneInput.placeholder='ഫോൺ നമ്പർ';}
  if(consentText)consentText.textContent=isBlood
    ?'എന്റെ പേര്, സ്ഥലം, ഫോൺ നമ്പർ, ബ്ലഡ് ഗ്രൂപ്പ്, നിലവിൽ താമസിക്കുന്ന രാജ്യം എന്നിവ ബ്ലഡ് ഡോണർ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കാനും ആവശ്യക്കാർക്ക് എന്നെ ബന്ധപ്പെടാനും ഞാൻ സമ്മതിക്കുന്നു.'
    :isTransport
      ?'ഞാൻ നൽകിയ യാത്രാ / സമയ വിവരങ്ങൾ ശരിയാണെന്നും അഡ്മിന്റെ പരിശോധനയ്ക്ക് സമർപ്പിക്കുന്നതിനും പ്രസിദ്ധീകരിക്കുന്നതിനും സമ്മതിക്കുന്നു.'
      :'ഈ വിവരങ്ങൾ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കുന്നതിനും എന്റെ ഫോൺ നമ്പറിലേക്ക് പൊതുജനങ്ങളിൽ നിന്ന് അന്വേഷണങ്ങൾ ലഭിക്കുന്നതിനും ഞാൻ സമ്മതിക്കുന്നു. ഞാൻ നൽകിയ വിവരങ്ങൾ ശരിയാണെന്ന് സ്ഥിരീകരിക്കുന്നു.';
};
function submitView(selectedCategory=0){
  setTitle('വിവരം നൽകുക');
  const chosen=CM[selectedCategory]?selectedCategory:0;
  const main=chosen?topCategoryId(chosen):0;
  const child=chosen&&chosen!==main?chosen:0;
  const kids=main?childCategories(main):[];
  view(`<h2 style="margin-top:6px">വിവരം നൽകുക</h2><p style="color:var(--mut);margin-bottom:10px">ആദ്യം പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക. തുടർന്ന് അതുമായി ബന്ധപ്പെട്ട ഉപവിഭാഗം തിരഞ്ഞെടുക്കാം. ഉപവിഭാഗം ആവശ്യമില്ലെങ്കിൽ പ്രധാന വിഭാഗം മാത്രം തിരഞ്ഞെടുത്താൽ മതി. അഡ്മിൻ അംഗീകരിച്ചാൽ ആദ്യം ആപ്പിൽ ലഭ്യമാകും. വെബ്സൈറ്റിൽ പ്രസിദ്ധീകരിക്കുന്നത് പ്രത്യേകം അനുവദിച്ച ശേഷം മാത്രം.</p>
  <form class="f" onsubmit="sendSub(event)">
  <label>പ്രധാന വിഭാഗം<select name="main_category_id" required onchange="refreshSubmitCategory()"><option value="">പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക</option>${rootOptions(main)}</select></label>
  <label><span id="submit-subcategory-label">ഉപവിഭാഗം (ഓപ്ഷണൽ)</span><select name="subcategory_id" ${kids.length?'':'disabled'} onchange="refreshSubmitCategory()"><option value="">ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക (ഓപ്ഷണൽ)</option>${kids.map(c=>`<option value="${c.id}" ${c.id==child?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
  <label id="submit-title-label">പേര് / തലക്കെട്ട്<input name="title" required maxlength="150" placeholder="പേര് നൽകുക"></label>
  <label id="submit-place-label">സ്ഥലം<input name="place" maxlength="100" placeholder="സ്ഥലം / പ്രദേശം"></label>
  <div id="submit-extra-fields">${renderContributionFields(chosen)}</div>
  <label>ഫോൺ നമ്പർ<input name="phone" type="tel" maxlength="20"></label>
  <label id="submit-body-wrap">കൂടുതൽ വിവരങ്ങൾ<textarea name="body" rows="4" maxlength="3000" placeholder="ആവശ്യമായ മറ്റ് വിവരങ്ങൾ"></textarea></label>
  <div class="submission-consent">
    <p><b>സമ്മതപത്രം</b></p>
    <p id="submit-consent-text">ഈ വെബ്സൈറ്റിൽ എന്റെ വിവരങ്ങൾ രജിസ്റ്റർ ചെയ്യുന്നത് എന്റെ സ്വന്തം ഇഷ്ടപ്രകാരവും പൂർണ്ണ സമ്മതത്തോടെയുമാണ്. ഞാൻ നൽകിയ ഫോൺ നമ്പറിലേക്ക് എന്റെ തൊഴിൽ, സേവനം അല്ലെങ്കിൽ ബിസിനസ് സംബന്ധമായ അന്വേഷണങ്ങൾക്കായി പൊതുജനങ്ങളിൽ നിന്ന് ഫോൺ കോളുകളും വാട്സ്ആപ്പ് സന്ദേശങ്ങളും ലഭിക്കുന്നതിന് എനിക്ക് സമ്മതമാണ്. ഞാൻ നൽകിയ വിവരങ്ങൾ ശരിയാണെന്നും അവ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കുന്നതിന് എനിക്ക് എതിർപ്പില്ലെന്നും അറിയിക്കുന്നു.</p>
    <label class="chk"><input type="checkbox" name="consent" value="yes" required> മുകളിൽ നൽകിയ സമ്മതപത്രത്തിലെ നിബന്ധനകൾ ഞാൻ വായിച്ചു മനസ്സിലാക്കി അംഗീകരിക്കുന്നു.</label>
  </div>
  <input class="hp" name="website" tabindex="-1" autocomplete="off">
  <button class="btn" id="sbtn">അയക്കുക</button></form>`);
  if(main)window.refreshSubmitCategory();
}
window.sendSub=async e=>{
  e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;
  const b=document.getElementById('sbtn');b.disabled=true;b.textContent='അയക്കുന്നു…';
  try{
    const mainId=Number(f.get('main_category_id')||0);
    const selectedSub=String(f.get('subcategory_id')||'');
    const customBloodLocation=mainId===204&&selectedSub==='custom';
    const categoryId=customBloodLocation?mainId:Number(selectedSub||mainId);
    if(!CM[categoryId])throw new Error('ദയവായി ശരിയായ വിഭാഗം തിരഞ്ഞെടുക്കുക.');
    const isBlood=Number(categoryId)===204||topCategoryId(categoryId)===204;
    const isTransport=topCategoryId(categoryId)===8;
    const bloodGroup=isBlood?String(f.get('extra_blood_group')||'').trim():'';
    if(isBlood&&categoryId===204&&!customBloodLocation)throw new Error('ദയവായി സ്ഥലം / പ്രദേശം തിരഞ്ഞെടുക്കുക.');
    if(isBlood&&!bloodGroup)throw new Error('ബ്ലഡ് ഗ്രൂപ്പ് നിർബന്ധമായും തിരഞ്ഞെടുക്കണം.');
    const place=isBlood?(customBloodLocation?String(f.get('place')||'').trim():(CM[categoryId]?.name||'')):isTransport?null:String(f.get('place')||'').trim()||null;
    if(isBlood&&customBloodLocation&&!place)throw new Error('സ്ഥലം / പ്രദേശം നൽകുക.');
    if(!isBlood&&!isTransport&&!place)throw new Error('സ്ഥലം / പ്രദേശം നൽകുക.');
    const extra=contributionFields(categoryId).filter(([k])=>k!=='blood_group').map(([k,l])=>{
      const v=String(f.get('extra_'+k)||'').trim();
      if(isTransport&&!v)throw new Error(l+' നിർബന്ധമായും നൽകണം.');
      if(['current_country','donated_last_6_months'].includes(k)&&!v)throw new Error(l+' നിർബന്ധമായും നൽകണം.');
      return v?l+': '+v:null;
    }).filter(Boolean);
    const operation=String(f.get('extra_operation_mode')||'').trim();
    if(operation)extra.unshift('സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി (ഓപ്ഷണൽ): '+operation);
    const row={category_id:categoryId,title:String(f.get('title')||'').trim(),subtitle:isBlood?bloodGroup:null,place,phone:isTransport?null:String(f.get('phone')||'').trim()||null,body:String(f.get('body')||'').trim()||null,fields:extra.join('\n')||null,image_url:null,status:'pending',hidden:false};
    if(!row.title)throw new Error('പേര് നൽകുക.');
    if(!isTransport&&!row.phone)throw new Error('ഫോൺ നമ്പർ നൽകുക.');
    const {error}=await sb.from('items').insert(row);if(error)throw error;
    view('<p class="empty">✅ നന്ദി! നിങ്ങളുടെ വിവരം അഡ്മിന്റെ പരിശോധനയ്ക്കായി ലഭിച്ചു. അംഗീകരിച്ചാൽ ആദ്യം ആപ്പിൽ മാത്രം ലഭ്യമാകും. വെബ്സൈറ്റിൽ പ്രസിദ്ധീകരിക്കുന്നത് പ്രത്യേകം അനുവദിച്ച ശേഷം മാത്രം.</p><a class="btn" data-l href="'+(isBlood?categoryUrl(categoryId):'/')+'">'+(isBlood?'തിരഞ്ഞെടുത്ത സ്ഥലത്തിന്റെ സെക്ഷനിലേക്ക് പോകുക':'ഹോം')+'</a>');
  }catch(err){b.disabled=false;b.textContent='അയക്കുക';alert('അയക്കാനായില്ല: '+(err.message||err))}
};
window.toggleEditRequest=(show)=>{const w=document.getElementById('edit-request-wrap');if(!w)return;w.hidden=show===false?true:!w.hidden;if(!w.hidden)w.scrollIntoView({behavior:'smooth',block:'nearest'})};
window.toggleDeleteRequest=(show)=>{const w=document.getElementById('delete-request-wrap');if(!w)return;w.hidden=show===false?true:!w.hidden;if(!w.hidden)w.scrollIntoView({behavior:'smooth',block:'nearest'})};
window.sendEditRequest=async(e,itemId)=>{e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;const b=e.submitter;if(b){b.disabled=true;b.textContent='അയക്കുന്നു…'}try{const selected=[...new Set(f.getAll('field_select').map(String))],allowed=['title','subtitle','place','phone','whatsapp','map_url','image_url','month','body','fields'];if(!selected.length)throw new Error('തിരുത്തേണ്ട ഫീൽഡുകൾ തിരഞ്ഞെടുക്കുക.');const changes={};for(const key of selected){if(!allowed.includes(key))continue;let value=String(f.get(key)||'').trim();if(key==='month'&&value)value=Number(value);changes[key]=value||null}if(Object.hasOwn(changes,'title')&&!changes.title)throw new Error('പേര് ശൂന്യമാകരുത്.');const sender=String(f.get('sender')||'').trim(),senderPhone=String(f.get('sender_phone')||'').trim();if(!sender||!senderPhone)throw new Error('പേരും ഫോൺ നമ്പറും നിർബന്ധമാണ്.');const payload={type:'update',item_id:Number(itemId),changes,selected_fields:selected,sender,sender_phone:senderPhone,item_snapshot:JSON.parse(String(f.get('item_snapshot')||'{}'))};if(JSON.stringify(payload).length>6500)throw new Error('വിവരങ്ങൾ കുറച്ച് ചുരുക്കി നൽകുക.');const {error}=await sb.from('messages').insert({name:sender,phone:senderPhone,message:'PK_CONTRIBUTION:'+JSON.stringify(payload)});if(error)throw error;document.getElementById('edit-request-wrap').innerHTML='<p class="report-success">നന്ദി! തിരുത്തൽ അഭ്യർത്ഥന അഡ്മിന്റെ പരിശോധനയ്ക്ക് അയച്ചു.</p>'}catch(err){if(b){b.disabled=false;b.textContent='തിരുത്തൽ അഭ്യർത്ഥന അയയ്ക്കുക'}alert('അയക്കാനായില്ല: '+(err.message||err))}};
window.sendDeleteRequest=async(e,itemId)=>{e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;const b=e.submitter;if(b){b.disabled=true;b.textContent='അയക്കുന്നു…'}try{const sender=String(f.get('sender')||'').trim(),senderPhone=String(f.get('sender_phone')||'').trim(),reason=String(f.get('reason')||'').trim();if(!sender||!senderPhone||!reason)throw new Error('പേര്, ഫോൺ നമ്പർ, കാരണം എന്നിവ നൽകണം.');const payload={type:'delete',item_id:Number(itemId),sender,sender_phone:senderPhone,reason,item_snapshot:JSON.parse(String(f.get('item_snapshot')||'{}'))};const {error}=await sb.from('messages').insert({name:sender,phone:senderPhone,message:'PK_CONTRIBUTION:'+JSON.stringify(payload)});if(error)throw error;document.getElementById('delete-request-wrap').innerHTML='<p class="report-success">നീക്കം ചെയ്യൽ അപേക്ഷ അഡ്മിന്റെ പരിശോധനയ്ക്ക് അയച്ചു. അംഗീകരിക്കുന്നതുവരെ വിവരം സൈറ്റിൽ തുടരും.</p>'}catch(err){if(b){b.disabled=false;b.textContent='നീക്കം ചെയ്യൽ അപേക്ഷ അയയ്ക്കുക'}alert('അപേക്ഷ അയയ്ക്കാനായില്ല: '+(err.message||err))}};
function contributionAdminDetails(p){
 const snapshot=p.item_snapshot||{},labels={title:'പേര് / തലക്കെട്ട്',subtitle:'ചെറു വിവരണം',place:'സ്ഥലം',phone:'ഫോൺ',whatsapp:'WhatsApp',map_url:'മാപ്പ് ലിങ്ക്',image_url:'ചിത്ര ലിങ്ക്',month:'മാസം',body:'കൂടുതൽ വിവരം',fields:'മറ്റ് വിശദാംശങ്ങൾ',category_id:'വിഭാഗം ID'};
 const current=Object.entries(labels).filter(([key])=>snapshot[key]!==undefined&&snapshot[key]!==null&&snapshot[key]!=='').map(([key,label])=>'<div><b>'+esc(label)+':</b> '+esc(String(snapshot[key]))+'</div>').join('');
 const changes=Object.entries(p.changes||{}).map(([key,value])=>'<div><b>'+esc(labels[key]||key)+' →</b> '+esc(value===null?'നീക്കുന്നു':String(value))+'</div>').join('');
 return '<div class="contribution-admin-detail"><b>അപേക്ഷ സമയത്തെ നിലവിലെ രേഖ</b>'+(current||'<div>രേഖയുടെ വിവരങ്ങൾ ലഭ്യമല്ല</div>')+(p.type==='update'?'<b>തിരുത്താൻ ആവശ്യപ്പെട്ടത്</b>'+(changes||'<div>മാറ്റങ്ങൾ ചേർത്തിട്ടില്ല</div>'):'<b>നീക്കം ചെയ്യാനുള്ള കാരണം:</b> '+esc(p.reason||'കാരണം നൽകിയിട്ടില്ല'))+'</div>';
}
function parseContributionMessage(m){const raw=String(m?.message||'');if(!raw.startsWith('PK_CONTRIBUTION:'))return null;try{const p=JSON.parse(raw.slice('PK_CONTRIBUTION:'.length));return p&&['update','delete'].includes(p.type)?p:null}catch{return null}}
window.reviewContribution=async(messageId,approve)=>{const m=A.msgs.find(x=>Number(x.id)===Number(messageId));const p=parseContributionMessage(m);if(!m||!p)return alert('അഭ്യർത്ഥന കണ്ടെത്താനായില്ല.');if(!approve){if(!confirm('ഈ അഭ്യർത്ഥന നിരസിക്കണോ?'))return;const {error}=await sb.from('messages').delete().eq('id',messageId);if(error)return alert(error.message);toast('അഭ്യർത്ഥന നിരസിച്ചു');return refreshAll()}if(!confirm(p.type==='delete'?'ഈ വിവരം സ്ഥിരമായി നീക്കം ചെയ്യാൻ അംഗീകരിക്കണോ?':'തിരുത്തലുകൾ അംഗീകരിച്ച് സൈറ്റിൽ പ്രസിദ്ധീകരിക്കണോ?'))return;try{if(p.type==='update'){const allowed=['title','subtitle','place','phone','whatsapp','map_url','image_url','month','body','fields'];const changes=Object.fromEntries(allowed.filter(k=>Object.prototype.hasOwnProperty.call(p.changes||{},k)).map(k=>[k,p.changes[k]??null]));if(Object.hasOwn(changes,'title')&&!changes.title)throw new Error('പേര് ശൂന്യമാകരുത്.');if(!Object.keys(changes).length)throw new Error('തിരുത്താനുള്ള ഫീൽഡുകൾ കണ്ടെത്താനായില്ല.');const {error}=await sb.from('items').update({...changes,updated_at:new Date().toISOString()}).eq('id',p.item_id);if(error)throw error}else{const {data:item,error:readError}=await sb.from('items').select('id,category_id,gallery_images,theme_palette').eq('id',p.item_id).maybeSingle();if(readError)throw readError;if(!item)throw new Error('ഈ വിവരം ഇതിനകം നീക്കം ചെയ്തിട്ടുണ്ട്.');const {error}=await sb.from('items').delete().eq('id',p.item_id);if(error)throw error;await removeEventStorageImages([...(Array.isArray(item.gallery_images)?item.gallery_images:[]),item.theme_palette?.sideGif||'',item.theme_palette?.greetingGif||'']);if(topCategoryId(item.category_id)===3){await loadPublic()}else{ACTIVE_EVENT=null;applyFestivalTheme()}}const {error:removeError}=await sb.from('messages').delete().eq('id',messageId);if(removeError)throw removeError;toast(p.type==='delete'?'വിവരം നീക്കം ചെയ്തു':'തിരുത്തൽ പ്രസിദ്ധീകരിച്ചു');await refreshAll()}catch(err){alert('അംഗീകരിക്കാനായില്ല: '+(err.message||err))}};
window.toggleReportForm=(show)=>{const w=document.getElementById('report-form-wrap');if(!w)return;w.hidden=show===false?true:!w.hidden;if(!w.hidden)w.scrollIntoView({behavior:'smooth',block:'nearest'})};
window.sendItemReport=async(e,itemId)=>{e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;const b=e.submitter||e.target.querySelector('button[type="submit"]');if(b){b.disabled=true;b.textContent='അയക്കുന്നു…'}try{const reason=String(f.get('reason')||'').trim(),details=String(f.get('details')||'').trim();if(!reason)throw new Error('ദയവായി തെറ്റിന്റെ കാരണം തിരഞ്ഞെടുക്കുക.');const title=document.querySelector('h1')?.textContent?.trim()||('വിവരം #'+itemId);const message=['വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്','വിവരത്തിന്റെ ID: '+itemId,'പേര്: '+title,'കാരണം: '+reason,details?'വിശദീകരണം: '+details:'','ലിങ്ക്: '+location.origin+'/i/'+itemId].filter(Boolean).join(String.fromCharCode(10));const {error}=await sb.from('messages').insert({name:'വെബ്സൈറ്റ് സന്ദർശകൻ',phone:null,message});if(error)throw error;const wrap=document.getElementById('report-form-wrap');if(wrap)wrap.innerHTML='<p class="report-success">നന്ദി! തെറ്റായ വിവരം ഞങ്ങളെ അറിയിച്ചതിന്. പരിശോധിച്ച് ആവശ്യമായ തിരുത്തൽ നടത്താം.</p>';toast('റിപ്പോർട്ട് ലഭിച്ചു, നന്ദി!')}catch(err){if(b){b.disabled=false;b.textContent='അറിയിക്കുക'}alert('അറിയിക്കാനായില്ല: '+(err.message||err))}};
window.reviewItemReport=async(messageId,decision)=>{if(!['remove','keep'].includes(decision))return;const m=A.msgs.find(x=>Number(x.id)===Number(messageId));if(!m||!String(m.message||'').includes('വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്'))return alert('റിപ്പോർട്ട് കണ്ടെത്താനായില്ല.');let raw=String(m.message||'');const match=raw.match(/വിവരത്തിന്റെ ID:\s*(\d+)/);if(!match)return alert('റിപ്പോർട്ടിൽ വിവരത്തിന്റെ ID കണ്ടെത്താനായില്ല.');const itemId=Number(match[1]);if(!confirm(decision==='remove'?'ഈ വിവരം വെബ്സൈറ്റ്, Android ആപ്പ്, ഡാറ്റാബേസ് എന്നിവയിൽ നിന്ന് സ്ഥിരമായി നീക്കം ചെയ്യണോ?':'ഈ വിവരം നീക്കം ചെയ്യേണ്ടതില്ലെന്ന് രേഖപ്പെടുത്തണോ?'))return;try{if(decision==='remove'){const assetMarker=raw.match(/\n\nPK_REPORT_ASSETS:(\[[^\n]*\])/);let assets=assetMarker?JSON.parse(assetMarker[1]):null;const {data:item,error:readError}=await sb.from('items').select('id,category_id,image_url,gallery_images,theme_palette').eq('id',itemId).maybeSingle();if(readError)throw readError;if(item){assets=[item.image_url,...(Array.isArray(item.gallery_images)?item.gallery_images:[]),item.theme_palette?.sideGif||'',item.theme_palette?.greetingGif||''].filter(Boolean);raw=raw.replace(/\n\nPK_REPORT_ASSETS:\[[^\n]*\]/,'')+'\n\nPK_REPORT_ASSETS:'+JSON.stringify(assets);const {error:markerError}=await sb.from('messages').update({message:raw}).eq('id',messageId);if(markerError)throw markerError;await permanentlyDeleteItem(item);}else if(!assets)throw new Error('ഈ വിവരം ഇതിനകം നീക്കം ചെയ്തിട്ടുണ്ട്; ശേഷിച്ച ചിത്രങ്ങളുടെ വിവരം ലഭ്യമല്ല.');const paths=[...new Set((assets||[]).map(storageImagePath).filter(Boolean))];if(paths.length){const {error:storageError}=await sb.storage.from('images').remove(paths);if(storageError)throw storageError;}const {error:aliasError}=await sb.from('search_aliases').delete().eq('target_type','item').eq('target_id',itemId);if(aliasError)throw aliasError;}const clean=raw.replace(/\n\nPK_REPORT_ASSETS:\[[^\n]*\]/,'').replace(/\n\nPK_REPORT_REVIEW:(remove|keep)$/,'');const {error}=await sb.from('messages').update({message:clean+'\n\nPK_REPORT_REVIEW:'+decision}).eq('id',messageId);if(error)throw error;toast(decision==='remove'?'വിവരം എല്ലാ പ്രസിദ്ധീകരിച്ച ഇടങ്ങളിൽ നിന്നും സ്ഥിരമായി നീക്കി':'വിവരം നിലനിർത്തി');await refreshAll()}catch(error){alert('തീരുമാനം സേവ് ചെയ്യാനായില്ല: '+(error.message||error))}};
function contactView(){
  setTitle('ബന്ധപ്പെടുക');nav('contact');
  const L=[['instagram','📸 Instagram',v=>v],['facebook','👍 Facebook',v=>v],['whatsapp','💬 WhatsApp',v=>'https://wa.me/'+wa(v)],['phone','📞 ഫോൺ',v=>'tel:'+digits(v)]].filter(x=>SET[x[0]]);
  view(`<h2 style="margin-top:6px">ബന്ധപ്പെടുക</h2><div class="btns">${L.map(([k,t,f])=>`<a class="btn ${k=='whatsapp'?'wa':''}" href="${esc(f(SET[k]))}" target="_blank" rel="noopener">${t}</a>`).join('')||'<p class="empty">ബന്ധപ്പെടാനുള്ള വിവരങ്ങൾ ഉടൻ ചേർക്കും.</p>'}</div>
  <h3>സന്ദേശം അയക്കുക</h3><form class="f" onsubmit="sendMsg(event)"><label>പേര്<input name="name" required maxlength="80"></label><label>ഫോൺ<input name="phone" type="tel" maxlength="20"></label><label>സന്ദേശം<textarea name="message" rows="4" required maxlength="1500"></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off"><button class="btn">അയക്കുക</button></form>`);
}
window.sendMsg=async e=>{e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;
  const {error}=await sb.from('messages').insert({name:f.get('name'),phone:f.get('phone'),message:f.get('message')});
  if(error)return alert('അയക്കാനായില്ല: '+error.message);e.target.reset();toast('സന്ദേശം അയച്ചു, നന്ദി!')};

// ---------- IMAGE UPLOAD ----------
async function compress(file){const bm=await createImageBitmap(file);const s=Math.min(1,1100/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.8))}
async function upload(file,prefix){
  let blob,ext='jpg',contentType='image/jpeg';
  try{blob=await compress(file)}catch(_){blob=file;contentType=file.type||'application/octet-stream';ext=contentType.includes('png')?'png':contentType.includes('webp')?'webp':contentType.includes('heic')?'heic':'jpg'}
  const path=`${prefix}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const {error}=await sb.storage.from('images').upload(path,blob,{contentType});if(error)throw error;
  return sb.storage.from('images').getPublicUrl(path).data.publicUrl;
}
async function uploadFestivalGif(file,prefix){
  if(!file||file.type!=='image/gif')throw new Error('GIF ഫയൽ മാത്രം തിരഞ്ഞെടുക്കുക.');
  if(file.size>8*1024*1024)throw new Error('GIF ഫയൽ 8 MB-ൽ താഴെയായിരിക്കണം.');
  const path=`${prefix}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.gif`;
  const {error}=await sb.storage.from('images').upload(path,file,{contentType:'image/gif',upsert:false});if(error)throw error;
  return sb.storage.from('images').getPublicUrl(path).data.publicUrl;
}
function indiaDateTimeValue(value){
 if(!value)return '';
 const d=new Date(value);if(Number.isNaN(d.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
 const o=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return o.year+'-'+o.month+'-'+o.day+'T'+o.hour+':'+o.minute;
}
function indiaDateTimeToISO(value){return value?new Date(value+':00+05:30').toISOString():null}
async function extractThemePalette(file){
 try{
  const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,32,32);bitmap.close?.();
  const data=ctx.getImageData(0,0,32,32).data;let r=0,g=0,b=0,n=0;
  for(let i=0;i<data.length;i+=16){if(data[i+3]<180)continue;r+=data[i];g+=data[i+1];b+=data[i+2];n++}
  if(!n)throw new Error('No image pixels');
  r/=n;g/=n;b/=n;
  const hex=(a)=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
  const primary=hex([r*.48,g*.48,b*.48]),secondary=hex([r*.68,g*.68,b*.68]);
  const accent=hex([255-r*.35,255-g*.35,255-b*.35]);
  return {primary,secondary,accent,text:'#ffffff'};
 }catch(_){return {primary:'#172943',secondary:'#172943',accent:'#d6b45e',text:'#ffffff'}}
}
function storageImagePath(url){
 const marker='/storage/v1/object/public/images/';const i=String(url||'').indexOf(marker);
 return i<0?'':decodeURIComponent(String(url).slice(i+marker.length).split('?')[0]);
}
async function removeEventStorageImages(urls){
 const paths=[...new Set((urls||[]).map(storageImagePath).filter(Boolean))];
 if(!paths.length)return;
 const {error}=await sb.storage.from('images').remove(paths);
 if(error)console.warn('Could not remove old event images from Storage:',error.message);
}
function isChristmasGreetingActive(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const d=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 const today=d.year+'-'+d.month+'-'+d.day;
 return today>='2026-12-19'&&today<='2026-12-27';
}
function renderFestivalSideGif(){
 document.getElementById('punnukaran-festival-side-gif')?.remove();
 if(!isChristmasGreetingActive()||location.pathname.startsWith('/admin'))return;
 const pop=document.createElement('div');pop.id='punnukaran-festival-side-gif';
 pop.setAttribute('role','img');pop.setAttribute('aria-label','Merry Christmas');
 const gif=document.createElement('img');gif.src='/assets/merry-christmas-side.gif?v=1';gif.alt='Merry Christmas';gif.draggable=false;
 pop.appendChild(gif);document.body.appendChild(pop);
 window.setTimeout(()=>pop.remove(),8000);
}
function applyFestivalTheme(){
 if(festivalExpiryTimer)clearTimeout(festivalExpiryTimer);
 document.getElementById('punnukaran-festival-theme')?.remove();
 document.getElementById('punnukaran-festival-side-gif')?.remove();
}
async function adminView(){
  setTitle('അഡ്മിൻ');
  if(passwordRecovery)return view(`<section class="admin-panel"><h2>പുതിയ പാസ്‌വേഡ് നൽകുക</h2><p class="upd">പുതിയ പാസ്‌വേഡ് രണ്ടുതവണ നൽകുക.</p><form class="f" onsubmit="saveNewPassword(event)"><label>പുതിയ പാസ്‌വേഡ്<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>പാസ്‌വേഡ് വീണ്ടും നൽകുക<input name="confirm" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">പാസ്‌വേഡ് മാറ്റുക</button></form></section>`,'wrap admin-shell');
  view('<section class="admin-loading"><span class="admin-spinner"></span><b>ഭരണ നിയന്ത്രണ കേന്ദ്രം തുറക്കുന്നു…</b><small>ദയവായി കാത്തിരിക്കുക</small></section>','wrap admin-shell');
  try{
    const {data,error}=await withTimeout(sb.auth.getSession(),12000,'Supabase-ൽ നിന്ന് ലോഗിൻ വിവരം ലഭിക്കാൻ വൈകുന്നു. നെറ്റ്‌വർക്ക് / Supabase കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.');
    if(error)throw error;
    if(!data?.session)return view(`<section class="admin-login-card"><div class="admin-brand-mark">PK</div><h2>അഡ്മിൻ ലോഗിൻ</h2><p>പോർട്ടൽ നിയന്ത്രണ പാനലിലേക്ക് പ്രവേശിക്കുക</p><form class="f" onsubmit="doLogin(event)"><label>ഇമെയിൽ<input name="email" type="email" required autocomplete="username" inputmode="email" placeholder="ഇമെയിൽ വിലാസം"></label><label>പാസ്‌വേഡ്<span class="admin-password-field"><input id="admin-password" name="password" type="password" required autocomplete="current-password" placeholder="പാസ്‌വേഡ്"><button type="button" class="btn alt sm" onclick="toggleAdminPassword()" aria-label="പാസ്‌വേഡ് കാണിക്കുക">👁 കാണുക</button></span></label><button class="btn admin-login-submit">ലോഗിൻ ചെയ്യുക</button></form><button type="button" class="btn alt sm admin-reset-link" onclick="showResetForm()">പാസ്‌വേഡ് മറന്നോ?</button></section>`,'wrap admin-shell admin-login');
    await withTimeout(aLoad(),20000,'അഡ്മിൻ വിവരങ്ങൾ 20 സെക്കൻഡിനുള്ളിൽ ലോഡ് ആയില്ല. Supabase കണക്ഷൻ അല്ലെങ്കിൽ ഡാറ്റാബേസ് അനുമതികൾ പരിശോധിക്കുക.');
    aRender();
    startAdminIdleMonitor();
  }catch(err){
    console.error('Admin panel load failed:',err);
    view(`<section class="admin-error-card"><h2>ഭരണ നിയന്ത്രണ കേന്ദ്രം തുറക്കാനായില്ല</h2><p>കണക്ഷൻ അല്ലെങ്കിൽ അനുമതി പരിശോധിക്കുക.</p><code>${esc(err?.message||'അജ്ഞാത പിശക്')}</code><button class="btn" onclick="adminView()">വീണ്ടും ശ്രമിക്കുക</button></section>`,'wrap admin-shell');
  }
}
window.showResetForm=()=>{const e=document.querySelector('input[name="email"]');if(e)resetEmailDraft=e.value.trim();view(`<h2 style="margin-top:6px">പാസ്‌വേഡ് റീസെറ്റ്</h2><p class="upd">അക്കൗണ്ടുമായി ബന്ധിപ്പിച്ച ഇമെയിൽ നൽകുക. പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ഇമെയിലിലേക്ക് അയയ്ക്കും.</p><form class="f" onsubmit="sendPasswordReset(event)"><label>ഇമെയിൽ<input name="email" type="email" value="${esc(resetEmailDraft)}" required autocomplete="email"></label><button class="btn">റീസെറ്റ് ലിങ്ക് അയയ്ക്കുക</button></form><p style="text-align:center;margin:13px 0"><button type="button" class="btn alt sm" onclick="adminView()">ലോഗിൻ പേജിലേക്ക് മടങ്ങുക</button></p>`)};
window.sendPasswordReset=async e=>{e.preventDefault();const email=new FormData(e.target).get('email').trim();const b=e.target.querySelector('button[type="submit"],button:not([type])');if(b)b.disabled=true;const {error}=await sb.auth.resetPasswordForEmail(email);if(error){if(b)b.disabled=false;return alert('റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനായില്ല: '+error.message)}resetEmailDraft=email;view(`<div class="empty"><b>റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനുള്ള അഭ്യർത്ഥന സ്വീകരിച്ചു.</b><p>ഈ ഇമെയിൽ വിലാസവുമായി അക്കൗണ്ട് ഉണ്ടെങ്കിൽ പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ലഭിക്കും. Inbox, Spam ഫോൾഡറുകൾ പരിശോധിക്കുക.</p></div><button type="button" class="btn alt" onclick="adminView()">ലോഗിൻ പേജിലേക്ക് മടങ്ങുക</button>`)};
window.saveNewPassword=async e=>{e.preventDefault();const f=new FormData(e.target),password=f.get('password');if(password!==f.get('confirm'))return alert('രണ്ട് പാസ്‌വേഡുകളും ഒരുപോലെ ആയിരിക്കണം.');if(password.length<8)return alert('കുറഞ്ഞത് 8 അക്ഷരങ്ങളുള്ള പാസ്‌വേഡ് നൽകുക.');const b=e.target.querySelector('button');b.disabled=true;const {error}=await sb.auth.updateUser({password});if(error){b.disabled=false;return alert('പാസ്‌വേഡ് മാറ്റാനായില്ല: '+error.message)}passwordRecovery=false;await sb.auth.signOut();view(`<div class="empty"><b>പാസ്‌വേഡ് വിജയകരമായി മാറ്റി.</b><p>പുതിയ പാസ്‌വേഡ് ഉപയോഗിച്ച് വീണ്ടും ലോഗിൻ ചെയ്യാം.</p></div><button type="button" class="btn" onclick="adminView()">ലോഗിൻ ചെയ്യുക</button>`)};

window.changeAdminPassword=async e=>{
  e.preventDefault();
  const f=new FormData(e.target),current=String(f.get('current_password')||''),next=String(f.get('new_password')||''),confirm=String(f.get('confirm_password')||'');
  if(next.length<8)return alert('പുതിയ പാസ്‌വേഡ് കുറഞ്ഞത് 8 അക്ഷരങ്ങളുള്ളതായിരിക്കണം.');
  if(next!==confirm)return alert('പുതിയ പാസ്‌വേഡുകൾ തമ്മിൽ പൊരുത്തപ്പെടുന്നില്ല.');
  if(current===next)return alert('പുതിയ പാസ്‌വേഡ് നിലവിലുള്ളതിൽ നിന്ന് വ്യത്യസ്തമായിരിക്കണം.');
  const btn=e.target.querySelector('button[type="submit"]');if(btn){btn.disabled=true;btn.textContent='പാസ്‌വേഡ് മാറ്റുന്നു…'}
  try{
    const {data,error:userError}=await sb.auth.getUser();if(userError)throw userError;
    const email=data?.user?.email;if(!email)throw new Error('അഡ്മിൻ ഇമെയിൽ കണ്ടെത്താനായില്ല.');
    const {error:verifyError}=await sb.auth.signInWithPassword({email,password:current});if(verifyError)throw new Error('നിലവിലെ പാസ്‌വേഡ് ശരിയല്ല.');
    const {error}=await sb.auth.updateUser({password:next});if(error)throw error;
    alert('അഡ്മിൻ പാസ്‌വേഡ് വിജയകരമായി മാറ്റി.');
    e.target.reset();
  }catch(err){alert('പാസ്‌വേഡ് മാറ്റാനായില്ല: '+(err?.message||'അജ്ഞാത പിശക്'))}
  finally{if(btn){btn.disabled=false;btn.textContent='പാസ്‌വേഡ് മാറ്റുക'}}
};
window.toggleAdminPassword=()=>{const p=document.getElementById('admin-password');const b=p?.parentElement?.querySelector('button');if(!p||!b)return;const show=p.type==='password';p.type=show?'text':'password';b.textContent=show?'🙈 മറയ്ക്കുക':'👁 കാണുക';b.setAttribute('aria-label',show?'പാസ്‌വേഡ് മറയ്ക്കുക':'പാസ്‌വേഡ് കാണിക്കുക')};
window.doLogin=async e=>{
  e.preventDefault();
  const form=e.target,button=form.querySelector('button[type="submit"],button:not([type])');
  const f=new FormData(form);
  if(button){button.disabled=true;button.textContent='ലോഗിൻ പരിശോധിക്കുന്നു…'}
  try{
    const {error}=await withTimeout(sb.auth.signInWithPassword({email:f.get('email'),password:f.get('password')}),15000,'ലോഗിൻ സെർവറിൽ നിന്ന് മറുപടി ലഭിക്കാൻ വൈകുന്നു. വീണ്ടും ശ്രമിക്കുക.');
    if(error)throw error;
    await adminView();
  }catch(err){
    console.error('Admin login failed:',err);
    alert('ലോഗിൻ ചെയ്യാനായില്ല: '+(err?.message||'അജ്ഞാത പിശക്'));
    if(button){button.disabled=false;button.textContent='ലോഗിൻ ചെയ്യുക'}
  }
};
window.doLogout=async()=>{stopAdminIdleMonitor();const {error}=await sb.auth.signOut();if(error)return alert('ലോഗൗട്ട് ചെയ്യാനായില്ല: '+error.message);A.edit=null;adminView()};
async function aFetchAllAdminItems(status){
  const pageSize=500;let offset=0,rows=[];
  while(true){
    let query=sb.from('items').select('*');
    if(status==='pending')query=query.eq('status','pending').order('created_at',{ascending:true}).order('id',{ascending:true});
    else query=query.neq('status','pending').order('updated_at',{ascending:false}).order('id',{ascending:false});
    const {data,error}=await query.range(offset,offset+pageSize-1);
    if(error)throw error;
    const page=data||[];rows.push(...page);
    if(page.length<pageSize)break;
    offset+=pageSize;
  }
  return rows;
}
async function aLoad(){
  const [c,pending,items,m,s,sliderCaptions,polls,searchEvents,itemViews,auditLogs,pushDevices,events]=await Promise.all([
    sb.from('categories').select('*').order('sort').order('id'),
    aFetchAllAdminItems('pending'),
    aFetchAllAdminItems('other'),
    sb.from('messages').select('*').order('created_at',{ascending:false}).limit(50),
    sb.from('settings').select('*'),
    sb.from('home_slider_push_captions').select('image_url,caption'),
    sb.from('daily_polls').select('*').order('starts_at',{ascending:false}).limit(30),
    sb.from('search_events').select('category_id,visitor_id,event_day,created_at').order('created_at',{ascending:false}).limit(5000),
    sb.from('item_views').select('item_id,visitor_id,viewed_at').order('viewed_at',{ascending:false}).limit(5000),
    sb.from('admin_audit_logs').select('id,actor_id,action,entity_type,entity_id,old_data,new_data,created_at').order('created_at',{ascending:false}).limit(5000),
    sb.from('push_devices').select('platform,package_id,device_manufacturer,device_model,android_release,android_sdk,app_version,app_version_code,created_at,last_seen_at,updated_at').order('last_seen_at',{ascending:false}).limit(2000),
    sb.from('events').select('*').order('starts_at',{ascending:false})]);
  for(const r of [c,m,s,sliderCaptions,polls,searchEvents,itemViews,auditLogs,pushDevices,events])if(r.error)throw r.error;
  A.cats=c.data||[];A.items=[...pending,...items];A.events=events.data||[];A.msgs=m.data||[];A.set=Object.fromEntries((s.data||[]).map(r=>[r.key,r.value]));SET=A.set;
  A.sliderCaptions=Object.fromEntries((sliderCaptions.data||[]).map(r=>[r.image_url,r.caption]));A.polls=polls.data||[];
  A.analytics={search:searchEvents.data||[],views:itemViews.data||[],audit:auditLogs.data||[]};A.devices=pushDevices.data||[];
  CM=Object.fromEntries(A.cats.map(x=>[x.id,x]));CATS=A.cats;window._loaded=0;
}
function pollDateTimeInput(value){const d=new Date(value);if(Number.isNaN(d.getTime()))return '';const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);return local.toISOString().slice(0,16)}
window.editDailyPoll=id=>{A.pollEdit=A.polls.find(p=>p.id===id)||null;A.tab='poll';aRender()};
window.cancelDailyPollEdit=()=>{A.pollEdit=null;aRender()};
window.saveDailyPoll=async e=>{
 e.preventDefault();
 const data=new FormData(e.currentTarget),id=String(data.get('id')||'').trim();
 const options=String(data.get('options')||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(options.length<2||options.length>6)return alert('2 മുതൽ 6 വരെ ഓപ്ഷനുകൾ നൽകുക.');
 const question=String(data.get('question')||'').trim();
 if(question.length<5||question.length>240)return alert('ചോദ്യം 5 മുതൽ 240 അക്ഷരങ്ങൾക്കുള്ളിലായിരിക്കണം.');
 const starts=new Date(data.get('starts_at')),ends=new Date(data.get('ends_at'));
 if(!Number.isFinite(starts.getTime())||!Number.isFinite(ends.getTime())||ends<=starts)return alert('അവസാന സമയം ആരംഭ സമയത്തിന് ശേഷമായിരിക്കണം.');
 const payload={question,options,starts_at:starts.toISOString(),ends_at:ends.toISOString(),status:'scheduled',notification_enabled:data.get('notification_enabled')==='on',comments_enabled:data.get('comments_enabled')==='on',updated_at:new Date().toISOString()};
 try{
  const result=id?await sb.from('daily_polls').update(payload).eq('id',id).in('status',['draft','scheduled','paused']):await sb.from('daily_polls').insert(payload);
  if(result.error)throw result.error;
  A.pollEdit=null;toast('പോൾ ഷെഡ്യൂൾ ചെയ്തു.');await refreshAll();
 }catch(error){alert('പോൾ സേവ് ചെയ്യാനായില്ല: '+(error.message||error))}
};
window.deleteDailyPoll=async id=>{
 const p=A.polls.find(x=>x.id===id);if(!p)return;
 if(!confirm('ഈ പോൾ സ്ഥിരമായി നീക്കം ചെയ്യണോ? അതിന്റെ വോട്ടുകളും കമന്റുകളും ഫലങ്ങളും നീക്കം ചെയ്യും.'))return;
 try{const {error}=await sb.from('daily_polls').delete().eq('id',id);if(error)throw error;toast('പോൾ നീക്കം ചെയ്തു.');await refreshAll()}
 catch(error){alert('പോൾ നീക്കം ചെയ്യാനായില്ല: '+(error.message||error))}
};
window.setDailyPollStatus=async(id,action)=>{
 const p=A.polls.find(x=>x.id===id);if(!p)return;
 let status=action==='close'?'ended':action;
 if(action==='resume')status=new Date(p.starts_at)<=new Date()&&new Date(p.ends_at)>new Date()?'active':'scheduled';
 if(!confirm(action==='pause'?'ഈ പോൾ താൽക്കാലികമായി നിർത്തണോ?':action==='close'?'ഈ പോളിന്റെ വോട്ടിംഗ് അവസാനിപ്പിക്കണോ?':'ഈ പോൾ വീണ്ടും സജീവമാക്കണോ?'))return;
 try{const {error}=await sb.from('daily_polls').update({status,updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;toast('പോൾ നില പുതുക്കി.');await refreshAll()}
 catch(error){alert('പോൾ നില മാറ്റാനായില്ല: '+(error.message||error))}
};
window.loadDailyPollAdminResults=async id=>{
 try{const {data,error}=await sb.rpc('get_daily_poll_admin_results',{p_poll_id:id});if(error)throw error;A.pollResults[id]=data||[];aRender()}
 catch(error){alert('ഫലം ലഭ്യമാക്കാനായില്ല: '+(error.message||error))}
};
window.loadDailyPollComments=async id=>{
 try{const {data,error}=await sb.from('daily_poll_comments').select('id,poll_id,display_name,place,body,status,created_at').eq('poll_id',id).order('created_at',{ascending:false}).limit(100);if(error)throw error;A.pollComments=data||[];A.pollCommentsPoll=id;aRender()}
 catch(error){alert('കമന്റുകൾ ലഭ്യമാക്കാനായില്ല: '+(error.message||error))}
};
window.setDailyPollCommentStatus=async(id,status)=>{
 try{const {error}=await sb.from('daily_poll_comments').update({status}).eq('id',id);if(error)throw error;await window.loadDailyPollComments(A.pollCommentsPoll)}
 catch(error){alert('കമന്റ് നില മാറ്റാനായില്ല: '+(error.message||error))}
};
window.deleteDailyPollComment=async id=>{
 if(!confirm('ഈ കമന്റ് സ്ഥിരമായി നീക്കം ചെയ്യണോ?'))return;
 try{const {error}=await sb.from('daily_poll_comments').delete().eq('id',id);if(error)throw error;await window.loadDailyPollComments(A.pollCommentsPoll)}
 catch(error){alert('കമന്റ് നീക്കം ചെയ്യാനായില്ല: '+(error.message||error))}
};
async function refreshAll(){await aLoad();window._loaded=0;aRender()}
const F=(l,n,v='',t='text',x='')=>`<label>${l}<input name="${n}" type="${t}" value="${esc(v)}" ${x}></label>`;
const T=(l,n,v='',r=4)=>`<label>${l}<textarea name="${n}" rows="${r}">${esc(v)}</textarea></label>`;
const S=(l,n,o,v)=>`<label>${l}<select name="${n}">${o.map(([k,t])=>`<option value="${k}" ${String(k)==String(v??'')?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const C=(l,n,v)=>`<label class="chk"><input type="checkbox" name="${n}" ${v?'checked':''}> ${l}</label>`;
function tree(pid=null,d=0){return sortedCats(A.cats.filter(c=>(c.parent_id??null)==pid)).flatMap(c=>[[c,d],...tree(c.id,d+1)])}
function adminCatCard(c,d=0){
 const hidden=c.hidden?'<span class="badge">മറച്ചത്</span>':'';
 const visibility=c.hidden?'കാണിക്കുക':'മറയ്ക്കുക';
 const children=sortedCats(A.cats.filter(x=>(x.parent_id??null)==c.id));
 const itemCount=A.items.filter(i=>Number(i.category_id)===Number(c.id)).length;
 const parent=d?' · '+esc(chain(c.id).slice(0,-1).map(x=>x.name).join(' › ')):'';
 return '<div class="row admin-cat-row depth-'+Math.min(d,3)+'"><div class="admin-cat-title"><b>'+esc(c.icon||'📁')+' '+esc(c.name)+'</b> '+hidden+'</div><small class="admin-cat-meta">'+(d?'↳ ഉപവിഭാഗം':'പ്രധാന വിഭാഗം')+' · '+itemCount+' വിവരം · '+children.length+' ഉപവിഭാഗം'+parent+'</small><div class="acts admin-cat-actions"><button class="btn sm" onclick="newItemForCategory('+c.id+')">➕ വിവരം ചേർക്കുക</button><button class="btn alt sm" onclick="newCat('+c.id+')">+ ഉപവിഭാഗം</button><button class="btn alt sm" onclick="editCat('+c.id+')">തിരുത്തുക</button><button class="btn alt sm" onclick="togCat('+c.id+')">'+visibility+'</button><button class="btn del sm" onclick="delCat('+c.id+')">നീക്കുക</button></div></div>';
}
function adminCatBranch(parentId,depth=1){
 return sortedCats(A.cats.filter(c=>(c.parent_id??null)==parentId)).map(c=>adminCatCard(c,depth)+adminCatBranch(c.id,depth+1)).join('');
}
function adminCatFilterControls(){
 const rootId=Number(A.catFilterParent||0),childId=Number(A.catFilterChild||0);
 const roots=sortedCats(A.cats.filter(c=>c.parent_id==null));
 const children=rootId?childCategories(rootId):[];
 return '<div class="admin-item-filter" style="margin:10px 0 12px"><div class="admin-filter-heading"><b>വിഭാഗം ഫിൽട്ടർ</b><small>പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക; തുടർന്ന് അതിലെ ഉപവിഭാഗം തിരഞ്ഞെടുക്കാം.</small></div><div class="admin-filter-grid"><label class="admin-filter-level"><span>പ്രധാന വിഭാഗം</span><select onchange="A.catFilterParent=this.value;A.catFilterChild=String();aRender()"><option value="">എല്ലാ പ്രധാന വിഭാഗങ്ങളും</option>'+roots.map(c=>'<option value="'+c.id+'" '+(rootId===Number(c.id)?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>'+(rootId?'<label class="admin-filter-level"><span>ഉപവിഭാഗം</span><select onchange="A.catFilterChild=this.value;aRender()"><option value="">എല്ലാ ഉപവിഭാഗങ്ങളും</option>'+children.map(c=>'<option value="'+c.id+'" '+(childId===Number(c.id)?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>':'')+'</div><div class="acts" style="margin-top:8px"><button type="button" class="btn alt sm" onclick="A.catFilterParent=0;A.catFilterChild=0;A.catQ=String();aRender()">ഫിൽട്ടർ മാറ്റുക</button></div></div>';
}
function adminCatRows(){
 const q=String(A.catQ||'').trim().toLocaleLowerCase();
 const rootId=Number(A.catFilterParent||0),childId=Number(A.catFilterChild||0);
 let scopeId=childId||rootId;
 if(q){
  const matches=tree().filter(([c])=>{
   const names=chain(c.id);
   const inScope=!scopeId||names.some(x=>Number(x.id)===scopeId);
   return inScope&&(String(c.name||'').toLocaleLowerCase().includes(q)||names.map(x=>String(x.name||'')).join(' ').toLocaleLowerCase().includes(q));
  });
  return matches.map(([c,d])=>adminCatCard(c,d)).join('')||'<p class="empty">ഈ ഫിൽട്ടറിൽ പൊരുത്തമുള്ള വിഭാഗങ്ങളൊന്നും കണ്ടെത്തിയില്ല.</p>';
 }
 if(scopeId){
  const selected=CM[scopeId];
  if(!selected)return '<p class="empty">തിരഞ്ഞെടുത്ത വിഭാഗം ലഭ്യമല്ല.</p>';
  const depth=chain(scopeId).length-1;
  return adminCatCard(selected,depth)+adminCatBranch(scopeId,depth+1);
 }
 const roots=sortedCats(A.cats.filter(c=>c.parent_id==null));
 return roots.map(c=>{
  const open=Number(A.catOpenId)===Number(c.id);
  let descendants=0;
  const countChildren=id=>sortedCats(A.cats.filter(x=>(x.parent_id??null)==id)).forEach(x=>{descendants++;countChildren(x.id)});
  countChildren(c.id);
  const totalItems=A.items.filter(i=>{
   let id=Number(i.category_id);
   while(id){if(id===Number(c.id))return true;const p=A.cats.find(x=>Number(x.id)===id);id=p&&p.parent_id?Number(p.parent_id):0}
   return false;
  }).length;
  return '<section class="admin-category-group" style="margin:0 0 14px;border:1px solid #d9dfe8;border-radius:15px;background:#fff;overflow:hidden"><button type="button" class="admin-category-toggle" aria-expanded="'+open+'" onclick="A.catOpenId='+(open?'null':c.id)+';aRender()" style="display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:15px 14px;border:0;background:'+(open?'#eef3f8':'#fff')+';color:#172943;text-align:left;cursor:pointer"><span style="min-width:0"><b style="display:block;font-size:15px">'+esc(c.icon||'📁')+' '+esc(c.name)+'</b><small style="display:block;margin-top:5px;color:#53657a">'+descendants+' ഉപവിഭാഗങ്ങൾ · '+totalItems+' വിവരങ്ങൾ</small></span><span style="flex:0 0 auto;font-size:20px">'+(open?'−':'＋')+'</span></button>'+(open?'<div style="padding:10px;border-top:1px solid #e5eaf0">'+adminCatCard(c,0)+adminCatBranch(c.id,1)+'</div>':'')+'</section>';
 }).join('')||'<p class="empty">പ്രധാന വിഭാഗങ്ങളൊന്നും കണ്ടെത്തിയില്ല.</p>';
}
function adminItemFilterPath(){return (A.cfPath||[]).map(Number).filter(Boolean)}
function adminItemFilterControls(){
 const path=adminItemFilterPath();let parent=null,html='';
 const levels=[{parent:null,label:'പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക'}];
 for(let n=0;n<=path.length;n++){
  const opts=parent==null?rootCategories():childCategories(parent);
  if(!opts.length)break;
  const selected=path[n]||'';
  const labelText=n===0?'പ്രധാന വിഭാഗം':(n===1?'ഉപവിഭാഗം':'തുടർ ഉപവിഭാഗം '+n);
  html+=`<label class="admin-filter-level"><span>${labelText}</span><select onchange="setAdminItemFilter(${n},this.value)"><option value="">${n===0?'എല്ലാ പ്രധാന വിഭാഗങ്ങളും':'ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക'}</option>${opts.map(x=>`<option value="${x.id}" ${Number(selected)===Number(x.id)?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`;
  if(!selected)break;
  parent=Number(selected);
 }
 const selectedId=path.length?path[path.length-1]:0;
 const selectedCategory=selectedId?CM[selectedId]:null;
 const needsChild=!!selectedCategory&&childCategories(selectedId).length>0;
 return `<div class="admin-item-filter"><div class="admin-filter-heading"><b>വിവരങ്ങൾ കണ്ടെത്തുക</b><small>പ്രധാന വിഭാഗം → ഉപവിഭാഗം → വിവരം</small></div><div class="admin-filter-grid">${html}</div>${needsChild?'<p class="admin-hint">ഈ വിഭാഗത്തിന് ഉപവിഭാഗങ്ങളുണ്ട്. വിവരങ്ങൾ കാണാൻ അടുത്ത ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക.</p>':''}</div>`;
}
window.setAdminItemFilter=(level,value)=>{
 const next=adminItemFilterPath().slice(0,level);
 if(value)next.push(Number(value));
 A.cfPath=next;A.cf=next.length?String(next[next.length-1]):'';aRender();
};
function adminItemResults(){
 const path=adminItemFilterPath(),selectedId=path.length?path[path.length-1]:0,q=String(A.q||'').toLowerCase();
 const rows=A.items.filter(i=>i.status!=='pending'&&Number(i.category_id)===Number(selectedId)&&(!q||(String(i.title||'')+' '+String(i.place||'')+' '+String(label(i.category_id))).toLowerCase().includes(q)));
 return rows.slice(0,100).map(i=>`<div class="row admin-item-row"><div class="admin-item-main"><b>${esc(i.title)}</b><small>${esc(label(i.category_id))} · ${fdate(i.updated_at)}</small></div><div class="acts"><button class="btn alt sm" onclick="editItem(${i.id})">എഡിറ്റ്</button><button class="btn alt sm" onclick="togItem(${i.id})">${i.hidden?'കാണിക്കുക':'മറയ്ക്കുക'}</button><button class="btn del sm" onclick="delItem(${i.id})">നീക്കുക</button></div></div>`).join('')||'<p class="empty">ഈ ഉപവിഭാഗത്തിൽ വിവരങ്ങളില്ല.</p>'+(rows.length>100?'<p class="empty">ആദ്യ 100 മാത്രം കാണിക്കുന്നു.</p>':'');
}
function parseManualPushSlots(value){
  let parsed=value;
  for(let i=0;i<3&&typeof parsed==='string';i++){try{parsed=JSON.parse(parsed)}catch{parsed=[];break}}
  const rows=Array.isArray(parsed)?parsed:[];
  return Array.from({length:6},(_,i)=>({id:i+1,title:String(rows[i]?.title||''),body:String(rows[i]?.body||''),scheduled_at:rows[i]?.scheduled_at||null,status:String(rows[i]?.status||'draft'),sent_at:rows[i]?.sent_at||null,sent_count:Number(rows[i]?.sent_count||0),failed_count:Number(rows[i]?.failed_count||0)}));
}
function indiaDateTimeInput(value){
  if(!value)return '';
  const d=new Date(value);if(Number.isNaN(d.getTime()))return '';
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
async function saveManualPushSlots(slots){
  const {error}=await sb.from('settings').upsert({key:'manual_push_slots',value:JSON.stringify(slots)},{onConflict:'key'});
  if(error)throw error;
  A.set.manual_push_slots=JSON.stringify(slots);SET=A.set;
}
window.saveManualPushSlot=async(e,index)=>{
  e.preventDefault();
  const form=e.currentTarget,data=new FormData(form),action=e.submitter?.value||'schedule';
  const slots=parseManualPushSlots(A.set.manual_push_slots),slot=slots[index];
  const title=String(data.get('title')||'').trim(),body=String(data.get('body')||'').trim();
  if(!title||!body)return alert('തലക്കെട്ടും സന്ദേശവും നൽകുക.');
  let scheduledAt;
  if(action==='now')scheduledAt=new Date().toISOString();
  else{
    const local=String(data.get('scheduled_at')||'').trim();
    if(!local)return alert('അയയ്ക്കേണ്ട തീയതിയും സമയവും തിരഞ്ഞെടുക്കുക.');
    const parsed=new Date(local+':00+05:30');
    if(!Number.isFinite(parsed.getTime())||parsed.getTime()<=Date.now())return alert('ഭാവിയിലെ ഇന്ത്യൻ തീയതിയും സമയവും നൽകുക.');
    scheduledAt=parsed.toISOString();
  }
  slots[index]={...slot,title,body,scheduled_at:scheduledAt,status:'scheduled',sent_at:null,sent_count:0,failed_count:0,updated_at:new Date().toISOString()};
  try{await saveManualPushSlots(slots);toast(action==='now'?'ഇപ്പോൾ അയയ്ക്കാനുള്ള അഭ്യർത്ഥന ചേർത്തു. ഒരു മിനിറ്റിനുള്ളിൽ അയയ്ക്കൽ ആരംഭിക്കും.':'Push ഷെഡ്യൂൾ ചെയ്തു.');aRender()}
  catch(error){alert('Push ക്രമീകരണം സേവ് ചെയ്യാനായില്ല: '+(error.message||error))}
};
window.cancelManualPushSlot=async index=>{
  if(!confirm('ഈ Push ഷെഡ്യൂൾ റദ്ദാക്കണോ?'))return;
  const slots=parseManualPushSlots(A.set.manual_push_slots);
  slots[index]={...slots[index],scheduled_at:null,status:'cancelled',updated_at:new Date().toISOString()};
  try{await saveManualPushSlots(slots);toast('Push ഷെഡ്യൂൾ റദ്ദാക്കി.');aRender()}
  catch(error){alert('റദ്ദാക്കാനായില്ല: '+(error.message||error))}
};
window.previewManualPushSlot=index=>{
  const s=parseManualPushSlots(A.set.manual_push_slots)[index];
  alert([s.title||'PUNNUKARAN 24×7',s.body||'സന്ദേശം നൽകിയിട്ടില്ല'].join('\n\n'));
};

function eventAdminPanel(){
 if(A.eventEdit)return eventAdminForm(A.eventEdit);
 const rows=A.events||[];
 return '<p class="upd">ഓരോ ആഘോഷത്തിന്റെയും തീയതികൾ, പശ്ചാത്തലം, പ്രസിദ്ധീകരണം എന്നിവ നിയന്ത്രിക്കുക. ഇത് സാധാരണ സൈറ്റ് തീം മാറ്റില്ല.</p><div class="btns"><button class="btn" onclick="newEvent()">➕ പുതിയ ആഘോഷം</button></div>'+
 (rows.map(ev=>'<div class="row"><b>'+esc(ev.title)+'</b><small>'+esc(ev.edition_label||'')+' · '+ev.year+' · '+esc(ev.venue)+'</small><small>'+fdate(ev.starts_at)+' – '+fdate(ev.ends_at)+'</small><div class="acts"><button class="btn alt sm" onclick="editEvent(\''+ev.id+'\')">തിരുത്തുക</button><button class="btn alt sm" onclick="toggleEvent(\''+ev.id+'\')">'+(ev.status==='published'?'മറയ്ക്കുക':'പ്രസിദ്ധീകരിക്കുക')+'</button></div></div>').join('')||'<p class="empty">ആഘോഷങ്ങളൊന്നും ചേർത്തിട്ടില്ല.</p>');
}
function eventDateInput(v){if(!v)return '';const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
window.newEvent=()=>{A.eventEdit={id:null,slug:'',title:'',edition_label:'',year:2027,venue:'',starts_at:'',ends_at:'',history:'',summary:'',background_url:'',theme:{enabled:true,style:'2d-mosque',primary:'#5b1024',accent:'#d8b65b',surface:'#fff8e9'},status:'draft',show_on_home:true};aRender()};
window.editEvent=id=>{A.eventEdit=A.events.find(x=>x.id===id)||null;aRender()};
window.cancelEventEdit=()=>{A.eventEdit=null;aRender()};
window.toggleEvent=async id=>{const ev=A.events.find(x=>x.id===id);if(!ev)return;const {error}=await sb.from('events').update({status:ev.status==='published'?'draft':'published',updated_at:new Date().toISOString()}).eq('id',id);if(error)return alert(error.message);await aLoad();toast('ആഘോഷ നില മാറ്റി');aRender()};
window.saveEvent=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget),id=String(f.get('id')||'').trim()||null;
 const starts=new Date(String(f.get('starts_at')||'')),ends=new Date(String(f.get('ends_at')||''));
 const slug=String(f.get('slug')||'').trim(),title=String(f.get('title')||'').trim(),venue=String(f.get('venue')||'').trim();
 if(!title||!venue||!/^[a-z0-9-]{3,100}$/.test(slug)||!Number.isFinite(starts.getTime())||!Number.isFinite(ends.getTime())||ends<=starts)return alert('പേര്, സ്ഥലം, URL പേര്, ആരംഭവും അവസാനവും ശരിയായി നൽകുക.');
 const row={slug,title,edition_label:String(f.get('edition_label')||'').trim(),year:Number(f.get('year')||2027),venue,starts_at:starts.toISOString(),ends_at:ends.toISOString(),timezone:'Asia/Kolkata',history:String(f.get('history')||'').trim(),summary:String(f.get('summary')||'').trim(),background_url:String(f.get('background_url')||'').trim()||null,theme:{enabled:!!f.get('theme_enabled'),style:'2d-mosque',primary:f.get('theme_primary')||'#5b1024',accent:f.get('theme_accent')||'#d8b65b',surface:'#fff8e9'},status:String(f.get('status')||'draft'),show_on_home:!!f.get('show_on_home'),updated_at:new Date().toISOString()};
 const result=id?await sb.from('events').update(row).eq('id',id):await sb.from('events').insert(row);
 if(result.error)return alert('സേവ് ചെയ്യാനായില്ല: '+result.error.message);
 A.eventEdit=null;await aLoad();toast('ആഘോഷം സേവ് ചെയ്തു');aRender();
};
function eventAdminForm(ev){
 const e=ev||{};
 return '<section><h3>'+(e.id?'ആഘോഷം തിരുത്തുക':'പുതിയ ആഘോഷം')+'</h3><form class="f" onsubmit="saveEvent(event)"><input type="hidden" name="id" value="'+esc(e.id||'')+'"><label>ആഘോഷത്തിന്റെ പേര്<input name="title" required value="'+esc(e.title||'')+'"></label><label>URL പേര്<input name="slug" required pattern="[a-z0-9-]{3,100}" value="'+esc(e.slug||'edakkazhiyur-chandanakkudam-nercha-2027')+'"></label><div class="pk-event-admin-grid"><label>വർഷം<input type="number" name="year" value="'+esc(e.year||2027)+'"></label><label>പതിപ്പ്<input name="edition_label" value="'+esc(e.edition_label||'')+'"></label></div><label>സ്ഥലം<input name="venue" required value="'+esc(e.venue||'')+'"></label><div class="pk-event-admin-grid"><label>ആരംഭം (ഇന്ത്യൻ സമയം)<input type="datetime-local" name="starts_at" required value="'+eventDateInput(e.starts_at)+'"></label><label>അവസാനം (ഇന്ത്യൻ സമയം)<input type="datetime-local" name="ends_at" required value="'+eventDateInput(e.ends_at)+'"></label></div><label>ചരിത്രം / സ്മരണ<textarea name="history" rows="4">'+esc(e.history||'')+'</textarea></label><label>ചുരുക്ക വിവരണം<textarea name="summary" rows="3">'+esc(e.summary||'')+'</textarea></label><label>പശ്ചാത്തല ചിത്ര URL<input name="background_url" type="url" value="'+esc(e.background_url||'')+'"></label><p class="admin-hint">ഓരോ ആഘോഷത്തിനും അനുയോജ്യമായ നിറങ്ങൾ തിരഞ്ഞെടുക്കുക. എടക്കഴിയൂർ നേർച്ചയ്ക്ക് ഇസ്ലാമിക് പച്ചയും ഗോൾഡും സജ്ജമാക്കിയിട്ടുണ്ട്.</p><div class="pk-event-admin-grid"><label>പ്രധാന നിറം<input type="color" name="theme_primary" value="'+esc(e.theme?.primary||'#5b1024')+'"></label><label>ഗോൾഡ് നിറം<input type="color" name="theme_accent" value="'+esc(e.theme?.accent||'#d8b65b')+'"></label></div><label><input type="checkbox" name="theme_enabled" '+(e.theme?.enabled===false?'':'checked')+'> പ്രത്യേക 2D തീം ഓൺ</label><label><input type="checkbox" name="show_on_home" '+(e.show_on_home===false?'':'checked')+'> ഹോം പേജിൽ കാണിക്കുക</label><label>നില<select name="status"><option value="draft" '+(e.status==='draft'?'selected':'')+'>ഡ്രാഫ്റ്റ്</option><option value="published" '+(e.status==='published'?'selected':'')+'>പ്രസിദ്ധീകരിക്കുക</option><option value="archived" '+(e.status==='archived'?'selected':'')+'>ആർക്കൈവ്</option></select></label><div class="acts"><button class="btn">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="cancelEventEdit()">റദ്ദാക്കുക</button></div></form></section>';
}

function aRender(){
  const pend=A.items.filter(i=>i.status=='pending').length;
  const tabs=[['reports','📊 സമഗ്ര റിപ്പോർട്ട്'],['pending',`⏳ പുതിയവ (${pend})`],['items','📋 വിവരങ്ങൾ'],['festival','🎉 ആഘോഷങ്ങൾ'],['cats','🗂️ വിഭാഗങ്ങൾ'],['msgs',`✉️ സന്ദേശങ്ങൾ / അഭ്യർത്ഥനകൾ (${A.msgs.length})`],['poll','🗳️ Poll & Engagement'],['sitecontrols','🛠️ സൈറ്റ് നിയന്ത്രണം'],['push','🔔 Push Notifications'],['set','⚙️ സെറ്റിംഗ്സ്'],['homeslider','🖼️ ഹോം സ്ലൈഡർ'],['backup','💾 ബാക്കപ്പുകൾ'],['latestInfo','📰 പുതിയ വിവരങ്ങൾ'],['appOnly','📱 ആപ്പ് ഇന്റർഫേസ്']];
  let b='';
  if(A.eventEdit)b=eventAdminForm(A.eventEdit);
  else if(A.edit)b=A.edit.type=='item'?itemForm(A.edit.row):catForm(A.edit.row);
  else if(A.tab=='reports'){
    const months=Array.from({length:24},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-11+i);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')});
    const monthKey=A.reportMonth||months[months.length-1],[yy,mm]=monthKey.split('-').map(Number),from=new Date(yy,mm-1,1),to=new Date(yy,mm,1);
    const inMonth=v=>{const d=new Date(v);return !Number.isNaN(d.getTime())&&d>=from&&d<to};
    const searches=(A.analytics?.search||[]).filter(x=>inMonth(x.created_at||x.event_day)),views=(A.analytics?.views||[]).filter(x=>inMonth(x.viewed_at)),audit=(A.analytics?.audit||[]).filter(x=>x.action!=='baseline'&&inMonth(x.created_at));
    const activeIds=new Set([...searches,...views].map(x=>x.visitor_id).filter(Boolean)),byCat={};
    searches.forEach(x=>{const name=CM[x.category_id]?.name||'മറ്റ് വിഭാഗം';byCat[name]=(byCat[name]||0)+1});
    const topCats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]).slice(0,7),totalCat=topCats.reduce((n,x)=>n+x[1],0),colors=['#8b1e3f','#d5a83d','#294568','#a85c72','#6c829b','#c18a42','#8b9b75'];
    let angle=0;const stops=topCats.map((x,i)=>{const a=angle;angle+=totalCat?x[1]/totalCat*360:0;return colors[i%colors.length]+' '+a+'deg '+angle+'deg'}).join(',');
    const devices=A.devices||[],devicesInMonth=devices.filter(x=>inMonth(x.created_at)),devicesSeenInMonth=devices.filter(x=>inMonth(x.last_seen_at||x.updated_at));
    const deviceGroups={};devices.forEach(x=>{const brand=(x.device_manufacturer||'മറ്റ് / പഴയ ഡിവൈസ്').trim(),model=(x.device_model||'മോഡൽ ലഭ്യമല്ല').trim(),key=brand+' · '+model;deviceGroups[key]=(deviceGroups[key]||0)+1});
    const deviceTop=Object.entries(deviceGroups).sort((a,b)=>b[1]-a[1]).slice(0,8);
    const deviceRows=devices.slice(0,12).map(x=>'<div class="ar-audit"><div><b>'+esc([x.device_manufacturer,x.device_model].filter(Boolean).join(' ')||'ഡിവൈസ് വിവരങ്ങൾ ലഭ്യമല്ല')+'</b><small>'+esc([x.android_release?'Android '+x.android_release+(x.android_sdk?' (SDK '+x.android_sdk+')':''):null,x.app_version?'App '+x.app_version+(x.app_version_code?' ('+x.app_version_code+')':''):null,x.package_id,'രജിസ്റ്റർ: '+(x.created_at?new Date(x.created_at).toLocaleDateString('ml-IN'):'ലഭ്യമല്ല'),'Install: '+(x.first_install_time?new Date(x.first_install_time).toLocaleDateString('ml-IN'):'ലഭ്യമല്ല')].filter(Boolean).join(' · '))+'</small></div><span class="ar-pill">'+esc(x.last_seen_at?new Date(x.last_seen_at).toLocaleDateString('ml-IN'):'Last seen ലഭ്യമല്ല')+'</span></div>').join('');
    const deviceReportRows=devices.slice(0,50).map(x=>'<tr><td>'+esc([x.device_manufacturer,x.device_model].filter(Boolean).join(' ')||'വിവരമില്ല')+'</td><td>'+esc([x.android_release?'Android '+x.android_release+' / SDK '+(x.android_sdk||'—'):null,x.app_version?'App '+x.app_version+' / '+(x.app_version_code||'—'):null].filter(Boolean).join(' · ')||'വിവരമില്ല')+'</td><td>'+esc(x.created_at?new Date(x.created_at).toLocaleDateString('ml-IN'):'—')+'</td><td>'+esc(x.last_seen_at?new Date(x.last_seen_at).toLocaleDateString('ml-IN'):'—')+'</td></tr>').join('');
    const monthLabel=MONTHS[mm-1]+' '+yy,fmt=n=>Number(n||0).toLocaleString('ml-IN');
    const auditLabel=x=>({create:'പുതുതായി ചേർത്തു',update:'തിരുത്തി',delete:'നീക്കി'})[x.action]||x.action,entityLabel=x=>({categories:'വിഭാഗം',items:'വിവരം',category:'വിഭാഗം',item:'വിവരം'})[x.entity_type]||x.entity_type;
    const topList=topCats.length?topCats.map(([name,count],i)=>'<div class="ar-legend"><i style="background:'+colors[i%colors.length]+'"></i><span>'+esc(name)+'</span><b>'+fmt(count)+'</b></div>').join(''):'<p class="admin-hint">ഈ മാസത്തിൽ വിഭാഗം തിരിച്ചുള്ള തിരച്ചിൽ രേഖകളില്ല.</p>',recent=audit.slice(0,8);
    b='<style>.ar-wrap{display:grid;gap:14px;color:#172943}.ar-hero{padding:20px;border-radius:20px;background:linear-gradient(125deg,#54152d,#8b1e3f 60%,#a94a58);color:#fff;box-shadow:0 10px 26px #54152d22}.ar-hero h2{margin:0;font-size:1.35rem}.ar-hero p{margin:5px 0 0;color:#f9e8d5;font-size:.84rem}.ar-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.ar-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ar-controls select{min-height:42px;padding:8px 12px;border:1px solid #d6b45e;border-radius:11px;background:#fff;color:#172943;font-weight:700}.ar-download{border:0;border-radius:11px;padding:11px 15px;background:#d6b45e;color:#32101e;font-weight:850;cursor:pointer}.ar-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.ar-stat{padding:15px;border:1px solid #eadfca;border-radius:15px;background:linear-gradient(145deg,#fff,#fbf7ef);box-shadow:0 5px 15px #1729430b;min-width:0}.ar-stat small{display:block;color:#687487;font-size:.76rem}.ar-stat strong{display:block;margin-top:5px;font-size:1.55rem;color:#761d3b;line-height:1.2}.ar-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ar-panel{padding:17px;border:1px solid #e5dccb;border-radius:17px;background:#fff;box-shadow:0 5px 18px #1729430a;min-width:0}.ar-panel h3{margin:0 0 4px;font-size:1rem;color:#542039}.ar-muted{color:#788293;font-size:.76rem}.ar-chartrow{display:flex;align-items:center;gap:18px;margin-top:14px}.ar-donut{width:154px;height:154px;flex:0 0 154px;border-radius:50%;position:relative;display:grid;place-items:center}.ar-donut:after{content:"";position:absolute;width:94px;height:94px;border-radius:50%;background:#fff}.ar-donut b{z-index:1;text-align:center;font-size:1.1rem;color:#542039}.ar-legendlist{display:grid;gap:8px;min-width:0;flex:1}.ar-legend{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:7px;align-items:center;font-size:.78rem}.ar-legend i{width:9px;height:9px;border-radius:50%}.ar-legend span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ar-bars{display:grid;gap:11px;margin-top:15px}.ar-barhead{display:flex;justify-content:space-between;gap:8px;font-size:.8rem}.ar-track{height:9px;border-radius:20px;background:#f0edf0;overflow:hidden;margin-top:5px}.ar-track i{display:block;height:100%;border-radius:20px;background:linear-gradient(90deg,#8b1e3f,#d6b45e)}.ar-audit{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #f0ebdf;font-size:.82rem}.ar-audit:last-child{border-bottom:0}.ar-audit small{display:block;color:#7a8492}.ar-pill{padding:4px 8px;border-radius:20px;background:#f8f0df;color:#79551a;font-size:.7rem;font-weight:800;white-space:nowrap}.ar-foot{padding:12px 14px;border-radius:13px;background:#f5f1e8;color:#687487;font-size:.75rem;line-height:1.55}@media(max-width:650px){.ar-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ar-panels{grid-template-columns:1fr}.ar-chartrow{gap:12px}.ar-donut{width:124px;height:124px;flex-basis:124px}.ar-donut:after{width:76px;height:76px}.ar-stat{padding:12px}.ar-stat strong{font-size:1.3rem}}@media(max-width:360px){.ar-chartrow{flex-direction:column;align-items:flex-start}.ar-legendlist{width:100%}}</style>'+
      '<div class="ar-wrap"><section class="ar-hero"><div class="ar-head"><div><h2>📊 PUNNUKARAN Analytics</h2><p>പ്രവർത്തനങ്ങളുടെ മാസാന്ത സമഗ്ര റിപ്പോർട്ട്</p></div><div class="ar-controls"><select aria-label="റിപ്പോർട്ട് മാസം" onchange="A.reportMonth=this.value;aRender()">'+months.map(m=>{const [y,n]=m.split('-').map(Number);return '<option value="'+m+'" '+(m===monthKey?'selected':'')+'>'+MONTHS[n-1]+' '+y+'</option>'}).join('')+'</select><button class="ar-download" onclick="downloadMonthlyReport(\''+monthKey+'\')">⬇ PDF ഡൗൺലോഡ്</button></div></div></section>'+
      '<div class="ar-grid"><div class="ar-stat"><small>തിരച്ചിലുകൾ</small><strong>'+fmt(searches.length)+'</strong></div><div class="ar-stat"><small>വിവരങ്ങൾ തുറന്നത്</small><strong>'+fmt(views.length)+'</strong></div><div class="ar-stat"><small>സജീവ സന്ദർശകർ*</small><strong>'+fmt(activeIds.size)+'</strong></div><div class="ar-stat"><small>Admin മാറ്റങ്ങൾ</small><strong>'+fmt(audit.length)+'</strong></div><div class="ar-stat"><small>പുതിയതായി ചേർത്തത്</small><strong>'+fmt(audit.filter(x=>x.action==='create').length)+'</strong></div><div class="ar-stat"><small>തിരുത്തൽ / നീക്കം</small><strong>'+fmt(audit.filter(x=>x.action==='update'||x.action==='delete').length)+'</strong></div></div>'+
      '<div class="ar-grid"><div class="ar-stat"><small>രജിസ്റ്റർ ചെയ്ത ഡിവൈസുകൾ</small><strong>'+fmt(devices.length)+'</strong></div><div class="ar-stat"><small>ഈ മാസത്തെ പുതിയ രജിസ്ട്രേഷൻ</small><strong>'+fmt(devicesInMonth.length)+'</strong></div><div class="ar-stat"><small>ഈ മാസം സജീവമായ ഡിവൈസുകൾ</small><strong>'+fmt(devicesSeenInMonth.length)+'</strong></div></div>'+
      '<div class="ar-panels"><section class="ar-panel"><h3>🥧 വിഭാഗം തിരിച്ചുള്ള തിരച്ചിൽ</h3><div class="ar-muted">'+monthLabel+' · രേഖപ്പെടുത്തിയ category ID</div><div class="ar-chartrow"><div class="ar-donut" style="background:conic-gradient('+(stops||'#e8e2d8 0deg 360deg')+')"><b>'+fmt(totalCat)+'<small style="display:block;font-size:.62rem;font-weight:500">തിരച്ചിലുകൾ</small></b></div><div class="ar-legendlist">'+topList+'</div></div></section>'+
      '<section class="ar-panel"><h3>📈 പ്രവർത്തനങ്ങളുടെ താരതമ്യം</h3><div class="ar-muted">'+monthLabel+'</div><div class="ar-bars">'+[['തിരച്ചിലുകൾ',searches.length],['വിവരങ്ങൾ തുറന്നത്',views.length],['Admin മാറ്റങ്ങൾ',audit.length]].map(x=>'<div><div class="ar-barhead"><span>'+x[0]+'</span><b>'+fmt(x[1])+'</b></div><div class="ar-track"><i style="width:'+Math.round(x[1]/Math.max(1,searches.length,views.length,audit.length)*100)+'%"></i></div></div>').join('')+'</div></section></div>'+
      '<div class="ar-panels"><section class="ar-panel"><h3>📱 രജിസ്റ്റർ ചെയ്ത ഡിവൈസുകൾ</h3><div class="ar-muted">FCM Token സ്വകാര്യമായി സൂക്ഷിക്കുന്നു; ഇവിടെ കാണിക്കുന്നില്ല.</div><div class="ar-bars">'+(deviceTop.length?deviceTop.map(x=>'<div><div class="ar-barhead"><span>'+esc(x[0])+'</span><b>'+fmt(x[1])+'</b></div><div class="ar-track"><i style="width:'+Math.round(x[1]/Math.max(1,devices.length)*100)+'%"></i></div></div>').join(''):'<p class="ar-muted">ഡിവൈസ് രജിസ്ട്രേഷൻ രേഖകളില്ല.</p>')+'</div><h3 style="margin-top:18px">ഏറ്റവും അടുത്തിടെ ഉപയോഗിച്ചവ</h3>'+(deviceRows||'<p class="ar-muted">ഡിവൈസ് വിവരങ്ങളില്ല.</p>')+'</section>'+
      '<section class="ar-panel"><h3>🗂️ ഡയറക്ടറി നില</h3><div class="ar-muted">ഇപ്പോൾ നിലവിലുള്ള കണക്കുകൾ · '+monthLabel+' snapshot അല്ല</div><div class="ar-bars">'+[['ആകെ വിഭാഗങ്ങൾ',A.cats.length],['പ്രസിദ്ധീകരിച്ച വിവരങ്ങൾ',A.items.filter(x=>x.status==='published'&&!x.hidden).length],['പരിശോധന കാത്തിരിക്കുന്നത്',A.items.filter(x=>x.status==='pending').length],['മറച്ച വിവരങ്ങൾ',A.items.filter(x=>x.hidden).length]].map(x=>'<div class="ar-audit"><b>'+x[0]+'</b><strong>'+fmt(x[1])+'</strong></div>').join('')+'</div></section>'+
      '<section class="ar-panel"><h3>🧾 ഈ മാസത്തെ Admin ചരിത്രം</h3>'+(recent.length?recent.map(x=>'<div class="ar-audit"><div><b>'+esc(entityLabel(x))+' #'+esc(x.entity_id||'—')+'</b><small>'+esc(new Date(x.created_at).toLocaleString('ml-IN'))+'</small></div><span class="ar-pill">'+esc(auditLabel(x))+'</span></div>').join(''):'<p class="ar-muted">ഈ മാസത്തിൽ രേഖപ്പെടുത്തിയ മാറ്റങ്ങളില്ല.</p>')+'</section></div>'+
      '<div class="ar-foot">* സജീവ സന്ദർശകർ: visitor ID ലഭ്യമായ തിരച്ചിൽ / view രേഖകളുടെ unique എണ്ണം മാത്രം. കൃത്യമായ search words, device model, no-result searches എന്നിവ നിലവിലെ tracking-ൽ ലഭ്യമല്ല. പഴയ രേഖകൾ പൂർണ്ണമായിരിക്കണമെന്നില്ല.</div></div>';
    window.downloadMonthlyReport=month=>{
      const [y,m]=month.split('-').map(Number),labelMonth=MONTHS[m-1]+' '+y;
      const rows=[['മാസം',labelMonth],['തിരച്ചിലുകൾ',searches.length],['വിവരങ്ങൾ തുറന്നത്',views.length],['സജീവ സന്ദർശകർ (visitor ID ലഭ്യമായത്)',activeIds.size],['Admin മാറ്റങ്ങൾ',audit.length],['പുതിയതായി ചേർത്തത്',audit.filter(x=>x.action==='create').length],['തിരുത്തിയത്',audit.filter(x=>x.action==='update').length],['നീക്കിയത്',audit.filter(x=>x.action==='delete').length],['ആകെ വിഭാഗങ്ങൾ (നിലവിൽ)',A.cats.length],['പ്രസിദ്ധീകരിച്ച വിവരങ്ങൾ (നിലവിൽ)',A.items.filter(x=>x.status==='published'&&!x.hidden).length],['രജിസ്റ്റർ ചെയ്ത ഡിവൈസുകൾ (ആകെ)',devices.length],['ഈ മാസം പുതിയ ഡിവൈസ് രജിസ്ട്രേഷൻ',devicesInMonth.length],['ഈ മാസം സജീവ ഡിവൈസുകൾ',devicesSeenInMonth.length]];
      const html='<!doctype html><html lang="ml"><meta charset="utf-8"><title>PUNNUKARAN - '+labelMonth+' Report</title><style>@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans Malayalam",sans-serif;color:#172943;margin:0;background:#fff}.head{padding:25px;border-radius:16px;background:linear-gradient(120deg,#54152d,#8b1e3f);color:#fff}.head h1{margin:0;font-size:25px}.head p{margin:7px 0 0;color:#f7e5c8}.sub{margin:22px 0 12px;color:#7d2441;font-size:17px}.cards{display:grid;grid-template-columns:1fr 1fr;gap:10px}.card{border:1px solid #eadfca;border-radius:12px;padding:14px}.card small{display:block;color:#687487}.card b{display:block;font-size:24px;color:#7b1d3d;margin-top:5px}.table{width:100%;border-collapse:collapse;margin-top:12px}.table td{padding:10px;border-bottom:1px solid #e9e3d8}.table td:last-child{text-align:right;font-weight:bold}.note{margin-top:22px;padding:12px;background:#f5f1e8;border-radius:10px;font-size:11px;color:#687487}.foot{margin-top:25px;border-top:2px solid #d6b45e;padding-top:10px;color:#7c8490;font-size:10px}</style><body><div class="head"><h1>PUNNUKARAN 24×7</h1><p>മാസാന്ത പ്രവർത്തന റിപ്പോർട്ട് · '+labelMonth+'</p></div><h2 class="sub">പ്രധാന കണക്കുകൾ</h2><div class="cards">'+rows.slice(1,7).map(x=>'<div class="card"><small>'+x[0]+'</small><b>'+Number(x[1]).toLocaleString('en-IN')+'</b></div>').join('')+'</div><h2 class="sub">വിശദമായ കണക്കുകൾ</h2><table class="table">'+rows.map(x=>'<tr><td>'+x[0]+'</td><td>'+String(x[1])+'</td></tr>').join('')+'</table><h2 class="sub">ഡിവൈസ് വിശദാംശങ്ങൾ</h2><table class="table">'+(deviceTop.length?deviceTop.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+Number(x[1]).toLocaleString('en-IN')+'</td></tr>').join(''):'<tr><td colspan="2">ഡിവൈസ് രേഖകളില്ല</td></tr>')+'</table><table class="table"><tr><td><b>ഡിവൈസ്</b></td><td><b>OS / App</b></td><td><b>രജിസ്ട്രേഷൻ</b></td><td><b>അവസാന ഉപയോഗം</b></td></tr>'+(deviceReportRows||'<tr><td colspan="4">ഡിവൈസ് രേഖകളില്ല</td></tr>')+'</table><p class="note">സുരക്ഷയ്ക്കായി FCM Token റിപ്പോർട്ടിൽ ഉൾപ്പെടുത്തിയിട്ടില്ല. പട്ടികയിലെ ഡിവൈസ് വിവരങ്ങൾ ലഭ്യമായ രജിസ്ട്രേഷനുകളിൽ നിന്നുള്ളതാണ്; പഴയ രജിസ്ട്രേഷനുകൾക്ക് ചില വിവരങ്ങൾ ലഭ്യമല്ല.</p><h2 class="sub">കൂടുതൽ തിരഞ്ഞ വിഭാഗങ്ങൾ</h2><table class="table">'+(topCats.length?topCats.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+Number(x[1]).toLocaleString('en-IN')+'</td></tr>').join(''):'<tr><td colspan="2">രേഖകളില്ല</td></tr>')+'</table><div class="note">ഈ റിപ്പോർട്ട് ലഭ്യമായ ഡാറ്റാബേസ് രേഖകളെ അടിസ്ഥാനമാക്കിയുള്ളതാണ്. സജീവ സന്ദർശകർ visitor ID ലഭ്യമായ രേഖകൾ മാത്രം. കൃത്യമായ തിരച്ചിൽ വാക്കുകൾ നിലവിലെ tracking-ൽ ലഭ്യമല്ല. ഡിവൈസ് മോഡൽ, Android, App Version വിവരങ്ങൾ ലഭ്യമായ രജിസ്ട്രേഷനുകൾക്ക് മാത്രമേ കാണൂ. ചരിത്രപരമായ പൂർണ്ണത ഉറപ്പില്ലാത്ത ഡാറ്റയെ സമ്പൂർണ്ണമെന്ന് കരുതരുത്.</div><div class="foot">PUNNUKARAN Digital Directory · '+new Date().toLocaleString('ml-IN')+'</div><script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>';
      const w=window.open('','_blank');if(!w){alert('PDF തയ്യാറാക്കാൻ പുതിയ വിൻഡോ അനുവദിക്കുക.');return}w.document.open();w.document.write(html);w.document.close();
    };
  }
  else if(A.tab=='pending'){const l=A.items.filter(i=>i.status=='pending');b=l.length?l.map(i=>`<div class="row"><b>${esc(i.title)}</b><br><small>${esc(label(i.category_id))}${i.place?' · '+esc(i.place):''}${i.phone?' · '+esc(i.phone):''}</small>${i.subtitle?`<div>${esc(i.subtitle)}</div>`:''}${i.body?`<div class="body" style="margin:4px 0">${esc(i.body)}</div>`:''}${i.image_url?`<img src="${esc(i.image_url)}" style="max-width:120px;border-radius:8px">`:''}<div class="acts"><button class="btn sm" onclick="setStatus(${i.id},'published')">✅ അംഗീകരിക്കുക</button><button class="btn alt sm" onclick="editItem(${i.id})">തിരുത്തുക / സ്ഥലം മാറ്റുക</button><button class="btn del sm" onclick="delItem(${i.id})">നിരസിക്കുക</button></div></div>`).join(''):'<p class="empty">പരിശോധിക്കാൻ പുതിയ വിവരങ്ങളൊന്നുമില്ല.</p>'}
  else if(A.tab=='items'){
    const path=adminItemFilterPath(),selectedId=path.length?path[path.length-1]:0;
    const selectedCategory=selectedId?CM[selectedId]:null;
    const needsChild=!!selectedCategory&&childCategories(selectedId).length>0;
    const ready=!!selectedCategory&&!needsChild;
    const q=String(A.q||'').toLowerCase();
    let l=ready?A.items.filter(i=>i.status!=='pending'&&Number(i.category_id)===Number(selectedId)&&(!q||(String(i.title||'')+' '+String(i.place||'')+' '+String(label(i.category_id))).toLowerCase().includes(q))):[];
    b=`${adminItemFilterControls()}
    <div class="admin-item-toolbar"><div><b>${ready?esc(selectedCategory.name)+' — വിവരങ്ങൾ':'വിഭാഗം തിരഞ്ഞെടുക്കുക'}</b><small>${ready?l.length+' വിവരങ്ങൾ':'ആദ്യം പ്രധാന വിഭാഗവും ലഭ്യമെങ്കിൽ ഉപവിഭാഗവും തിരഞ്ഞെടുക്കുക.'}</small></div><button class="btn" ${ready?'':'disabled'} onclick="newItemForCategory(${selectedId})">➕ പുതിയ വിവരം</button></div>
    ${ready?`<div class="admin-item-search"><input type="search" placeholder="പേര് / സ്ഥലം തിരയുക" value="${esc(A.q||'')}" oninput="A.q=this.value;document.getElementById('admin-item-results').innerHTML=adminItemResults()"></div><div id="admin-item-results">${adminItemResults()}</div>`:''}`;
  }else if(A.tab=='festival'){
    b=eventAdminPanel();
  }else if(A.tab=='cats')b=`<div class="btns"><button class="btn" onclick="newCat(null)">➕ പുതിയ പ്രധാന വിഭാഗം</button></div><p class="admin-hint">പ്രധാന വിഭാഗവും ഉപവിഭാഗവും തിരഞ്ഞെടുക്കി പട്ടിക ചുരുക്കാം. പേരുപയോഗിച്ചുള്ള തിരച്ചിലും ലഭ്യമാണ്.</p>${adminCatFilterControls()}<input type="search" placeholder="വിഭാഗം / ഉപവിഭാഗം തിരയുക..." value="${esc(A.catQ)}" oninput="A.catQ=this.value;document.getElementById('admin-cat-results').innerHTML=adminCatRows()" style="width:100%;margin:8px 0 12px;min-height:46px"><div id="admin-cat-results">${adminCatRows()}</div>`;
  else if(A.tab=='msgs'){
    const isReport=m=>String(m.message||'').includes('വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്');
    const reports=A.msgs.filter(isReport), normal=A.msgs.filter(m=>!isReport(m));
    const list=(A.msgFilter==='reports'?reports:A.msgFilter==='normal'?normal:A.msgs).filter(m=>!A.msgQ||(String(m.name||'')+' '+String(m.phone||'')+' '+String(m.message||'')).toLowerCase().includes(A.msgQ.toLowerCase()));
    b=`<div class="msg-summary"><div><b>${A.msgs.length}</b><small>ആകെ സന്ദേശങ്ങൾ</small></div><div><b>${reports.length}</b><small>തെറ്റായ വിവരം റിപ്പോർട്ടുകൾ</small></div></div>
    <div class="msg-filters"><button class="btn sm ${A.msgFilter==='all'?'':'alt'}" onclick="A.msgFilter='all';aRender()">എല്ലാം (${A.msgs.length})</button><button class="btn sm ${A.msgFilter==='reports'?'':'alt'}" onclick="A.msgFilter='reports';aRender()">⚑ റിപ്പോർട്ടുകൾ (${reports.length})</button><button class="btn sm ${A.msgFilter==='normal'?'':'alt'}" onclick="A.msgFilter='normal';aRender()">സാധാരണ സന്ദേശങ്ങൾ (${normal.length})</button></div>
    <input class="msg-search" type="search" placeholder="പേര് / ഫോൺ / സന്ദേശം തിരയുക" value="${esc(A.msgQ)}" oninput="A.msgQ=this.value;aRender()">
    ${list.map(m=>{const request=parseContributionMessage(m),report=isReport(m);const decision=report?((String(m.message||'').match(/\n\nPK_REPORT_REVIEW:(remove|keep)$/)||[])[1]||''):'';const messageText=String(m.message||'').replace(/\n\nPK_REPORT_REVIEW:(remove|keep)$/,'');const controls=request?`<div class="acts"><button class="btn sm" onclick="reviewContribution(${m.id},true)">✓ അംഗീകരിക്കുക</button><button class="btn del sm" onclick="reviewContribution(${m.id},false)">നിരസിക്കുക</button></div>`:report?(decision?`<span class="badge">${decision==='remove'?'എല്ലായിടത്തുനിന്നും സ്ഥിരമായി നീക്കി':'നീക്കം വേണ്ടെന്ന് തീരുമാനിച്ചു'}</span>`:`<div class="acts"><button class="btn del sm" onclick="reviewItemReport(${m.id},'remove')">🗑️ നീക്കം ചെയ്യുക</button><button class="btn sm" onclick="reviewItemReport(${m.id},'keep')">✓ നീക്കം ചെയ്യേണ്ട</button></div>`):`<button class="btn del sm" onclick="delMsg(${m.id})">നീക്കുക</button>`;return `<div class="row msg-row"><div class="msg-head"><b>${esc(m.name||'പേര് നൽകിയിട്ടില്ല')}</b>${request?'<span class="badge">വിവര '+(request.type==='update'?'തിരുത്തൽ':'നീക്കം')+' അഭ്യർത്ഥന</span>':report?'<span class="badge r">തെറ്റായ വിവരം റിപ്പോർട്ട്</span>':''}</div>${m.phone?`<a href="tel:${digits(m.phone)}">${esc(m.phone)}</a>`:''}<br><small>${fdate(m.created_at)}</small><div class="body msg-body">${request?contributionAdminDetails(request):esc(messageText)}</div>${controls}</div>`}).join('')||'<p class="empty">ഈ വിഭാഗത്തിൽ സന്ദേശങ്ങളില്ല.</p>'}
    <p class="upd">ഏറ്റവും പുതിയ 50 സന്ദേശങ്ങളാണ് ഇപ്പോൾ കാണിക്കുന്നത്.</p>`;
  }
  else if(A.tab=='poll'){
    const p=A.pollEdit||{};
    const startValue=pollDateTimeInput(p.starts_at||new Date(Date.now()+60000).toISOString());
    const endValue=pollDateTimeInput(p.ends_at||new Date(Date.now()+24*60*60*1000).toISOString());
    const statusName={draft:'ഡ്രാഫ്റ്റ്',scheduled:'ഷെഡ്യൂൾ ചെയ്തു',active:'സജീവം',paused:'താൽക്കാലികമായി നിർത്തി',ended:'അവസാനിച്ചു',cancelled:'റദ്ദാക്കി'};
    const pollCards=A.polls.map(item=>{
      const rows=A.pollResults[item.id];
      const total=rows?rows.reduce((n,x)=>n+Number(x.votes_count||0),0):0;
      const resultHtml=rows?'<div style="margin-top:12px;padding:12px;border-radius:12px;background:#f8f4e9">'+(item.options||[]).map((option,index)=>{const count=Number(rows.find(x=>Number(x.option_index)===index)?.votes_count||0),pct=total?Math.round(count/total*100):0;return '<div style="margin:9px 0"><div style="display:flex;justify-content:space-between;gap:8px"><b>'+esc(option)+'</b><b>'+pct+'% · '+count+'</b></div><div style="height:8px;background:#e5e7eb;border-radius:9px;overflow:hidden"><div style="height:8px;width:'+pct+'%;background:linear-gradient(90deg,#c49a3a,#f2d783);border-radius:9px"></div></div></div>'}).join('')+'<small>ആകെ വോട്ടുകൾ: '+total+'</small></div>':'';
      const comments=A.pollCommentsPoll===item.id?'<div style="margin-top:12px">'+(A.pollComments||[]).map(c=>'<div style="padding:10px;border-top:1px solid #e5e7eb"><b>'+esc(c.display_name)+'</b> · '+esc(c.place)+' <span class="badge">'+(c.status==='hidden'?'മറച്ചത്':'പ്രസിദ്ധീകരിച്ചത്')+'</span><p style="margin:5px 0">'+esc(c.body)+'</p><div class="acts">'+(c.status==='hidden'?'<button class="btn sm" onclick="setDailyPollCommentStatus(\''+c.id+'\',\'published\')">വീണ്ടും കാണിക്കുക</button>':'<button class="btn alt sm" onclick="setDailyPollCommentStatus(\''+c.id+'\',\'hidden\')">മറയ്ക്കുക</button>')+'<button class="btn del sm" onclick="deleteDailyPollComment(\''+c.id+'\')">Delete</button></div></div>').join('')||'<p class="admin-hint">ഇതുവരെ കമന്റുകളില്ല.</p>'+'</div>':'';
      const controls=(item.status==='active'?'<button class="btn alt sm" onclick="setDailyPollStatus(\''+item.id+'\',\'pause\')">Pause</button><button class="btn del sm" onclick="setDailyPollStatus(\''+item.id+'\',\'close\')">Close</button>':item.status==='paused'?'<button class="btn sm" onclick="setDailyPollStatus(\''+item.id+'\',\'resume\')">Resume</button>':'');
      const editable=['draft','scheduled','paused'].includes(item.status)?'<button class="btn alt sm" onclick="editDailyPoll(&quot;'+item.id+'&quot;)">Edit</button>':'';
      const remove='<button class="btn del sm" onclick="deleteDailyPoll(&quot;'+item.id+'&quot;)">Delete</button>';
      return '<article style="margin:12px 0;padding:15px;border:1px solid #d8b65b;border-radius:16px;background:linear-gradient(145deg,#fffdf7,#f5f0e4);box-shadow:0 5px 18px #0a1f4410"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><b style="color:#0a1f44">'+esc(item.question)+'</b><span class="badge">'+(statusName[item.status]||esc(item.status))+'</span></div><small>'+new Date(item.starts_at).toLocaleString('ml-IN')+' – '+new Date(item.ends_at).toLocaleString('ml-IN')+'</small><div class="acts" style="margin-top:10px"><button class="btn sm" onclick="loadDailyPollAdminResults(\''+item.id+'\')">ഫലം കാണുക</button><button class="btn alt sm" onclick="loadDailyPollComments(\''+item.id+'\')">കമന്റുകൾ</button>'+controls+editable+remove+'</div>'+resultHtml+comments+'</article>';
    }).join('')||'<p class="empty">ഇതുവരെ Poll സൃഷ്ടിച്ചിട്ടില്ല.</p>';
    b='<section class="row" style="border:1px solid #d8b65b!important;background:linear-gradient(135deg,#fffdf7,#f1ead8)!important;border-radius:16px"><h3 style="color:#0a1f44">🗳️ PUNNUKARAN Poll Studio</h3><p class="upd">ലളിതമായ നാട്ടുവിശേഷ / തമാശ Poll-ുകൾ. OTP അല്ലെങ്കിൽ Registration ആവശ്യമില്ല. ഓരോ ഡിവൈസിനും ഒരു Poll-ൽ ഒരു വോട്ട് എന്ന ലളിതമായ നിയന്ത്രണം. ഫലങ്ങൾ Admin-ൽ സൂക്ഷിക്കും.</p></section>'+
    '<section class="row" style="border:1px solid #d8b65b;border-radius:16px"><h3>'+(p.id?'Poll തിരുത്തുക':'പുതിയ Poll സൃഷ്ടിക്കുക')+'</h3><form class="f" onsubmit="saveDailyPoll(event)"><input type="hidden" name="id" value="'+esc(p.id||'')+'">'+F('Poll ചോദ്യം','question',p.question||'')+T('ഓപ്ഷനുകൾ (ഓരോ വരിയിലും ഒന്ന്)','options',(p.options||[]).join('\n'),5)+F('ആരംഭിക്കുന്ന തീയതിയും സമയവും','starts_at',startValue,'datetime-local','required')+F('അവസാനിക്കുന്ന തീയതിയും സമയവും','ends_at',endValue,'datetime-local','required')+C('Poll ആരംഭിക്കുമ്പോൾ Push Notification അയയ്ക്കുക','notification_enabled',p.notification_enabled!==false)+C('Poll-ൽ Comments അനുവദിക്കുക','comments_enabled',p.comments_enabled!==false)+'<div class="acts"><button class="btn" type="submit">Poll ഷെഡ്യൂൾ ചെയ്യുക</button><button class="btn alt" type="button" onclick="cancelDailyPollEdit()">റദ്ദാക്കുക</button></div><small class="admin-hint">2 മുതൽ 6 വരെ ഓപ്ഷനുകൾ. സമയം കഴിഞ്ഞാൽ Poll സ്വയം അവസാനിക്കും. പുതിയ Poll പ്രസിദ്ധീകരിക്കുമ്പോൾ സജീവമാകുന്ന സമയത്ത് ഒരു Push മാത്രം അയക്കും.</small></form></section>'+
    '<section class="row"><h3>Poll History & Results</h3>'+pollCards+'</section>';
  }
  else if(A.tab=='push'){
    const slots=parseManualPushSlots(A.set.manual_push_slots);
    const statusText=s=>s.status==='scheduled'?'ഷെഡ്യൂൾ ചെയ്തിട്ടുണ്ട്':s.status==='sending'?'അയച്ചുകൊണ്ടിരിക്കുന്നു':s.status==='sent'?'അയച്ചു':s.status==='failed'?'അയയ്ക്കൽ പരാജയപ്പെട്ടു':s.status==='cancelled'?'റദ്ദാക്കി':'ക്രമീകരിച്ചിട്ടില്ല';
    b=`<section class="row"><h3>🔔 മാനുവൽ Push Notifications</h3><p class="upd">നിലവിലുള്ള ഓട്ടോമാറ്റിക്, സ്ലൈഡർ, പോൾ, ആപ്പ് അപ്ഡേറ്റ് അറിയിപ്പുകൾ മാറ്റമില്ലാതെ തുടരും. താഴെയുള്ള 6 Push-കളും സ്വതന്ത്രമാണ്. ഓരോന്നിനും തലക്കെട്ട്, സന്ദേശം, തീയതി, സമയം വേർതിരിച്ച് നൽകാം. സമയം ഇന്ത്യൻ സമയം (IST) ആണ്. ഷെഡ്യൂൾ ചെയ്ത സമയത്ത് ഓരോ മിനിറ്റിലും പരിശോധിച്ച് അയയ്ക്കും.</p><div class="admin-hint">രജിസ്റ്റർ ചെയ്ത Android ഉപകരണങ്ങളിലേക്കാണ് അയയ്ക്കുക. അയച്ചാൽ ലഭിച്ച FCM അംഗീകാരത്തിന്റെ എണ്ണം കാണിക്കും; ഉപകരണത്തിൽ അറിയിപ്പ് പ്രത്യക്ഷപ്പെട്ടുവെന്നതിന് ഇത് ഉറപ്പല്ല.</div></section>
    ${slots.map((slot,k)=>`<section class="row manual-push-slot"><h3>Push ${k+1}</h3><span class="badge">${statusText(slot)}</span>${slot.sent_at?`<small class="admin-hint">അവസാനം: ${esc(new Date(slot.sent_at).toLocaleString('ml-IN',{timeZone:'Asia/Kolkata'}))} · അയച്ചത് ${Number(slot.sent_count||0)} · പരാജയം ${Number(slot.failed_count||0)}</small>`:''}
    <form class="f" onsubmit="saveManualPushSlot(event,${k})">
      <label>Notification Title<input name="title" maxlength="100" required value="${esc(slot.title||'')}" placeholder="PUNNUKARAN 24×7"></label>
      <label>Notification Message<textarea name="body" rows="3" maxlength="3500" required placeholder="അറിയിപ്പ് സന്ദേശം">${esc(slot.body||'')}</textarea></label>
      <label>അയയ്ക്കേണ്ട തീയതിയും സമയവും (IST)<input name="scheduled_at" type="datetime-local" value="${esc(indiaDateTimeInput(slot.scheduled_at))}"></label>
      <div class="acts"><button class="btn sm" type="submit" value="schedule">സമയം ഷെഡ്യൂൾ ചെയ്യുക</button><button class="btn alt sm" type="submit" value="now">ഇപ്പോൾ അയയ്ക്കുക</button><button class="btn alt sm" type="button" onclick="previewManualPushSlot(${k})">Preview</button><button class="btn del sm" type="button" onclick="cancelManualPushSlot(${k})" ${slot.status==='scheduled'?'':'disabled'}>ഷെഡ്യൂൾ റദ്ദാക്കുക</button></div>
    </form></section>`).join('')}`;
  }
  else if(A.tab=='appOnly'){
    const cfg=appOnlySettings();
    b=`<section class="row app-only-intro" style="border:1px solid #d8b65b!important;background:linear-gradient(135deg,#fffdf6,#f4f1e8)!important"><h3>📱 ആപ്പ് ഇന്റർഫേസ് ക്രമീകരണം</h3><p class="upd">Android App-ൽ ഏത് ഭാഗങ്ങൾ കാണിക്കണം എന്നത് ഇവിടെ നിയന്ത്രിക്കാം. Dynamic Slide-ൽ വെബ്സൈറ്റിലെ അതേ ഓട്ടോമാറ്റിക് വിവരങ്ങൾ ഉപയോഗിക്കും; എന്നാൽ സ്ലൈഡിന്റെ ഡിസൈൻ, ഡാറ്റ പ്രദർശനം, പുതുക്കൽ എന്നിവ Android Native Code-ലാണ് നിയന്ത്രിക്കുന്നത്. ഇവിടെ ഉള്ള App-only ക്രമീകരണങ്ങൾ വെബ്സൈറ്റിന്റെ ക്രമീകരണങ്ങളെയോ സ്ലൈഡ് ഡിസൈനെയോ മാറ്റില്ല. പുതിയ ലേഔട്ട്/ഡിസൈൻ മാറ്റങ്ങൾക്ക് പുതിയ ഒപ്പിട്ട APK അപ്ഡേറ്റ് ആവശ്യമാണ്.</p><span class="badge">വെബ് പോർട്ടലിൽ നിന്ന് വേർതിരിച്ചത്</span></section>
    <form class="f" onsubmit="saveAppOnlySettings(event)">
      <section class="row"><h3>ഹോം സ്ക്രീൻ ലേബൽ</h3>
        <p class="admin-hint">ആപ്പിന്റെ മുകളിൽ കാണുന്ന “Launching Soon” എഴുത്ത് ഇവിടെ നിന്ന് മാറ്റാം. OFF ആക്കുകയോ എഴുത്ത് ഒഴിവാക്കുകയോ ചെയ്താൽ ആപ്പിൽ കാണിക്കില്ല. മാറ്റങ്ങൾ APK അപ്ഡേറ്റ് ഇല്ലാതെ ആപ്പിൽ ലഭിക്കും.</p>
        ${C('Launching Soon ലേബൽ കാണിക്കുക','app_launching_soon_enabled',cfg.launchingSoonEnabled)}
        ${F('ലേബൽ ടെക്സ്റ്റ്','app_launching_soon_text',cfg.launchingSoonText)}
        ${T('കൂടുതൽ വിവരങ്ങൾ / ഉപവാചകം (ഐച്ഛികം)','app_launching_soon_info',cfg.launchingSoonInfo,2)}
        <small class="admin-hint">ഇവിടെ നൽകുന്ന അധിക വിവരവും ആപ്പിൽ ലേബലിന് താഴെ കാണിക്കും. ടെക്സ്റ്റ് മാറ്റിയാൽ താഴെയുള്ള അപ്ഡേറ്റ് ബട്ടൺ അമർത്തുക; APK അപ്ഡേറ്റ് വേണ്ട.</small>
        <div class="acts"><button type="button" class="btn sm" onclick="saveLaunchingSoonOnly()">ലേബൽ അപ്ഡേറ്റ് ചെയ്യുക</button><button type="button" class="btn del sm" onclick="clearAppLaunchingSoon()">ലേബൽ ഡിലീറ്റ് ചെയ്യുക</button></div>
      </section>
      <section class="row"><h3>ഇന്റർഫേസിൽ കാണിക്കേണ്ട ഭാഗങ്ങൾ</h3>
        ${C('ആപ്പിലെ ഹോം സ്ലൈഡർ കാണിക്കുക','app_home_slider',cfg.homeSlider)}
        ${C('Android App-ലെ ഓട്ടോമാറ്റിക് വിവര സ്ലൈഡ് കാണിക്കുക','app_dynamic_cards',cfg.dynamicCards)}
        <small class="admin-hint">ഇത് സ്ലൈഡ് കാണിക്കണോ വേണ്ടയോ എന്ന App-only നിയന്ത്രണം മാത്രമാണ്. വെബ്സൈറ്റിലെ അതേ വിവരങ്ങളാണ് ഉപയോഗിക്കുക; സ്ലൈഡിന്റെ രൂപവും പ്രവർത്തനവും Android Code-ൽ തന്നെ തുടരും.</small>
        ${C('ആപ്പിലെ സെർച്ച് സൗകര്യം കാണിക്കുക','app_search',cfg.search)}
        ${C('ആപ്പിലെ നാവിഗേഷൻ മെനു കാണിക്കുക','app_bottom_nav',cfg.bottomNav)}
      </section>
      <section class="row"><h3>അറിയിപ്പുകളും പ്രവർത്തനവും</h3>
        ${C('Push Notifications അനുവദിക്കുക','app_push_notifications',cfg.pushNotifications)}
        <small class="admin-hint">ഈ ക്രമീകരണം അറിയിപ്പുകൾ അനുവദിക്കണോ എന്നത് മാത്രം നിയന്ത്രിക്കുന്നു. നിലവിലെ Push Notification അയക്കുന്ന ഫ്രീക്വൻസിയിലും സമയക്രമത്തിലും ഇവിടെ മാറ്റമില്ല.</small>
        ${C('ആപ്പ് Maintenance Mode','app_maintenance',cfg.maintenance)}
        ${F('Maintenance സന്ദേശം','app_maintenance_message',cfg.maintenanceMessage)}
        ${F('അടുത്ത ആപ്പ് പതിപ്പ് / ഇന്റർഫേസ് അപ്ഡേറ്റ് അറിയിപ്പ്','app_version_notice',cfg.versionNotice)}
      </section>
      <section class="row"><h3>പുതിയ പതിപ്പ് നിയന്ത്രണം</h3>
        ${F('പുതിയ പതിപ്പിന്റെ Version Code','app_latest_version_code',cfg.latestVersionCode)}
        ${F('പഴയ പതിപ്പ് തടയേണ്ട Minimum Version Code','app_minimum_version_code',cfg.minimumSupportedVersionCode)}
        ${C('Minimum Version-ൽ താഴെയുള്ള ആപ്പുകൾ നിർബന്ധമായി തടയുക','app_force_update',cfg.forceUpdate)}
        ${F('അപ്ഡേറ്റ് അറിയിപ്പ് സന്ദേശം','app_update_message',cfg.updateMessage)}
        <small class="admin-hint">Google Play-യിൽ പ്രസിദ്ധീകരിച്ച പതിപ്പിന്റെ Version Code ഇവിടെ നൽകുക. പുതിയ Version Code സേവ് ചെയ്താൽ രജിസ്റ്റർ ചെയ്ത Punnukaran Android ഉപയോക്താക്കൾക്ക് Push Notification അയക്കും; ആപ്പ് തുറക്കുമ്പോൾ In-App Update അറിയിപ്പും കാണിക്കും. Force Update ഓൺ ചെയ്ത് Minimum Version നൽകുമ്പോൾ അതിൽ താഴെയുള്ള പതിപ്പുകൾക്ക് ആപ്പ് ഉപയോഗിക്കാൻ കഴിയില്ല. സാധാരണ അപ്ഡേറ്റുകൾക്ക് Force Update ഓഫ് നിലയിൽ വയ്ക്കുക.</small>
      </section>
      <p class="admin-hint">ക്രമീകരണങ്ങൾ app_only_settings എന്ന പ്രത്യേക Settings രേഖയിലാണ് സൂക്ഷിക്കുന്നത്. വെബ് പോർട്ടലിന്റെ നിലവിലുള്ള settings മാറ്റില്ല.</p>
      <button class="btn">📱 ആപ്പ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക</button>
    </form>`;
  }
  else if(A.tab=='latestInfo'){
    const titles=homeFeatureTitles();
    b=`<section class="row"><h3>📰 ഇപ്പോഴത്തെ പ്രധാന വിവരങ്ങൾ</h3><p class="upd">നാല് സ്ലൈഡർ കാർഡുകളുടെ തലക്കെട്ടുകൾ ഇവിടെ ക്രമീകരിക്കാം. പുതിയ വിവരങ്ങളും തിരച്ചിൽ ഡാറ്റയും സ്വയം പുതുക്കും; നാലാമത്തെ കാർഡിൽ live എണ്ണം കാണിക്കും.</p>
    <form class="f" onsubmit="saveHomeFeatureSettings(event)">
    ${F('സ്ലൈഡറിന്റെ പ്രധാന തലക്കെട്ട്','feature_header',titles.header)}
     ${F('ആദ്യ കാർഡ് – സ്ഥാപനം','feature_today',titles.today)}
    ${F('രണ്ടാം കാർഡ് – പുതിയ വിവരങ്ങൾ','feature_popular',titles.popular)}
    ${F('മൂന്നാം കാർഡ് – തിരച്ചിൽ','feature_latest',titles.latest)}
    ${F('നാലാം കാർഡ് – ആകെ എണ്ണം','feature_total',titles.total)}

<button class="btn">പുതിയ വിവരങ്ങളുടെ ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക</button></form></section>`;
  }
  else if(A.tab=='sitecontrols'){
    const websitePublished=String(A.set.website_directory_published||'false').trim().toLowerCase()==='true';
    const titles=homeFeatureTitles(),custom=customSearchAliases();
    const aliasRows=tree().map(([c])=>`<label class="row" style="display:block"><b>${esc(c.name)} <small style="opacity:.7">(#${c.id})</small></b><textarea name="alias_${c.id}" rows="2" placeholder="ഉദാ: shop, store, kada, കട">${esc(custom[c.id]||'')}</textarea></label>`).join('');
    b=`<section class="row" style="border:1px solid #d8b65b!important"><h3>🌐 വെബ്സൈറ്റ് വിവരങ്ങൾ പ്രസിദ്ധീകരിക്കൽ</h3><p class="upd">ഇത് Desktop, Mobile Website എന്നിവയെ മാത്രം നിയന്ത്രിക്കും. ഓഫ് ആണെങ്കിൽ കാറ്റഗറി / ഉപവിഭാഗങ്ങളും വിവരങ്ങൾ നൽകാനുള്ള ഓപ്ഷനും മാത്രം കാണിക്കും. App-ന്റെ ക്രമീകരണങ്ങളിലോ കോഡിലോ മാറ്റമില്ല.</p><form class="f" onsubmit="saveWebsitePublication(event)">${C('വെബ്സൈറ്റിൽ എല്ലാ ലിസ്റ്റിംഗ് വിവരങ്ങളും, സെർച്ച്, സ്ലൈഡർ എന്നിവ കാണിക്കുക','website_directory_published',websitePublished)}<button class="btn">വെബ്സൈറ്റ് പ്രസിദ്ധീകരണ ക്രമീകരണം സേവ് ചെയ്യുക</button></form></section><section class="row"><h3>🏠 ഹോം പേജ് തലക്കെട്ടുകൾ</h3><p class="upd">ഹോം സ്ലൈഡറിലെ നാല് കാർഡുകളുടെ തലക്കെട്ടുകൾ ഇവിടെ മാറ്റാം. നിലവിലെ ഡാറ്റയിൽ നിന്ന് വിവരങ്ങൾ സ്വയം തിരഞ്ഞെടുക്കും; അഡ്മിൻ മാറ്റങ്ങൾ സേവ് ചെയ്താൽ ഹോംപേജിൽ പ്രതിഫലിക്കും.</p>
     <form class="f" onsubmit="saveHomeFeatureSettings(event)">
     ${F('സ്ലൈഡറിന്റെ പ്രധാന തലക്കെട്ട്','feature_header',titles.header)}
     ${F('ആദ്യ കാർഡ് – സ്ഥാപനം','feature_today',titles.today)}
     ${F('രണ്ടാം കാർഡ് – പുതിയ വിവരങ്ങൾ','feature_popular',titles.popular)}
     ${F('മൂന്നാം കാർഡ് – തിരച്ചിൽ','feature_latest',titles.latest)}
     ${F('നാലാം കാർഡ് – ആകെ എണ്ണം','feature_total',titles.total)}

     <button class="btn">സ്ലൈഡർ ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക</button></form></section>
    <section class="row" style="margin-top:14px"><h3>📝 ഹോം പേജ് ഉള്ളടക്കം</h3><p class="upd">ഹോം പേജിലെ വിഭാഗം തലക്കെട്ട്, Coming Soon ലേബൽ, ഡയറക്ടറിയിൽ ചേരാനുള്ള സന്ദേശം എന്നിവ മാറ്റാം.</p>
    <form class="f" onsubmit="saveHomePageCopy(event)">
    ${F('വിഭാഗങ്ങളുടെ തലക്കെട്ട്','categoryHeading',homePageCopy().categoryHeading)}
    ${F('Coming Soon ലേബൽ','comingSoon',homePageCopy().comingSoon)}
    ${F('ചേരാനുള്ള സന്ദേശം – വരി 1','joinLine1',homePageCopy().joinLine1)}
    ${F('ചേരാനുള്ള സന്ദേശം – വരി 2','joinLine2',homePageCopy().joinLine2)}
    ${F('ബട്ടൺ ടെക്സ്റ്റ്','joinButton',homePageCopy().joinButton)}
    <button class="btn">ഹോം പേജ് ഉള്ളടക്കം സേവ് ചെയ്യുക</button></form></section>`;
  }
  else if(A.tab=='set') b=`<form class="f" onsubmit="saveSet(event)">${F('Instagram ലിങ്ക്','instagram',A.set.instagram,'url')}${F('Facebook ലിങ്ക്','facebook',A.set.facebook,'url')}${F('WhatsApp നമ്പർ','whatsapp',A.set.whatsapp,'tel')}${F('ഫോൺ നമ്പർ','phone',A.set.phone,'tel')}<button class="btn">സേവ് ചെയ്യുക</button></form>
    <section class="row" style="margin-top:16px"><h3>അഡ്മിൻ പാസ്‌വേഡ് മാറ്റുക</h3><p class="upd">നിലവിലെ പാസ്‌വേഡ് സ്ഥിരീകരിച്ച ശേഷം പുതിയ പാസ്‌വേഡ് സജ്ജമാക്കുക.</p><form class="f" onsubmit="changeAdminPassword(event)"><label>നിലവിലെ പാസ്‌വേഡ്<input name="current_password" type="password" minlength="8" required autocomplete="current-password"></label><label>പുതിയ പാസ്‌വേഡ്<input name="new_password" type="password" minlength="8" required autocomplete="new-password"></label><label>പുതിയ പാസ്‌വേഡ് വീണ്ടും നൽകുക<input name="confirm_password" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn" type="submit">പാസ്‌വേഡ് മാറ്റുക</button></form></section>`;


  else if(A.tab=='homeslider'){
    const images=homeSliderItems(A.set.home_slider_images).slice(0,5).map(item=>({...item,caption:A.sliderCaptions?.[item.url]||''}));
    const titles=homeFeatureTitles();
    const filledCount=images.length;
    const slots=Array.from({length:5},(_,k)=>images[k]||{url:'',caption:''});
    b=`<section class="row"><h3>🖼️ ഹോം പേജ് സ്ലൈഡർ</h3><p class="upd">Dynamic Slide-ൽ Website-ലുള്ള അതേ ഡാറ്റാ തിരഞ്ഞെടുപ്പ് Android App-ലും ഉപയോഗിക്കും. പ്രസിദ്ധീകരിക്കാത്തതും (Unpublished), മറച്ചുവെച്ചതും (Hidden), Admin-ൽ നിന്ന് Website-ൽ മറച്ചതുമായ ലിസ്റ്റിംഗുകൾ ഒഴിവാക്കും. പുതിയ ലിസ്റ്റിംഗുകൾ, ശ്രദ്ധിക്കപ്പെട്ട വിവരം, തിരച്ചിൽ വിവരങ്ങൾ, ആകെ എണ്ണം എന്നിവ സ്വയം പുതുക്കും. സ്ലൈഡിന്റെ തിരഞ്ഞെടുപ്പ് നിയമങ്ങളും രൂപകൽപ്പനയും പ്രവർത്തനവും Android Native Code-ലാണ്; ഈ Admin ഭാഗത്ത് തലക്കെട്ടുകളും വിഭാഗം / ഉപവിഭാഗം ഫിൽട്ടറുകളും മാത്രം ക്രമീകരിക്കാം. Dynamic Slide-ിന് Push Notification അയക്കില്ല. കൂടാതെ പരമാവധി 5 ബാനറുകൾ അപ്‌ലോഡ് ചെയ്യാം. ഓരോ ബാനറിനും നൽകുന്ന ക്യാപ്ഷൻ Push Notification സന്ദേശത്തിനായി മാത്രം ഉപയോഗിക്കും; സ്ലൈഡിൽ കാണിക്കില്ല. നിലവിൽ ${filledCount} / 5 ബാനറുകൾ അപ്‌ലോഡ് ചെയ്തിട്ടുണ്ട്. അപ്‌ലോഡ് ചെയ്ത ചിത്രങ്ങൾ താഴെ പ്രിവ്യൂവോടെ കാണാം; ഒഴിവുള്ള സ്ലോട്ടുകളിൽ മാത്രം പുതിയ ചിത്രങ്ങൾ ചേർക്കാം. ആവശ്യമെങ്കിൽ നിലവിലുള്ള ചിത്രം മാറ്റാനും കഴിയും.</p>
    <form class="f" onsubmit="saveHomeFeatureSettings(event)" style="margin:12px 0 18px"><h4>Dynamic Slide – വിവരങ്ങൾ നിയന്ത്രിക്കുക</h4>
    ${F('സ്ലൈഡറിന്റെ പ്രധാന തലക്കെട്ട്','feature_header',titles.header)}
    ${F('കാർഡ് 1 – സ്ഥാപനം / ശ്രദ്ധിക്കപ്പെട്ടത്','feature_today',titles.today)}
    ${homeFeatureAdminPicker('feature_featured_categories','കാർഡ് 1-ൽ വിവരങ്ങൾ എടുക്കേണ്ട വിഭാഗങ്ങൾ',titles.filters.featured)}
    ${F('കാർഡ് 2 – പുതിയതായി ചേർന്നവർ (അവസാന 3 പേർ)','feature_popular',titles.popular)}
    ${homeFeatureAdminPicker('feature_latest_categories','പുതിയതായി ചേർന്ന 3 പേരെ എടുക്കേണ്ട വിഭാഗങ്ങൾ',titles.filters.latest)}
    ${F('കാർഡ് 3 – തിരച്ചിൽ വിഭാഗം','feature_latest',titles.latest)}
    ${homeFeatureAdminPicker('feature_search_categories','കാണിക്കേണ്ട Category / Subcategory പേരുകൾ',titles.filters.search)}
    ${F('കാർഡ് 4 – ആകെ എണ്ണം','feature_total',titles.total)}

<button class="btn">Dynamic Slide വിവരങ്ങൾ സേവ് ചെയ്യുക</button></form>
    <div class="admin-hint" style="padding:10px;margin-bottom:12px"><b>നിലവിലെ ബാനറുകൾ:</b> ${filledCount} എണ്ണം · <b>ഒഴിഞ്ഞ സ്ലോട്ടുകൾ:</b> ${5-filledCount} എണ്ണം<br><b>ബാനർ വലുപ്പം:</b> 16:9 · 1200 × 675 px · JPG / PNG / WebP · ഓരോ ഒറിജിനലും 5 MB-ൽ താഴെ.<br><b>ഓട്ടോ കംപ്രഷൻ:</b> അപ്‌ലോഡ് ചെയ്യുമ്പോഴും സേവ് ചെയ്യുമ്പോഴും WebP (quality 84%) ആയി മാറ്റും. 1200 × 675 റെസല്യൂഷൻ നിലനിർത്തും; ബ്രൗസർ പിന്തുണയില്ലെങ്കിൽ JPEG ഉപയോഗിക്കും. നിലവിലെ ബാനറുകളും സേവ് ചെയ്യുമ്പോൾ optimize ചെയ്യും. ഓരോ സ്ലോട്ടിനും പ്രത്യേകം ക്രോപ്പ് ക്രമീകരണം.</div>
    <div class="f home-slider-individual-save">
    <div class="home-slider-admin-grid">${slots.map((item,k)=>'<div class="home-slider-admin-image home-slider-slot" style="border:1px solid #d6dce6;border-radius:12px;padding:12px;margin:0;background:#fff"><h4 style="margin:0 0 8px;color:#172943">ബാനർ '+(k+1)+' · '+(item.url?'നിലവിൽ അപ്‌ലോഡ് ചെയ്തിട്ടുണ്ട്':'ഒഴിഞ്ഞ സ്ലോട്ട്')+'</h4><div class="home-slider-crop-preview" style="width:100%;aspect-ratio:16/11;overflow:hidden;background:#edf1f6;border-radius:8px"><img id="home-slider-slot-preview-'+k+'" src="'+esc(item.url||'')+'" alt="ബാനർ '+(k+1)+' പ്രിവ്യൂ" onerror="this.style.display=\'none\';const e=document.getElementById(\'home-slider-slot-empty-'+k+'\');if(e){e.textContent=\'ചിത്രത്തിന്റെ ഫയൽ ലഭ്യമല്ല — വീണ്ടും അപ്‌ലോഡ് ചെയ്യുക\';e.style.display=\'grid\'}" style="display:'+(item.url?'block':'none')+';width:100%;height:100%;object-fit:cover;transform-origin:center"><span id="home-slider-slot-empty-'+k+'" style="display:'+(item.url?'none':'grid')+';height:100%;place-items:center;color:#64748b;font-size:13px">ചിത്രം അപ്‌ലോഡ് ചെയ്യുക</span></div><label>'+(item.url?'ചിത്രം മാറ്റുക':'പുതിയ ചിത്രം അപ്‌ലോഡ് ചെയ്യുക')+'<input type="file" name="slot_file_'+k+'" accept="image/jpeg,image/png,image/webp" onchange="checkHomeSliderSlot(this,'+k+')"></label><label>Push Notification ക്യാപ്ഷൻ (ആപ്പിൽ കാണിക്കില്ല)<input type="text" name="slot_caption_'+k+'" maxlength="3000" value="'+esc(item.caption||'')+'" placeholder="നോട്ടിഫിക്കേഷനിൽ കാണിക്കേണ്ട സന്ദേശം"></label><label>Zoom <input type="range" min="100" max="220" value="100" step="5" data-slot-crop-zoom="'+k+'" oninput="updateHomeSliderSlotCrop('+k+')"></label><label>ഇടത് / വലത് <input type="range" min="0" max="100" value="50" data-slot-crop-x="'+k+'" oninput="updateHomeSliderSlotCrop('+k+')"></label><label>മുകളിൽ / താഴെ <input type="range" min="0" max="100" value="50" data-slot-crop-y="'+k+'" oninput="updateHomeSliderSlotCrop('+k+')"></label><small class="admin-hint">പ്രിവ്യൂ നോക്കി ചിത്രം ക്രമീകരിക്കുക.</small><div class="home-slider-actions"><button type="button" class="btn home-slider-slot-save" onclick="saveHomeSliderSlot('+k+',this,false)">Submit / സേവ്</button><button type="button" class="btn del home-slider-slot-remove" '+(item.url?'':'disabled')+' onclick="saveHomeSliderSlot('+k+',this,true)">🗑️ Remove</button></div></div>').join('')}</div>
    <small id="home-slider-file-hint" class="admin-hint">നിലവിലുള്ള ചിത്രങ്ങൾ മാറ്റാതെ സേവ് ചെയ്താൽ അവ നിലനിർത്തും. ഒഴിഞ്ഞ സ്ലോട്ടുകളിൽ മാത്രം പുതിയ ചിത്രങ്ങൾ ചേർത്താൽ മതി. ക്രമീകരണങ്ങൾ സേവ് ചെയ്താൽ സൈറ്റിലും അതേ ക്രോപ്പ് കാണിക്കും.</small>
    </div></section>`;
  }
  else if(A.tab=='backup') b=`<section class="row"><h3>ഡാറ്റ ബാക്കപ്പ്</h3><p class="upd">സൈറ്റിലെ പ്രധാന വിവരങ്ങൾ ഫയലായി ഡൗൺലോഡ് ചെയ്ത് സുരക്ഷിതമായി സൂക്ഷിക്കാം.</p><div class="f"><button type="button" class="btn" onclick="downloadBackup('all',this)">⬇️ പൂർണ്ണ ബാക്കപ്പ് (JSON)</button><button type="button" class="btn alt" onclick="downloadBackup('categories',this)">⬇️ കാറ്റഗറികൾ മാത്രം</button><button type="button" class="btn alt" onclick="downloadBackup('items',this)">⬇️ സൈറ്റിലെ വിവരങ്ങൾ മാത്രം</button><button type="button" class="btn alt" onclick="downloadBackup('messages',this)">⬇️ സന്ദേശങ്ങൾ മാത്രം</button><button type="button" class="btn alt" onclick="downloadBackup('settings',this)">⬇️ സെറ്റിംഗ്സ് മാത്രം</button></div><p class="admin-hint">ബാക്കപ്പ് ഫയലുകൾ നിങ്ങളുടെ iPhone-ലെ Files ആപ്പിൽ സൂക്ഷിക്കാം. പൂർണ്ണ ബാക്കപ്പിൽ കാറ്റഗറികൾ, വിവരങ്ങൾ, സന്ദേശങ്ങൾ, സെറ്റിംഗ്സ് എന്നിവ ഉൾപ്പെടും.</p></section>`;
  const publishedCount=A.items.filter(i=>i.status==='published'&&!i.hidden).length;
  if(!document.getElementById('admin-report-dashboard-style')){const st=document.createElement('style');st.id='admin-report-dashboard-style';st.textContent='.admin-report-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:14px}.admin-report-grid>div{background:#fff;border:1px solid #e7dfcc;border-radius:13px;padding:13px;min-width:0}.admin-report-grid b{display:block;font-size:25px;line-height:1.2;color:#702c3b;font-variant-numeric:tabular-nums}.admin-report-grid span{display:block;font-size:12px;color:#526174;margin-top:5px}.admin-report-bar{margin:13px 0}.admin-report-bar>div{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#243247}.admin-report-bar i{display:block;height:8px;border-radius:99px;background:#eee8da;margin-top:6px;overflow:hidden}.admin-report-bar em{display:block;height:100%;border-radius:99px;background:#b68a24}.admin-report-audit{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #eee8da;font-size:13px}.admin-report-audit b{color:#26364a}.admin-report-audit span{margin-left:auto;color:#7a3444}.admin-report-audit small{width:100%;color:#64748b}@media(min-width:650px){.admin-report-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}';document.head.appendChild(st);}
  view(`<div class="admin-head"><h2>അഡ്മിൻ പാനൽ</h2><button class="btn alt sm" onclick="doLogout()">ലോഗൗട്ട്</button></div><div class="admin-overview"><div><b>${pend}</b><span>പരിശോധനയ്ക്ക്</span></div><div><b>${publishedCount}</b><span>ലഭ്യമായത്</span></div><div><b>${A.cats.length}</b><span>വിഭാഗങ്ങൾ</span></div></div>${A.edit?'':`<div class="tabs admin-tabs">${tabs.map(([k,t])=>`<button class="${A.tab==k?'on':''}" onclick="${k==='move'?'openAdminMove()':`A.tab='${k}';aRender()`}">${t}</button>`).join('')}</div>`}${A.edit?'<p class="admin-hint">വിവരങ്ങൾ ശ്രദ്ധിച്ച് പൂരിപ്പിച്ച് സേവ് ചെയ്യുക.</p>':''}${b}`,'wrap admin-shell admin-dashboard');
}
const blank=()=>({id:0});
window.newItem=()=>{A.edit={type:'item',row:{category_id:A.cf||'',status:'published'}};aRender()};
window.newItemForCategory=id=>{A.edit={type:'item',row:{category_id:id,status:'published'}};aRender()};
window.editItem=id=>{A.edit={type:'item',row:A.items.find(i=>i.id==id)};aRender()};
function adminEditCategoryControls(selectedId){
 const path=selectedId?chain(Number(selectedId)).map(x=>Number(x.id)):[];let parent=null,html='';
 for(let level=0;level<=path.length;level++){
  const opts=parent==null?rootCategories():childCategories(parent);if(!opts.length)break;
  const selected=path[level]||'';
  const labelText=level===0?'പ്രധാന വിഭാഗം':(level===1?'ഉപവിഭാഗം':'തുടർ ഉപവിഭാഗം '+level);
  html+=`<label class="admin-filter-level"><span>${labelText}</span><select onchange="setAdminEditCategory(${level},this.value)"><option value="">${level===0?'പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക':'ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക'}</option>${opts.map(x=>`<option value="${x.id}" ${Number(selected)===Number(x.id)?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`;
  if(!selected)break;parent=Number(selected);
 }
 return `<div class="admin-item-filter"><div class="admin-filter-heading"><b>വിവരത്തിന്റെ വിഭാഗം</b><small>പ്രധാന വിഭാഗവും തുടർന്ന് ഉപവിഭാഗവും തിരഞ്ഞെടുക്കുക</small></div><div class="admin-filter-grid">${html}</div><input type="hidden" name="category_id" value="${Number(selectedId)||''}"></div>`;
}
window.setAdminEditCategory=(level,value)=>{
 const row=A.edit?.row;if(!row)return;
 const path=row.category_id?chain(Number(row.category_id)).map(x=>Number(x.id)):[];
 const next=path.slice(0,level);if(value)next.push(Number(value));
 row.category_id=next.length?next[next.length-1]:'';aRender();
};
function itemForm(r){
 const eventItem=!!r.category_id&&topCategoryId(+r.category_id)===3;const bloodItem=!!r.category_id&&topCategoryId(+r.category_id)===204;const requiredDescriptor=!eventItem&&!bloodItem;
 const gallery=Array.isArray(r.gallery_images)?r.gallery_images:[];
 return `<h3>${r.id?'വിവരം എഡിറ്റ് ചെയ്യുക':'പുതിയ വിവരം'}</h3><form class="f" onsubmit="saveItem(event,${r.id||0})">
 ${adminEditCategoryControls(r.category_id)}
 ${F('പേര് / തലക്കെട്ട്','title',r.title,'text','required')}${F('സ്ഥാപനത്തിന്റെ തരം / ജോലി / സേവനം','subtitle',r.subtitle,'text',requiredDescriptor?'required':'')}${F('സ്ഥലം','place',r.place,'text','required')}${F('ഫോൺ നമ്പർ','phone',r.phone,'tel')}${F('WhatsApp നമ്പർ (ഫോൺ തന്നെയെങ്കിൽ ഒഴിച്ചിടുക)','whatsapp',r.whatsapp,'tel')}${F('മാപ്പ് ലിങ്ക്','map_url',r.map_url,'url')}
 ${S('ആഘോഷ മാസം (ആഘോഷങ്ങൾക്ക് മാത്രം)','month',[['','—'],...MONTHS.map((m,k)=>[k+1,m])],r.month)}
 ${T('വിശദാംശങ്ങൾ','body',r.body,5)}${T('പട്ടിക വിവരങ്ങൾ (ഓരോ വരിയിലും തലക്കെട്ട്: വിവരം)','fields',r.fields,6)}
 <input type="hidden" name="image_url" value="${esc(r.image_url||'')}">
 <section id="festival-options" style="display:${eventItem?'grid':'none'};gap:10px;padding:13px;border:1px solid #f4f1e8;border-radius:14px;background:#f4f1e8">
  <h3 style="margin:0">🎉 ആഘോഷ ഫോട്ടോകളും താൽക്കാലിക തീമും</h3>
  <p class="admin-hint">പരമാവധി 12 ഫോട്ടോകൾ. ശുപാർശ: പ്രധാന ബാനറിന് 1200 × 1200 px (1:1); ഗാലറിക്ക് 1080 × 1350 px അല്ലെങ്കിൽ 1080 × 1080 px. JPG / PNG / WebP ഫോർമാറ്റ് ഉപയോഗിക്കുക. വലിയ ഫോട്ടോകൾ സൈറ്റ് സ്വയം കംപ്രസ് ചെയ്യും.</p>
  <div id="festival-image-preview" class="event-admin-gallery">${gallery.map((u,k)=>'<div class="event-admin-thumb"><img src="'+esc(u)+'" alt="ആഘോഷ ചിത്രം"><button type="button" class="btn del sm" onclick="removeFestivalImage('+k+')">നീക്കുക</button><label>ഈ ഫോട്ടോയുടെ പ്രത്യേക വിവരം<textarea name="gallery_caption_'+k+'" rows="2" maxlength="240" placeholder="ഉദാ: നേർച്ചയുടെ ദീപാലങ്കാരം, ആന എഴുന്നള്ളിപ്പ്, ചന്ദനക്കുട ഘോഷയാത്ര...">'+esc(r.theme_palette?.photoCaptions?.[k]||'')+'</textarea></label></div>').join('')}</div>
  <label>കൂടുതൽ ഫോട്ടോകൾ അപ്‌ലോഡ് ചെയ്യുക (ഒന്നിലധികം തിരഞ്ഞെടുക്കാം)<input type="file" name="gallery_files" accept="image/*" multiple onchange="previewFestivalFiles(this)"></label>
  <small id="festival-file-count" class="admin-hint">ഒരു തവണയിൽ ഒന്നിലധികം ചിത്രങ്ങൾ തിരഞ്ഞെടുക്കാം; ആകെ 12 ചിത്രങ്ങൾ വരെ.</small>
  <label>തീം ആക്ടിവേറ്റ് ചെയ്യുക <input type="checkbox" name="theme_enabled" ${r.theme_palette?.enabled===false?'':'checked'}></label>
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="theme_annual" ${r.theme_palette?.annual?'checked':''}> എല്ലാ വർഷവും ക്രിസ്മസ് സീസണിൽ സ്വയം ഓൺ ചെയ്യുക (ഡിസംബർ 1 – ഡിസംബർ 26)</label>
  <label>തീം അവസാനിക്കേണ്ട തീയതിയും സമയവും (ഇന്ത്യൻ സമയം)<input type="datetime-local" name="theme_until" value="${esc(indiaDateTimeValue(r.theme_until))}"></label>
  <small class="admin-hint">നൽകിയ സമയത്ത് തീം സ്വയം ഓഫ് ആയി സ്ഥിരമായ നേവി ബ്ലൂ–ഗോൾഡ് ഡിസൈൻ തുടരും.</small>
  <div class="christmas-preset-admin" style="padding:12px;border:1px solid #d6b45e;border-radius:14px;background:linear-gradient(120deg,#0b3027,#102b43);color:#fff">
   <b style="display:block;margin-bottom:6px">🎄 Christmas Premium Theme</b>
   <p style="margin:0 0 9px;font-size:.86rem;line-height:1.5;color:#fff">സൈറ്റിന്റെ മുഴുവൻ ഭാഗങ്ങളിലും ക്രിസ്മസ് നിറങ്ങൾ, ഗോൾഡ് ഹൈലൈറ്റുകൾ, ലൈറ്റുകൾ, മൃദുവായ സ്നോ ഇഫക്റ്റ് എന്നിവ പ്രയോഗിക്കാൻ.</p>
   <button type="button" class="btn" style="background:#e6bd55;color:#172943;border-color:#f8df8a" onclick="applyChristmasPreset()">🎄 ക്രിസ്മസ് ഡിസൈൻ പ്രയോഗിക്കുക</button>
  </div>
  <h4 style="margin:4px 0">കളറുകൾ ക്രമീകരിക്കുക</h4>
  <div class="festival-color-controls">
   <label>പ്രധാന നിറം <input type="color" name="theme_primary" value="${esc(r.theme_palette?.primary||'#172943')}"></label>
   <label>രണ്ടാം നിറം <input type="color" name="theme_secondary" value="${esc(r.theme_palette?.secondary||'#172943')}"></label>
   <label>ഹൈലൈറ്റ് നിറം <input type="color" name="theme_accent" value="${esc(r.theme_palette?.accent||'#d6b45e')}"></label>
   <label>പശ്ചാത്തല നിറം <input type="color" name="theme_background" value="${esc(r.theme_palette?.background||'#f4f1e8')}"></label>
  </div>
  <h4 style="margin:4px 0">ഏത് ഭാഗങ്ങളിൽ തീം കാണിക്കണം?</h4>
  <div class="festival-display-controls">
   <label class="chk"><input type="checkbox" name="theme_header" ${r.theme_palette?.header===false?'':'checked'}> Header / മുകളിലെ ഭാഗം</label>
   <label class="chk"><input type="checkbox" name="theme_banner" ${r.theme_palette?.banner===false?'':'checked'}> Home Banner</label>
   <label class="chk"><input type="checkbox" name="theme_slider" ${r.theme_palette?.slider===false?'':'checked'}> Home Slider</label>
   <label class="chk"><input type="checkbox" name="theme_category" ${r.theme_palette?.category===false?'':'checked'}> ആഘോഷ Category Banner</label>
   <label class="chk"><input type="checkbox" name="theme_cards" ${r.theme_palette?.cards===false?'':'checked'}> Category Cards / Buttons</label>
  </div>
  <label class="chk"><input type="checkbox" name="theme_random" ${r.theme_palette?.random===false?'':'checked'}> ചിത്രങ്ങൾ Random ആയി മാറ്റുക</label>
  <label>പ്രധാന ബാനറിനുള്ള ചിത്രം
   <select name="theme_cover"><option value="">Random / ആദ്യ ചിത്രം</option>${gallery.map((u,k)=>'<option value="'+k+'" '+(String(r.theme_palette?.cover??'')===String(k)?'selected':'')+'>ചിത്രം '+(k+1)+'</option>').join('')}</select>
  </label>
  <small class="admin-hint">ഓരോ ഫോട്ടോയ്ക്കും പ്രത്യേകം വിവരണം നൽകാം. പുതിയ ഫോട്ടോകൾ അപ്‌ലോഡ് ചെയ്ത് സേവ് ചെയ്ത ശേഷം എഡിറ്റ് വീണ്ടും തുറന്ന് അവയ്ക്കും വിവരണം ചേർക്കുക.</small>
  <div class="festival-greeting-admin" style="padding:12px;border:1px solid #f4f1e8;border-radius:14px;background:#f4f1e8;display:grid;gap:8px">
   <b>🎊 ഹോം പേജിൽ ആഘോഷ ആശംസ GIF</b>
   <label>ആശംസയുടെ തലക്കെട്ട് (ഐച്ഛികം)<input name="greeting_text" type="text" maxlength="100" value="${esc(r.theme_palette?.greetingText||'') }" placeholder="ഉദാ: ഏവർക്കും ഹൃദയം നിറഞ്ഞ ആശംസകൾ"></label>
   <label>ആശംസ GIF ഫയൽ അപ്‌ലോഡ് ചെയ്യുക (പരമാവധി 8 MB)<input type="file" name="greeting_gif" accept="image/gif"></label>
   ${r.theme_palette?.greetingGif?'<div style="display:grid;gap:6px"><img src="'+esc(r.theme_palette.greetingGif)+'" alt="നിലവിലെ ആശംസ GIF" style="width:100%;max-width:340px;max-height:220px;object-fit:contain;border-radius:12px;background:#fff"><label class="chk"><input type="checkbox" name="remove_greeting_gif"> നിലവിലെ ആശംസ GIF നീക്കുക</label></div>':'<small class="admin-hint">GIF അപ്‌ലോഡ് ചെയ്ത് സേവ് ചെയ്താൽ ഹോം പേജിൽ ആനിമേഷനോടെ കാണിക്കും.</small>'}
   <small class="admin-hint">GIF യഥാർത്ഥ ആനിമേഷനോടെ ഹോം പേജിൽ കാണിക്കും. ആഘോഷ തീം ഓഫ് / കാലാവധി കഴിഞ്ഞാൽ സ്വയം മറയും.</small>
  </div>
  <div class="festival-gif-admin">
   <b>സൈറ്റിന്റെ വശത്ത് കാണിക്കാനുള്ള GIF</b>
   
   <label>GIF ഫയൽ അപ്‌ലോഡ് ചെയ്യുക (പരമാവധി 8 MB)<input type="file" name="festival_gif" accept="image/gif"></label>
   
   <small class="admin-hint">GIF ആനിമേഷൻ മാറ്റമില്ലാതെ സൈറ്റിന്റെ വലതുവശത്ത് കാണിക്കും. തീം അവസാനിക്കുമ്പോൾ സ്വയം മറയും.</small>
  </div>
  <input type="hidden" name="gallery_images" value="${esc(JSON.stringify(gallery))}">
  <input type="hidden" name="theme_palette" value="${esc(JSON.stringify(r.theme_palette||{}))}">
 </section>
 ${S('നില','status',[['published','പ്രസിദ്ധീകരിച്ചത്'],['pending','പരിശോധനയ്ക്ക്'],['rejected','നിരസിച്ചത്']],r.status||'published')}
 ${C('സ്ഥിരീകരിച്ചിട്ടില്ലാത്ത വിവരം (ബസ് സമയം മുതലായവ)','unconfirmed',r.unconfirmed)}${C('താൽക്കാലികമായി മറയ്ക്കുക','hidden',r.hidden)}
 <button class="btn" id="svb">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="A.edit=null;aRender()">റദ്ദാക്കുക</button></form>`;
}
window.applyChristmasPreset=()=>{
 const values={theme_primary:'#172943',theme_secondary:'#102f4a',theme_accent:'#f6c85f',theme_background:'#071b20'};
 Object.entries(values).forEach(([name,value])=>{const el=document.querySelector('[name="'+name+'"]');if(el)el.value=value});
 ['theme_enabled','theme_header','theme_banner','theme_slider','theme_category','theme_cards','theme_random','theme_annual'].forEach(name=>{const el=document.querySelector('[name="'+name+'"]');if(el)el.checked=true});
 const hidden=document.querySelector('[name="theme_palette"]');
 if(hidden){let p={};try{p=JSON.parse(hidden.value||'{}')}catch{}p.preset='christmas';p.themeLabel='Christmas';hidden.value=JSON.stringify(p)}
 const section=document.getElementById('festival-options');
 if(section)section.scrollIntoView({behavior:'smooth',block:'start'});
 toast('ക്രിസ്മസ് ടെംപ്ലേറ്റ് സെറ്റ് ചെയ്തു. വാർഷിക ഓൺ ഓപ്ഷൻ വേണമെങ്കിൽ തിരഞ്ഞെടുക്കുക.');
};
window.toggleFestivalFields=()=>{
 const select=document.querySelector('select[name="category_id"]'),section=document.getElementById('festival-options');
 if(section)section.style.display=select&&select.value&&topCategoryId(+select.value)===3?'grid':'none';
};
window.previewFestivalFiles=input=>{
 const files=[...(input.files||[])].filter(x=>x.size);
 const count=document.getElementById('festival-file-count');
 if(count)count.textContent=files.length?files.length+' പുതിയ ചിത്രം(കൾ) തിരഞ്ഞെടുക്കപ്പെട്ടു. സേവ് ചെയ്യുമ്പോൾ അപ്‌ലോഡ് ചെയ്യും.':'ഒരു തവണയിൽ ഒന്നിലധികം ചിത്രങ്ങൾ തിരഞ്ഞെടുക്കാം; ആകെ 12 ചിത്രങ്ങൾ വരെ.';
 const current=JSON.parse(document.querySelector('input[name="gallery_images"]')?.value||'[]');
 if(files.length+current.length>12){alert('ആകെ 12 ചിത്രങ്ങൾ വരെ മാത്രം ചേർക്കാം.');input.value='';if(count)count.textContent='ഒരു തവണയിൽ ഒന്നിലധികം ചിത്രങ്ങൾ തിരഞ്ഞെടുക്കാം; ആകെ 12 ചിത്രങ്ങൾ വരെ.'}
};
window.removeFestivalImage=index=>{
 const input=document.querySelector('input[name="gallery_images"]');if(!input)return;
 const images=JSON.parse(input.value||'[]');const captions={};images.forEach((_,k)=>{const v=document.querySelector('[name="gallery_caption_'+k+'"]')?.value?.trim();if(v)captions[k]=v});
 images.splice(index,1);const next={};images.forEach((_,k)=>{const old=k<index?k:k+1;if(captions[old])next[k]=captions[old]});input.value=JSON.stringify(images);
 const paletteInput=document.querySelector('input[name="theme_palette"]');if(paletteInput){let p={};try{p=JSON.parse(paletteInput.value||'{}')}catch{}p.photoCaptions=next;paletteInput.value=JSON.stringify(p)}
 const box=document.getElementById('festival-image-preview');if(box)box.innerHTML=images.map((u,k)=>'<div class="event-admin-thumb"><img src="'+esc(u)+'" alt="ആഘോഷ ചിത്രം"><button type="button" class="btn del sm" onclick="removeFestivalImage('+k+')">നീക്കുക</button><label>ഈ ഫോട്ടോയുടെ പ്രത്യേക വിവരം<textarea name="gallery_caption_'+k+'" rows="2" maxlength="240" placeholder="ഈ ചിത്രത്തിൽ എന്താണ് കാണിക്കുന്നത്?">'+esc(next[k]||'')+'</textarea></label></div>').join('');
};
window.saveItem=async(e,id)=>{
  e.preventDefault();const f=new FormData(e.target),b=document.getElementById('svb'),uploadedImages=[];b.disabled=true;b.textContent='സേവ് ചെയ്യുന്നു…';
  try{
    const g=k=>(f.get(k)||'').trim()||null;
    const categoryId=+f.get('category_id');if(!categoryId)throw new Error('പ്രധാന വിഭാഗവും ഉപവിഭാഗവും തിരഞ്ഞെടുക്കുക.');if(childCategories(categoryId).length)throw new Error('ഈ വിഭാഗത്തിന് ഉപവിഭാഗങ്ങളുണ്ട്. ഒരു ഉപവിഭാഗം കൂടി തിരഞ്ഞെടുക്കുക.');const isFestival=topCategoryId(categoryId)===3,isBlood=topCategoryId(categoryId)===204;
    let galleryImages=isFestival?JSON.parse(f.get('gallery_images')||'[]'):[];
    const oldItem=id?A.items.find(x=>x.id==id):null;
    const oldGallery=Array.isArray(oldItem?.gallery_images)?oldItem.gallery_images:[];
    const files=isFestival?[...(f.getAll('gallery_files')||[])].filter(file=>file&&file.size):[];
    if(galleryImages.length+files.length>12)throw new Error('ആകെ 12 ചിത്രങ്ങൾ വരെ മാത്രം ചേർക്കാം.');
    const uploadPrefix='events/'+(id||('new-'+Date.now()));
    for(const file of files){const url=await upload(file,uploadPrefix);galleryImages.push(url);uploadedImages.push(url)}
    let palette=isFestival?JSON.parse(f.get('theme_palette')||'{}'):{};
    if(files.length&&!palette.primary)palette=await extractThemePalette(files[Math.floor(Math.random()*files.length)]);
    const oldGif=oldItem?.theme_palette?.sideGif||'';
    const oldGreetingGif=oldItem?.theme_palette?.greetingGif||'';
    if(isFestival){
      const gifFile=f.get('festival_gif');
      if(gifFile&&gifFile.size){palette.sideGif=await uploadFestivalGif(gifFile,uploadPrefix);uploadedImages.push(palette.sideGif)}
      else if(f.get('remove_festival_gif'))palette.sideGif='';
      else if(oldGif)palette.sideGif=oldGif;
      const greetingFile=f.get('greeting_gif');
      if(greetingFile&&greetingFile.size){palette.greetingGif=await uploadFestivalGif(greetingFile,uploadPrefix);uploadedImages.push(palette.greetingGif)}
      else if(f.get('remove_greeting_gif'))palette.greetingGif='';
      else if(oldGreetingGif)palette.greetingGif=oldGreetingGif;
      palette.greetingText=String(f.get('greeting_text')||'').trim();
      const photoCaptions={};galleryImages.forEach((_,k)=>{const caption=String(f.get('gallery_caption_'+k)||'').trim();if(caption)photoCaptions[k]=caption});
      palette={...palette,photoCaptions,enabled:!!f.get('theme_enabled'),
       primary:f.get('theme_primary')||palette.primary||'#172943',
       secondary:f.get('theme_secondary')||palette.secondary||'#172943',
       accent:f.get('theme_accent')||palette.accent||'#d6b45e',
       background:f.get('theme_background')||palette.background||'#f4f1e8',
       header:!!f.get('theme_header'),banner:!!f.get('theme_banner'),
       slider:!!f.get('theme_slider'),category:!!f.get('theme_category'),
       cards:!!f.get('theme_cards'),random:!!f.get('theme_random'),annual:!!f.get('theme_annual'),
       cover:f.get('theme_cover')===''?null:Number(f.get('theme_cover'))};
    }
    const themeUntil=isFestival&&palette.enabled&&!palette.annual?indiaDateTimeToISO(f.get('theme_until')):null;
    if(isFestival&&palette.enabled&&!palette.annual&&!themeUntil)throw new Error('തീം ഓൺ ആണെങ്കിൽ അവസാന തീയതിയും സമയവും നൽകണം.');
    if(!g('place'))throw new Error('സ്ഥലം നിർബന്ധമായും നൽകണം.');if(!isFestival&&!isBlood&&!g('subtitle'))throw new Error('സ്ഥാപനത്തിന്റെ തരം / ജോലി / സേവനം നിർബന്ധമായും നൽകണം.');const row={category_id:categoryId,title:f.get('title').trim(),subtitle:g('subtitle'),place:g('place'),phone:g('phone'),whatsapp:g('whatsapp'),map_url:g('map_url'),month:+f.get('month')||null,body:g('body'),fields:g('fields'),image_url:g('image_url'),gallery_images:galleryImages,theme_until:themeUntil,theme_palette:palette,status:f.get('status'),unconfirmed:!!f.get('unconfirmed'),hidden:!!f.get('hidden')};
    const r=id?await sb.from('items').update(row).eq('id',id):await sb.from('items').insert(row);if(r.error)throw r.error;
    const removed=oldGallery.filter(u=>!galleryImages.includes(u));
    const removedGif=[oldGif&&oldGif!==palette.sideGif?oldGif:'',oldGreetingGif&&oldGreetingGif!==palette.greetingGif?oldGreetingGif:''].filter(Boolean);
    if(removed.length||removedGif.length)await removeEventStorageImages([...removed,...removedGif]);
    A.edit=null;toast('സേവ് ചെയ്തു');if(isFestival||(oldItem&&topCategoryId(oldItem.category_id)===3))await loadPublic();await refreshAll();
  }catch(err){if(uploadedImages.length)await removeEventStorageImages(uploadedImages);b.disabled=false;b.textContent='സേവ് ചെയ്യുക';alert('പിശക്: '+(err.message||err))}
};
window.setStatus=async(id,s)=>{const {error}=await sb.from('items').update({status:s,hidden:false}).eq('id',id);if(error)return alert(error.message);toast('പ്രസിദ്ധീകരിച്ചു');refreshAll()};
window.togItem=async id=>{const i=A.items.find(x=>x.id==id);const {error}=await sb.from('items').update({hidden:!i.hidden}).eq('id',id);if(error)return alert(error.message);refreshAll()};
async function permanentlyDeleteItem(item){if(!item?.id)throw new Error('വിവരം കണ്ടെത്താനായില്ല.');const {error}=await sb.from('items').delete().eq('id',item.id);if(error)throw error;const {error:aliasError}=await sb.from('search_aliases').delete().eq('target_type','item').eq('target_id',item.id);if(aliasError)throw aliasError;const urls=[item.image_url,...(Array.isArray(item.gallery_images)?item.gallery_images:[]),item.theme_palette?.sideGif||'',item.theme_palette?.greetingGif||''];const paths=[...new Set(urls.map(storageImagePath).filter(Boolean))];if(paths.length){const {error:storageError}=await sb.storage.from('images').remove(paths);if(storageError)throw storageError;}}
window.delItem=async id=>{if(!confirm('ഈ വിവരം വെബ്സൈറ്റ്, ആപ്പ്, ഡാറ്റാബേസ് എന്നിവയിൽ നിന്ന് സ്ഥിരമായി നീക്കം ചെയ്യണോ?'))return;const item=A.items.find(x=>x.id==id);try{if(!item)throw new Error('വിവരം കണ്ടെത്താനായില്ല.');await permanentlyDeleteItem(item);if(topCategoryId(item.category_id)===3)await loadPublic();else{ACTIVE_EVENT=null;applyFestivalTheme()}toast('വിവരം എല്ലാ പ്രസിദ്ധീകരിച്ച ഇടങ്ങളിൽ നിന്നും സ്ഥിരമായി നീക്കം ചെയ്തു.');await refreshAll()}catch(error){alert('വിവരം നീക്കം ചെയ്യൽ പൂർത്തിയായില്ല: '+(error.message||error))}};
window.newCat=pid=>{A.edit={type:'cat',row:{parent_id:pid,kind:'list',sort:100,icon:'📍'}};aRender()};
window.editCat=id=>{A.edit={type:'cat',row:A.cats.find(c=>c.id==id)};aRender()};
function categoryDescendantIds(id){const found=new Set([Number(id)]);let changed=true;while(changed){changed=false;for(const c of A.cats){if(c.parent_id!=null&&found.has(Number(c.parent_id))&&!found.has(Number(c.id))){found.add(Number(c.id));changed=true}}}return found}
function catForm(r){const blocked=r.id?categoryDescendantIds(r.id):new Set();return `<h3>${r.id?'വിഭാഗം എഡിറ്റ് / സ്ഥലം മാറ്റുക':'പുതിയ വിഭാഗം'}</h3><form class="f" onsubmit="saveCat(event,${r.id||0})">
 ${F('പേര്','name',r.name,'text','required')}${F('ചിഹ്നം (ഒരു emoji)','icon',r.icon)}
 <label>ശരിയായ മാതൃ വിഭാഗം / ഫോൾഡർ<select name="parent_id"><option value="">— പ്രധാന വിഭാഗമായി മാറ്റുക —</option>${sortedCats().filter(c=>!blocked.has(Number(c.id))).map(c=>`<option value="${c.id}" ${c.id==r.parent_id?'selected':''}>${esc(label(c.id))}</option>`).join('')}</select></label>${r.id?'<small class="admin-hint">ഈ വിഭാഗത്തിന്റെ കീഴിലുള്ള ഉപവിഭാഗങ്ങളും അവയിലെ വിവരങ്ങളും അതേ ക്രമത്തിൽ തുടരും.</small>':''}
 ${S('തരം','kind',[['list','സാധാരണ പട്ടിക'],['calendar','ആഘോഷ കലണ്ടർ (മാസം അനുസരിച്ച്)'],['contact','ബന്ധപ്പെടൽ പേജ്']],r.kind)}${F('ക്രമം (ചെറിയ സംഖ്യ ആദ്യം)','sort',r.sort,'number')}
 ${r.image_url?`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><img src="${esc(img(r.image_url))}" style="max-width:140px;border-radius:10px"><label class="chk"><input type="checkbox" name="remove_image"> ചിത്രം നീക്കം ചെയ്യുക</label></div>`:''}<input type="hidden" name="image_url" value="${esc(r.image_url||'')}"><label>ചിത്രം ${r.image_url?'മാറ്റാൻ പുതിയ ചിത്രം തിരഞ്ഞെടുക്കുക':'ചേർക്കുക'}<input type="file" name="file" accept="image/*"></label>
 ${C('താൽക്കാലികമായി മറയ്ക്കുക','hidden',r.hidden)}<button class="btn" id="svb">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="A.edit=null;aRender()">റദ്ദാക്കുക</button></form>`}
window.saveCat=async(e,id)=>{
  e.preventDefault();const f=new FormData(e.target),b=document.getElementById('svb');b.disabled=true;
  try{
    const file=f.get('file');let image_url=f.get('image_url')||null;if(f.get('remove_image'))image_url=null;if(file&&file.size)image_url=await upload(file,'cats');
    const parentId=Number(f.get('parent_id'))||null;
    if(id&&parentId!=null&&categoryDescendantIds(id).has(parentId))throw new Error('ഈ വിഭാഗത്തെ അതിന്റെ സ്വന്തം ഉപവിഭാഗത്തിനുള്ളിലേക്ക് മാറ്റാൻ കഴിയില്ല.');
    const row={name:f.get('name').trim(),icon:f.get('icon')||'📍',parent_id:parentId,kind:f.get('kind'),sort:+f.get('sort')||100,image_url,hidden:!!f.get('hidden')};
    const r=id?await sb.from('categories').update(row).eq('id',id):await sb.from('categories').insert(row);if(r.error)throw r.error;
    A.edit=null;toast('സേവ് ചെയ്തു');await refreshAll();
  }catch(err){b.disabled=false;alert('പിശക്: '+(err.message||err))}
};
window.togCat=async id=>{const c=A.cats.find(x=>x.id==id);const {error}=await sb.from('categories').update({hidden:!c.hidden}).eq('id',id);if(error)return alert(error.message);refreshAll()};
window.delCat=async id=>{if(!confirm('ഈ വിഭാഗവും അതിലെ എല്ലാ ഉപവിഭാഗങ്ങളും വിവരങ്ങളും നീക്കം ചെയ്യും. ഉറപ്പാണോ?'))return;const {error}=await sb.from('categories').delete().eq('id',id);if(error)return alert(error.message);refreshAll()};
window.delMsg=async id=>{await sb.from('messages').delete().eq('id',id);refreshAll()};
window.saveHomePageCopy=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const value={categoryHeading:String(f.get('categoryHeading')||'').trim(),comingSoon:String(f.get('comingSoon')||'').trim(),joinLine1:String(f.get('joinLine1')||'').trim(),joinLine2:String(f.get('joinLine2')||'').trim(),joinButton:String(f.get('joinButton')||'').trim()};
 const {error}=await sb.from('settings').upsert({key:'home_page_copy',value});if(error)return alert('ഹോം പേജ് ഉള്ളടക്കം സേവ് ചെയ്യാനായില്ല: '+error.message);
 toast('ഹോം പേജ് ഉള്ളടക്കം സേവ് ചെയ്തു');await refreshAll();
};
function homeFeatureAdminPicker(name,heading,selected){
 const chosen=Array.isArray(selected)?selected.map(Number):(name.includes('featured')?[5]:HOME_FEATURE_DEFAULT_CATEGORIES);
 const cats=sortedCats((A.cats||[]).filter(c=>!c.hidden));
 return `<details class="admin-hint" style="margin:8px 0;padding:10px;border:1px solid #d9dce3;border-radius:10px"><summary style="cursor:pointer;font-weight:700">${esc(heading)} · വിഭാഗങ്ങൾ തിരഞ്ഞെടുക്കുക</summary><small>ഒന്നിലധികം തിരഞ്ഞെടുക്കാം. പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുമ്പോൾ അതിന്റെ ഉപവിഭാഗങ്ങളും ഉൾപ്പെടും.</small><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:6px;margin-top:9px;max-height:280px;overflow:auto">${cats.map(c=>`<label style="display:flex;gap:7px;align-items:flex-start;padding:5px;background:#fff;border-radius:6px"><input type="checkbox" name="${name}" value="${c.id}" ${chosen.includes(Number(c.id))?'checked':''}><span>${esc(label(c.id)||c.name)}</span></label>`).join('')}</div></details>`;
}
window.saveHomeFeatureSettings=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const selected=key=>[...new Set(f.getAll(key).map(Number).filter(n=>Number.isFinite(n)&&n>0))];
 const titles={header:String(f.get('feature_header')||'').trim()||'Punnukaran ആപ്പിലെ പുതിയ വിവരങ്ങൾ',today:String(f.get('feature_today')||'').trim()||'കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്',popular:String(f.get('feature_popular')||'').trim()||'പുതിയതായി ചേർന്നവർ',latest:String(f.get('feature_latest')||'').trim()||'കൂടുതൽ തിരഞ്ഞത്',total:String(f.get('feature_total')||'').trim()||'ലഭ്യമായ വിവരങ്ങൾ',filters:{featured:selected('feature_featured_categories'),latest:selected('feature_latest_categories'),search:selected('feature_search_categories')}};
 const rows=[{key:'home_feature_titles',value:titles}];
 const {error}=await sb.from('settings').upsert(rows);if(error)return alert('ഹോം പേജ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യാനായില്ല: '+error.message);
 window.__pkHomeFeatureCache=null;try{localStorage.removeItem('pk_home_feature_cards')}catch{}
 toast('ഹോം പേജ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്തു');await refreshAll();
};
window.filterAdminAliasRows=q=>{const term=String(q||'').trim().toLocaleLowerCase();document.querySelectorAll('#admin-alias-rows>label').forEach(row=>{row.style.display=!term||row.textContent.toLocaleLowerCase().includes(term)?'block':'none'})};
window.saveSearchAliases=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget),custom={};
 for(const [key,value] of f.entries()){if(!key.startsWith('alias_'))continue;const id=key.slice(6);const words=String(value||'').trim();if(words)custom[id]=words;}
 const {error}=await sb.from('settings').upsert({key:'search_aliases_custom',value:custom});if(error)return alert('സെർച്ച് കീവേഡുകൾ സേവ് ചെയ്യാനായില്ല: '+error.message);
 romanizedSearchItems=null;romanizedSearchItemsFetchedAt=0;toast('സെർച്ച് കീവേഡുകൾ സേവ് ചെയ്തു');await refreshAll();
};
window.saveSet=async e=>{e.preventDefault();const f=new FormData(e.target);const rows=['instagram','facebook','whatsapp','phone'].map(k=>({key:k,value:(f.get(k)||'').trim()}));const {error}=await sb.from('settings').upsert(rows);if(error)return alert(error.message);toast('സേവ് ചെയ്തു');refreshAll()};
window.saveWebsitePublication=async e=>{e.preventDefault();const published=new FormData(e.currentTarget).has('website_directory_published');const button=e.currentTarget.querySelector('button');if(button){button.disabled=true;button.textContent='സേവ് ചെയ്യുന്നു…'}try{const {error}=await sb.from('settings').upsert({key:'website_directory_published',value:published?'true':'false'});if(error)throw error;toast(published?'വെബ്സൈറ്റിൽ വിവരങ്ങൾ പ്രസിദ്ധീകരിച്ചു':'വെബ്സൈറ്റ് വിവരങ്ങൾ താൽക്കാലികമായി മറച്ചു');await refreshAll()}catch(error){alert('ക്രമീകരണം സേവ് ചെയ്യാനായില്ല: '+(error.message||error));if(button){button.disabled=false;button.textContent='വെബ്സൈറ്റ് പ്രസിദ്ധീകരണ ക്രമീകരണം സേവ് ചെയ്യുക'}}};
function appOnlySettings(){
 let raw=A.set.app_only_settings;
 if(typeof raw==='string'){try{raw=JSON.parse(raw)}catch(_){raw={}}}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))raw={};
 return {homeSlider:raw.homeSlider!==false,dynamicCards:raw.dynamicCards!==false,search:raw.search!==false,bottomNav:raw.bottomNav!==false,pushNotifications:raw.pushNotifications!==false,launchingSoonEnabled:raw.launchingSoonEnabled!==false,launchingSoonText:raw.launchingSoonText===undefined?'LAUNCHING SOON':String(raw.launchingSoonText??''),launchingSoonInfo:String(raw.launchingSoonInfo||''),maintenance:raw.maintenance===true,maintenanceMessage:String(raw.maintenanceMessage||'ആപ്പ് താൽക്കാലികമായി പരിപാലനത്തിലാണ്.'),versionNotice:String(raw.versionNotice||''),latestVersionCode:Math.max(0,Number(raw.latestVersionCode)||0),minimumSupportedVersionCode:Math.max(0,Number(raw.minimumSupportedVersionCode)||0),forceUpdate:raw.forceUpdate===true,updateMessage:String(raw.updateMessage||'')};
}
window.clearAppLaunchingSoon=()=>{const text=document.querySelector('[name="app_launching_soon_text"]');const enabled=document.querySelector('[name="app_launching_soon_enabled"]');if(text)text.value='';const info=document.querySelector('[name="app_launching_soon_info"]');if(info)info.value='';if(enabled)enabled.checked=false;toast('ലേബൽ ഡിലീറ്റ് ചെയ്യാൻ തയ്യാറാക്കി. മാറ്റം സേവ് ചെയ്യുക.');};
window.saveLaunchingSoonOnly=async()=>{const form=document.querySelector('form[onsubmit="saveAppOnlySettings(event)"]');if(!form)return;const text=String(form.querySelector('[name="app_launching_soon_text"]')?.value||'').trim();const info=String(form.querySelector('[name="app_launching_soon_info"]')?.value||'').trim();const enabled=!!form.querySelector('[name="app_launching_soon_enabled"]')?.checked;if(enabled&&!text)return alert('ലേബൽ ടെക്സ്റ്റ് നൽകുക അല്ലെങ്കിൽ ലേബൽ OFF ആക്കുക.');const btn=form.querySelector('button[onclick="saveLaunchingSoonOnly()"]');if(btn){btn.disabled=true;btn.textContent='അപ്ഡേറ്റ് ചെയ്യുന്നു…'}try{const current=appOnlySettings();const value={...current,launchingSoonEnabled:enabled,launchingSoonText:text,launchingSoonInfo:info};const {error}=await sb.from('settings').upsert({key:'app_only_settings',value});if(error)throw error;toast('Launching Soon ലേബൽ അപ്ഡേറ്റ് ചെയ്തു');await refreshAll()}catch(err){alert('ലേബൽ അപ്ഡേറ്റ് ചെയ്യാനായില്ല: '+(err.message||err));if(btn){btn.disabled=false;btn.textContent='ലേബൽ അപ്ഡേറ്റ് ചെയ്യുക'}}};
window.saveAppOnlySettings=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const value={homeSlider:f.has('app_home_slider'),dynamicCards:f.has('app_dynamic_cards'),search:f.has('app_search'),bottomNav:f.has('app_bottom_nav'),pushNotifications:f.has('app_push_notifications'),launchingSoonEnabled:f.has('app_launching_soon_enabled'),launchingSoonText:String(f.get('app_launching_soon_text')??'').trim(),launchingSoonInfo:String(f.get('app_launching_soon_info')||'').trim(),maintenance:f.has('app_maintenance'),maintenanceMessage:String(f.get('app_maintenance_message')||'').trim(),versionNotice:String(f.get('app_version_notice')||'').trim(),latestVersionCode:Math.max(0,parseInt(f.get('app_latest_version_code'),10)||0),minimumSupportedVersionCode:Math.max(0,parseInt(f.get('app_minimum_version_code'),10)||0),forceUpdate:f.has('app_force_update'),updateMessage:String(f.get('app_update_message')||'').trim()};
 if(value.forceUpdate&&value.minimumSupportedVersionCode===0)return alert('Force Update ഓൺ ചെയ്യുമ്പോൾ Minimum Version Code നൽകണം.');
 if(value.minimumSupportedVersionCode>0&&(value.latestVersionCode===0||value.minimumSupportedVersionCode>value.latestVersionCode))return alert('Minimum Version Code, Latest Version Code-നേക്കാൾ കൂടുതലാകരുത്.');
 const btn=e.currentTarget.querySelector('button');if(btn){btn.disabled=true;btn.textContent='സേവ് ചെയ്യുന്നു…'}
 try{const {error}=await sb.from('settings').upsert({key:'app_only_settings',value});if(error)throw error;toast('Only App ക്രമീകരണങ്ങൾ സേവ് ചെയ്തു');await refreshAll()}
 catch(err){alert('ആപ്പ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യാനായില്ല: '+(err.message||err));if(btn){btn.disabled=false;btn.textContent='📱 ആപ്പ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക'}}
};
window.checkHomeSliderFiles=input=>{
 const current=JSON.parse(document.querySelector('[name="existing_images"]')?.value||'[]'),removed=[...document.querySelectorAll('[name="remove_image"]:checked')].map(x=>Number(x.value)),kept=current.filter((_,i)=>!removed.includes(i));
 const files=[...(input.files||[])].filter(x=>x&&x.size),hint=document.getElementById('home-slider-file-hint'),cards=document.getElementById('home-slider-new-captions');
 if(files.length+kept.length>5){input.value='';if(cards)cards.innerHTML='';if(hint)hint.textContent='ആകെ 5 ബാനറുകൾ മാത്രം അനുവദിക്കും.';return}
 if(files.some(file=>file.size>5*1024*1024)){input.value='';if(cards)cards.innerHTML='';if(hint)hint.textContent='ഓരോ ചിത്രത്തിന്റെയും വലുപ്പം 5 MB-ൽ താഴെയായിരിക്കണം.';return}
 if(cards)cards.innerHTML=files.map((file,index)=>'<div class="home-slider-new-card"><div class="home-slider-crop-preview" style="width:100%;aspect-ratio:16/9;overflow:hidden;background:transparent"><img style="display:block;width:100%;height:100%;object-fit:cover;transform-origin:center" id="home-slider-preview-'+index+'" alt="ബാനർ പ്രിവ്യൂ '+(index+1)+'"></div><label>Push Notification സന്ദേശം<input type="text" name="new_caption_'+index+'" maxlength="3000" placeholder="Push Notification-ൽ അയയ്ക്കേണ്ട സന്ദേശം"></label><label>Zoom <input type="range" min="100" max="220" value="100" step="5" data-crop-zoom="'+index+'" oninput="updateHomeSliderCropPreview('+index+')"></label><label>ഇടത് / വലത് <input type="range" min="0" max="100" value="50" data-crop-x="'+index+'" oninput="updateHomeSliderCropPreview('+index+')"></label><label>മുകളിൽ / താഴെ <input type="range" min="0" max="100" value="50" data-crop-y="'+index+'" oninput="updateHomeSliderCropPreview('+index+')"></label></div>').join('');
 files.forEach((file,index)=>{const img=document.getElementById('home-slider-preview-'+index);if(img){img.src=URL.createObjectURL(file);img.onload=()=>updateHomeSliderCropPreview(index)}});
 if(hint)hint.textContent=files.length+' പുതിയ ബാനർ(കൾ). Crop ക്രമീകരിച്ച് സേവ് ചെയ്യാം.';
};
window.updateHomeSliderCropPreview=index=>{
 const img=document.getElementById('home-slider-preview-'+index);if(!img)return;
 const zoom=Number(document.querySelector('[data-crop-zoom="'+index+'"]')?.value||100),x=Number(document.querySelector('[data-crop-x="'+index+'"]')?.value||50),y=Number(document.querySelector('[data-crop-y="'+index+'"]')?.value||50);
 img.style.transform='scale('+zoom/100+')';img.style.objectPosition=x+'% '+y+'%';
};
async function makeHomeSliderCrop(file,index,prefix=''){
 const bitmap=await createImageBitmap(file),ratio=16/9;
 const group=prefix==='existing'?'existing':prefix==='slot'?'slot':'';
 const zoomSelector=group?'[data-'+group+'-crop-zoom="'+index+'"]':'[data-crop-zoom="'+index+'"]';
 const xSelector=group?'[data-'+group+'-crop-x="'+index+'"]':'[data-crop-x="'+index+'"]';
 const ySelector=group?'[data-'+group+'-crop-y="'+index+'"]':'[data-crop-y="'+index+'"]';
 const zoom=Math.max(1,Number(document.querySelector(zoomSelector)?.value||100)/100);
 let sw=bitmap.width,sh=bitmap.height;if(sw/sh>ratio)sw=sh*ratio;else sh=sw/ratio;sw/=zoom;sh/=zoom;
 const x=Number(document.querySelector(xSelector)?.value||50)/100,y=Number(document.querySelector(ySelector)?.value||50)/100;
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=675;
 const ctx=canvas.getContext('2d');if(!ctx){bitmap.close?.();throw new Error('ചിത്രം പ്രോസസ് ചെയ്യാൻ കഴിഞ്ഞില്ല.')}
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(bitmap,(bitmap.width-sw)*x,(bitmap.height-sh)*y,sw,sh,0,0,1200,675);bitmap.close?.();
 // Prefer efficient WebP while retaining the full 1200×675 display resolution.
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>{
  if(blob&&blob.type==='image/webp'){resolve(blob);return}
  canvas.toBlob(jpeg=>jpeg?resolve(jpeg):reject(new Error('ചിത്രം കംപ്രസ് ചെയ്യാൻ കഴിഞ്ഞില്ല.')),'image/jpeg',.88);
 },'image/webp',.84));
}
async function uploadHomeSliderOptimized(blob){
 const webp=blob.type==='image/webp',type=webp?'image/webp':'image/jpeg',ext=webp?'webp':'jpg';
 const path='home-slider/'+Date.now()+'-'+Math.random().toString(36).slice(2,9)+'.'+ext;
 const {error}=await sb.storage.from('images').upload(path,blob,{contentType:type,upsert:false});
 if(error)throw error;
 return sb.storage.from('images').getPublicUrl(path).data.publicUrl;
}
window.checkHomeSliderSlot=(input,index)=>{
 const file=input.files?.[0],img=document.getElementById('home-slider-slot-preview-'+index),empty=document.getElementById('home-slider-slot-empty-'+index),hint=document.getElementById('home-slider-file-hint');
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){input.value='';if(hint)hint.textContent='JPG, PNG, WebP ചിത്രങ്ങൾ മാത്രം അനുവദിക്കും.';return}
 if(file.size>5*1024*1024){input.value='';if(hint)hint.textContent='ഓരോ ചിത്രവും 5 MB-ൽ താഴെയായിരിക്കണം.';return}
 const url=URL.createObjectURL(file),old=img?.dataset.previewObjectUrl;
 if(img){img.onload=()=>{if(old)URL.revokeObjectURL(old);img.dataset.previewObjectUrl=url;};img.src=url;img.style.display='block';}
 if(empty)empty.style.display='none';
 ['zoom','x','y'].forEach(k=>{const el=document.querySelector('[data-slot-crop-'+k+'="'+index+'"]');if(el)el.dataset.edited='1'});
 if(hint)hint.textContent='ബാനർ '+(index+1)+'-ന്റെ പ്രിവ്യൂ ലഭിച്ചു. Zoom, സ്ഥാനം എന്നിവ ക്രമീകരിക്കാം.';
};
window.updateHomeSliderSlotCrop=index=>{
 const img=document.getElementById('home-slider-slot-preview-'+index);if(!img)return;
 const zoom=Number(document.querySelector('[data-slot-crop-zoom="'+index+'"]')?.value||100);
 const x=Number(document.querySelector('[data-slot-crop-x="'+index+'"]')?.value||50),y=Number(document.querySelector('[data-slot-crop-y="'+index+'"]')?.value||50);
 img.style.transform='scale('+zoom/100+')';img.style.objectPosition=x+'% '+y+'%';
 ['zoom','x','y'].forEach(k=>{const el=document.querySelector('[data-slot-crop-'+k+'="'+index+'"]');if(el)el.dataset.edited='1'});
};
async function makeHomeHeroCrop(file,form){
 const device=form.dataset.heroDevice==='desktop'?'desktop':'mobile';
 const target=device==='desktop'?{w:1600,h:435}:{w:1080,h:498};
 const bitmap=await createImageBitmap(file);
 const ratio=target.w/target.h,zoom=Math.max(1,Number(form.elements.crop_zoom?.value||100)/100);
 let sw=bitmap.width,sh=bitmap.height;
 if(sw/sh>ratio)sw=sh*ratio;else sh=sw/ratio;
 sw/=zoom;sh/=zoom;
 const maxX=Math.max(0,bitmap.width-sw),maxY=Math.max(0,bitmap.height-sh);
 const sx=maxX*(Number(form.elements.crop_x?.value??50)/100);
 const sy=maxY*(Number(form.elements.crop_y?.value??50)/100);
 const canvas=document.createElement('canvas');canvas.width=target.w;canvas.height=target.h;
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,target.w,target.h);bitmap.close?.();
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('ചിത്രം ക്രോപ്പ് ചെയ്യാൻ കഴിഞ്ഞില്ല.')),'image/jpeg',.92));
}
async function renderHomeHeroCrop(form){
 const input=form.querySelector('[name="hero_file"]'),file=input?.files?.[0];if(!file)return;
 const device=form.dataset.heroDevice==='desktop'?'desktop':'mobile';
 const img=document.getElementById('home-hero-'+device+'-preview');
 const status=document.getElementById('home-hero-'+device+'-preview-status');
 const blob=await makeHomeHeroCrop(file,form),url=URL.createObjectURL(blob);
 const previous=img?.dataset.previewObjectUrl;
 if(img){img.onload=()=>{if(previous)URL.revokeObjectURL(previous);img.dataset.previewObjectUrl=url;};img.onerror=()=>URL.revokeObjectURL(url);img.src=url;}
 if(status)status.textContent='Crop Preview · '+(device==='desktop'?'1600 × 435':'1080 × 498')+' px · Zoom / സ്ഥാനം മാറ്റി പരിശോധിക്കുക.';
}
window.updateHomeHeroCrop=e=>{
 const form=e.currentTarget.closest('form');if(!form)return;
 renderHomeHeroCrop(form).catch(err=>console.error('Banner crop preview failed',err));
};
window.previewHomeHeroImage=e=>{
 const input=e.currentTarget,form=input.closest('form'),device=form&&form.dataset.heroDevice==='desktop'?'desktop':'mobile';
 const file=input.files&&input.files[0];if(!file)return;
 const status=document.getElementById('home-hero-'+device+'-preview-status');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){alert('JPG, PNG, WebP ചിത്രങ്ങൾ മാത്രം അപ്‌ലോഡ് ചെയ്യാം.');input.value='';return}
 if(file.size>15*1024*1024){alert('ഒറിജിനൽ ചിത്രം 15 MB-ൽ താഴെയായിരിക്കണം.');input.value='';return}
 form.elements.crop_zoom.value=100;form.elements.crop_x.value=50;form.elements.crop_y.value=50;
 renderHomeHeroCrop(form).catch(err=>alert(err.message||'Preview തയ്യാറാക്കാനായില്ല.'));
 if(status)status.textContent='ചിത്രം തിരഞ്ഞെടുത്തു. Zoom, Horizontal, Vertical സ്കെയിലുകൾ ഉപയോഗിച്ച് crop ക്രമീകരിക്കുക.';
};
window.removeHomeHeroImage=async device=>{
 if(!['desktop','mobile'].includes(device))return;
 if(!confirm((device==='desktop'?'Desktop':'Mobile')+' ബാനർ നീക്കണോ?'))return;
 try{
  const key='home_hero_image_'+device,oldUrl=device==='desktop'?homeHeroImageDesktop():homeHeroImageMobile();
  const {error}=await sb.from('settings').upsert({key,value:''});if(error)throw error;
  await removeHomeHeroImageIfUnused(oldUrl);
  toast((device==='desktop'?'Desktop':'Mobile')+' ബാനർ നീക്കി.');await refreshAll();
 }catch(err){alert('ബാനർ നീക്കാനായില്ല: '+(err.message||err))}
};
window.saveHomeHeroText=async e=>{e.preventDefault();const form=e.currentTarget,fd=new FormData(form),keys=['home_hero_title_desktop','home_hero_subtitle_desktop','home_hero_title_mobile','home_hero_subtitle_mobile'];const rows=keys.map(key=>({key,value:String(fd.get(key)||'').trim()}));const btn=form.querySelector('button');if(btn){btn.disabled=true;btn.textContent='സേവ് ചെയ്യുന്നു…'}try{const {error}=await sb.from('settings').upsert(rows);if(error)throw error;toast('Desktop, Mobile ബാനർ ടെക്സ്റ്റുകൾ അപ്ഡേറ്റ് ചെയ്തു.');await refreshAll()}catch(err){alert('ടെക്സ്റ്റുകൾ സേവ് ചെയ്യാനായില്ല: '+(err.message||err));if(btn){btn.disabled=false;btn.textContent='ടെക്സ്റ്റുകൾ സേവ് ചെയ്യുക'}}};
window.saveHomeHeroImage=async e=>{
 e.preventDefault();const form=e.currentTarget,f=new FormData(form),device=form.dataset.heroDevice==='desktop'?'desktop':'mobile';
 const key='home_hero_image_'+device,oldUrl=device==='desktop'?homeHeroImageDesktop():homeHeroImageMobile();
 const file=f.get('hero_file'),btn=form.querySelector('#home-hero-'+device+'-save');
 if(btn){btn.disabled=true;btn.textContent='ക്രോപ്പ് ചെയ്ത് സേവ് ചെയ്യുന്നു…'}
 let uploaded='',saved=false;
 try{
  if(!file||!file.size)throw new Error('പുതിയ ചിത്രം തിരഞ്ഞെടുക്കുക.');
  if(file.size>15*1024*1024)throw new Error('ഒറിജിനൽ ചിത്രം 15 MB-ൽ താഴെയായിരിക്കണം.');
  const cropped=await makeHomeHeroCrop(file,form);
  const storagePath='home-hero-'+device+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
  const {error:uploadError}=await sb.storage.from('images').upload(storagePath,cropped,{contentType:'image/jpeg',upsert:false});
  if(uploadError)throw uploadError;
  uploaded=sb.storage.from('images').getPublicUrl(storagePath).data.publicUrl;
  const {error}=await sb.from('settings').upsert({key,value:uploaded});if(error)throw error;saved=true;
  if(oldUrl!==uploaded){try{await removeHomeHeroImageIfUnused(oldUrl)}catch(cleanupError){console.warn('Old banner image cleanup failed:',cleanupError);toast('പുതിയ ബാനർ സേവ് ചെയ്തു; പഴയ ഫയൽ നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല.')}}
  toast((device==='desktop'?'Desktop':'Mobile')+' ബാനർ crop ചെയ്ത് അപ്ഡേറ്റ് ചെയ്തു.');await refreshAll();
 }catch(err){
  if(uploaded&&!saved)await removeEventStorageImages([uploaded]);
  if(btn){btn.disabled=false;btn.textContent=device==='desktop'?'Desktop ചിത്രം സേവ് ചെയ്യുക':'Mobile ചിത്രം സേവ് ചെയ്യുക'}
  alert('ചിത്രം സേവ് ചെയ്യാനായില്ല: '+(err.message||err))
 }
};
async function cleanupOrphanedHomeSliderFiles(){
 const [{data:settingsRows,error:settingsError},{data:itemRows,error:itemError}]=await Promise.all([sb.from('settings').select('value'),sb.from('items').select('image_url,gallery_images')]);
 if(settingsError||itemError)throw settingsError||itemError;
 const references=new Set();const scan=value=>{if(typeof value==='string'){const trimmed=value.trim();if((trimmed.startsWith('[')||trimmed.startsWith('{'))){try{const parsed=JSON.parse(trimmed);if(parsed!==value){scan(parsed);return}}catch{}}const path=storageImagePath(value);if(path.startsWith('home-slider/'))references.add(path)}else if(Array.isArray(value))value.forEach(scan);else if(value&&typeof value==='object')Object.values(value).forEach(scan)};
 (settingsRows||[]).forEach(row=>scan(row.value));(itemRows||[]).forEach(row=>{scan(row.image_url);scan(row.gallery_images)});
 // Paginate the dedicated slider folder so older files beyond the first 1,000 are not left behind.
 const files=[];for(let offset=0;;offset+=1000){const {data,error}=await sb.storage.from('images').list('home-slider',{limit:1000,offset,sortBy:{column:'created_at',order:'asc'}});if(error)throw error;const page=data||[];files.push(...page);if(page.length<1000)break;}
 const paths=files.filter(file=>file.name&&file.metadata).map(file=>'home-slider/'+file.name).filter(path=>!references.has(path));
 for(let i=0;i<paths.length;i+=1000){const {error}=await sb.storage.from('images').remove(paths.slice(i,i+1000));if(error)throw error;}
 const activeUrls=[...references].map(path=>sb.storage.from('images').getPublicUrl(path).data.publicUrl);
 const {data:captionRows,error:captionReadError}=await sb.from('home_slider_push_captions').select('image_url');if(captionReadError)throw captionReadError;
 const staleCaptions=(captionRows||[]).map(row=>row.image_url).filter(url=>storageImagePath(url).startsWith('home-slider/')&&!activeUrls.includes(url));
 if(staleCaptions.length){const {error}=await sb.from('home_slider_push_captions').delete().in('image_url',staleCaptions);if(error)throw error;}
 return paths.length;
}
window.saveHomeSliderSlot=async(index,button,forceRemove=false)=>{
  const slot=Number(index);if(!Number.isInteger(slot)||slot<0||slot>4)return;
  const card=button?.closest('.home-slider-slot');if(!card)return;
  const file=card.querySelector('[name="slot_file_'+slot+'"]')?.files?.[0]||null;
  const caption=String(card.querySelector('[name="slot_caption_'+slot+'"]')?.value||'').trim();
  const remove=!!forceRemove;
  if(remove&&!homeSliderItems()[slot]?.url){alert('ഈ സ്ലോട്ടിൽ നീക്കം ചെയ്യാൻ ചിത്രം ഇല്ല.');return}
  if(!remove&&!file&&!homeSliderItems()[slot]?.url){alert('ആദ്യം ഒരു ചിത്രം തിരഞ്ഞെടുക്കുക.');return}
  // Notification caption is optional; banners without one upload silently.
  if(button){button.disabled=true;button.textContent=remove?'നീക്കുന്നു…':'സേവ് ചെയ്യുന്നു…'}
  let uploaded='',saved=false;
  try{
   const {data:setting,error:readError}=await sb.from('settings').select('value').eq('key','home_slider_images').maybeSingle();if(readError)throw readError;
   const current=homeSliderItems(setting?.value),old=current[slot]||{url:''};let url=old.url||'';
   if(remove)url='';else if(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('JPG, PNG, WebP ചിത്രങ്ങൾ മാത്രം അനുവദിക്കും.');if(file.size>5*1024*1024)throw new Error('ഒറിജിനൽ ചിത്രം 5 MB-ൽ താഴെയായിരിക്കണം.');const blob=await makeHomeSliderCrop(file,slot,'slot');url=await uploadHomeSliderOptimized(blob);uploaded=url;}
   const next=current.slice();if(remove)next.splice(slot,1);else if(url)next[slot]={url};
   const clean=next.filter(x=>x?.url).slice(0,9),oldCaption=String(A.sliderCaptions?.[old.url]||'').trim();
   const changed=remove||url!==old.url||caption!==oldCaption;
   // Send a push only for a newly uploaded/replaced banner with a non-empty caption.
   if(clean.length&&!remove&&url!==old.url&&caption)clean[0]._push_events=[...(clean[0]._push_events||[]),{event_id:crypto.randomUUID(),image_url:url,caption}];
   const {error:saveError}=await sb.from('settings').upsert({key:'home_slider_images',value:clean});if(saveError)throw saveError;saved=true;
   if(remove||old.url!==url){if(old.url){const {error:capError}=await sb.from('home_slider_push_captions').delete().eq('image_url',old.url);if(capError)console.warn('Old caption cleanup failed:',capError)}}
   if(!remove&&url){const {error:capError}=await sb.from('home_slider_push_captions').upsert({image_url:url,caption,updated_at:new Date().toISOString()},{onConflict:'image_url'});if(capError)throw capError;}
   await cleanupOrphanedHomeSliderFiles();toast('ബാനർ '+(slot+1)+' മാത്രം സേവ് ചെയ്തു.');await refreshAll();A.tab='homeslider';aRender();
  }catch(err){if(uploaded&&!saved)await removeEventStorageImages([uploaded]);if(button){button.disabled=false;button.textContent=remove?'🗑️ Remove':'Submit / സേവ്'}alert('ബാനർ '+(slot+1)+' സേവ് ചെയ്യാനായില്ല: '+(err.message||err));}
};
window.downloadBackup=async (type,btn)=>{
  const tables=type==='all'?['categories','items','messages','settings']:[type];
  const allowed=['categories','items','messages','settings'];
  if(!tables.every(t=>allowed.includes(t)))return alert('തെറ്റായ ബാക്കപ്പ് വിഭാഗം.');
  if(btn){btn.disabled=true;btn.textContent='ബാക്കപ്പ് തയ്യാറാക്കുന്നു…'}
  try{
    const result={site:'punnukaran.cv',created_at:new Date().toISOString(),format_version:1,data:{}};
    for(const table of tables){
      let rows=[],from=0,step=1000;
      while(true){
        const {data,error}=await sb.from(table).select('*').range(from,from+step-1);
        if(error)throw error;
        const batch=data||[];rows.push(...batch);
        if(batch.length<step)break;
        from+=step;
      }
      result.data[table]=rows;
    }
    const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='punnukaran-'+(type==='all'?'full-':type+'-')+'backup-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast('ബാക്കപ്പ് ഡൗൺലോഡ് ആരംഭിച്ചു');
  }catch(err){console.error('Backup failed',err);alert('ബാക്കപ്പ് തയ്യാറാക്കാനായില്ല: '+(err?.message||'അജ്ഞാത പിശക്'))}
  finally{if(btn){btn.disabled=false;btn.textContent=type==='all'?'⬇️ പൂർണ്ണ ബാക്കപ്പ് (JSON)':'വീണ്ടും ഡൗൺലോഡ്'}}
};
window.backup=()=>downloadBackup('all');

// Keep transient background errors from replacing the entire page.
// Critical data-loading failures are handled inside route(); unexpected errors are logged.
const festivalStyle=document.createElement('style');
festivalStyle.textContent=`
.event-gallery{margin:18px 0}.event-gallery h3{margin:0 0 10px}
.event-gallery-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.event-gallery-grid img{width:100%;height:150px;object-fit:cover;border-radius:13px;border:1px solid var(--line);background:var(--cream)}
.event-admin-gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.event-admin-thumb{min-width:0}.event-admin-thumb img{width:100%;height:90px;object-fit:cover;border-radius:9px;display:block;margin-bottom:5px}
.event-admin-thumb .btn{width:100%;justify-content:center}.festival-color-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.festival-color-controls label{font-size:13px}.festival-color-controls input[type=color]{display:block;width:100%;height:42px;padding:3px;border:1px solid var(--line);border-radius:9px}.festival-display-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.festival-display-controls .chk{font-size:13px;display:flex;align-items:center;gap:6px}
.festival-slide-link{min-height:66px}.festival-photo-mini{gap:6px}
#punnukaran-festival-side-gif{position:fixed;z-index:80;right:8px;top:52%;transform:translateY(-50%);display:block;width:clamp(68px,13vw,118px);max-height:34vh;border:2px solid var(--festival-accent,#d6b45e);border-radius:13px;overflow:hidden;box-shadow:0 5px 22px #0003;background:#fff}
#punnukaran-festival-side-gif img{display:block;width:100%;max-height:34vh;object-fit:contain}
.festival-gif-admin{display:grid;gap:8px;padding:10px;border:1px solid var(--line);border-radius:12px}
.festival-gif-preview{width:110px;max-height:130px;object-fit:contain;border-radius:8px;background:#fff}
@media(min-width:560px){.event-gallery-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.event-gallery-grid img{height:180px}}
`;
festivalStyle.textContent+=`
#punnukaran-festival-side-gif{
 position:fixed;z-index:1200;right:10px;top:calc(76px + env(safe-area-inset-top,0px));
 width:min(245px,68vw);height:112px;pointer-events:none;overflow:visible;
 display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-start;
 background:transparent!important;border:0!important;border-radius:0!important;
 box-shadow:none!important;animation:pkXmasPopup 8s ease-out forwards;
}
#punnukaran-festival-side-gif .pk-xmas-message{
 color:#b51f2b;font-weight:900;font-size:clamp(15px,4vw,19px);
 line-height:1.45;text-align:right;text-shadow:0 1px 0 #fff,0 2px 8px #fff;
 animation:pkXmasText 8s ease-out forwards;
}
#punnukaran-festival-side-gif .pk-xmas-santa{
 position:absolute;right:-12px;bottom:-8px;font-size:54px;line-height:1;
 filter:drop-shadow(0 3px 3px rgba(0,0,0,.16));
 animation:pkXmasSanta 7.2s cubic-bezier(.35,.05,.7,.95) forwards;
}
@keyframes pkXmasSanta{
 0%{transform:translate(115px,28px) rotate(8deg);opacity:0}
 12%{opacity:1}
 78%{transform:translate(-170px,-8px) rotate(-5deg);opacity:1}
 100%{transform:translate(-285px,-24px) rotate(-8deg);opacity:0}
}
@keyframes pkXmasText{0%,82%{opacity:1}100%{opacity:0}}
@keyframes pkXmasPopup{0%,82%{opacity:1}100%{opacity:0}}
@media(prefers-reduced-motion:reduce){
 #punnukaran-festival-side-gif .pk-xmas-santa{animation:none;opacity:1}
 #punnukaran-festival-side-gif{animation:none}
}
`;
festivalStyle.textContent+=`
#punnukaran-festival-side-gif{
 position:fixed!important;z-index:1200!important;right:0;top:38%;
 width:clamp(118px,34vw,170px);height:auto;max-height:38vh;
 margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
 background:transparent!important;box-shadow:none!important;overflow:visible!important;
 pointer-events:none;animation:pkXmasGifTravel 8s cubic-bezier(.25,.7,.25,1) forwards!important;
}
#punnukaran-festival-side-gif img{
 display:block;width:100%;height:auto;max-height:38vh;object-fit:contain;
 border:0!important;border-radius:0!important;background:transparent!important;
}
@keyframes pkXmasGifTravel{
 0%{transform:translateX(110vw);opacity:0}
 14%{transform:translateX(0);opacity:1}
 72%{transform:translateX(0);opacity:1}
 100%{transform:translateX(-115vw);opacity:0}
}
@media(prefers-reduced-motion:reduce){
 #punnukaran-festival-side-gif{animation:none!important;right:8px;top:40%;opacity:1}
}
`;
festivalStyle.textContent+=`
.home-content>.home-rotator{all:unset!important;display:block!important;position:relative!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;margin:7px 0 10px!important;padding:0!important;border:0!important;border-width:0!important;border-style:none!important;border-color:transparent!important;border-radius:0!important;outline:0!important;box-shadow:none!important;background:none!important;overflow:hidden!important}
.home-content>.home-rotator:before,.home-content>.home-rotator:after{content:none!important;display:none!important}
.home-rotator .home-slide-window{display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;background:none!important;overflow:hidden!important}
.home-rotator .home-slide-track{display:flex!important;flex-wrap:nowrap!important;gap:0!important;width:max-content!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;background:none!important;transition:transform .65s ease;will-change:transform}
.home-rotator .home-slide{display:flex!important;flex-direction:column!important;flex:0 0 100%!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;gap:0!important;padding:0!important;margin:0!important;border:0!important;border-width:0!important;border-style:none!important;border-radius:0!important;outline:0!important;box-shadow:none!important;background:none!important;overflow:hidden!important}
.home-rotator .home-slide img{display:block!important;width:100%!important;height:auto!important;aspect-ratio:16/9!important;object-fit:cover!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;background:none!important}
.home-rotator .home-slide-caption{display:block;width:100%;box-sizing:border-box;padding:4px 6px;background:#102b55;color:#fff;font-size:11px;font-weight:700;line-height:1.25;text-align:center;overflow-wrap:anywhere}
.home-rotator .home-feature-slide{position:relative;aspect-ratio:16/9;align-items:center;justify-content:center;text-align:center;padding:clamp(18px,5vw,42px)!important;box-sizing:border-box;background:linear-gradient(125deg,#102b55 0%,#244b78 58%,#b58a4b 150%)!important;color:#fff}
.home-rotator .home-feature-slide:before{content:"";position:absolute;inset:10px;border:1px solid rgba(255,255,255,.2);pointer-events:none}
.home-rotator .home-feature-content{position:relative;z-index:1;max-width:680px;margin:auto}
.home-rotator .home-feature-icon{display:block;font-size:clamp(25px,5vw,42px);line-height:1.1;margin-bottom:7px}
.home-rotator .home-feature-kicker{font-size:clamp(9px,1.8vw,12px);letter-spacing:.08em;color:#f1d7a3;font-weight:700;margin-bottom:8px}
.home-rotator .home-feature-slide h2{margin:0;color:#fff;font-size:clamp(21px,4.7vw,38px);line-height:1.2;font-weight:900}
.home-rotator .home-feature-slide p{margin:8px 0 0;color:#f3f5f8;font-size:clamp(11px,2.2vw,16px);line-height:1.4}
.home-rotator .home-feature-popular{background:linear-gradient(125deg,#173b62 0%,#315c7a 65%,#a77c43 150%)!important}
.home-rotator .home-feature-new{background:linear-gradient(125deg,#102b55 0%,#285a62 70%,#b58a4b 150%)!important}
@media(min-width:768px){.home-rotator .home-slide{flex-basis:100%!important;width:100%!important;max-width:100%!important}.home-rotator .home-slide-caption{font-size:12px;padding:5px 7px}}
@media(prefers-reduced-motion:reduce){.home-rotator .home-slide-track{transition:none}}

/* Final override: homepage image slider must have no decorative frame or fill. */
.home-content section.home-rotator,
.home-content>.home-rotator,
.home-content>.home-rotator .home-slide-window,
.home-content>.home-rotator .home-slide-track,
.home-content>.home-rotator .home-slide,
.home-content>.home-rotator .home-slide-image,
.home-content>.home-rotator .home-slide img{
  border:0!important;border-width:0!important;border-style:none!important;border-color:transparent!important;
  outline:0!important;box-shadow:none!important;background:transparent!important;background-color:transparent!important;
  border-radius:0!important;
}
.home-content>.home-rotator,
.home-content>.home-rotator *{
  -webkit-tap-highlight-color:transparent;
}
.home-content>.home-rotator:before,
.home-content>.home-rotator:after,
.home-content>.home-rotator .home-slide:before,
.home-content>.home-rotator .home-slide:after{
  content:none!important;display:none!important;border:0!important;background:transparent!important;box-shadow:none!important;
}
`;


festivalStyle.textContent+=`
/* Professional visual system for the three homepage information slides. */
#app .home-rotator .home-feature-slide{
 position:relative!important;isolation:isolate!important;overflow:hidden!important;
 display:flex!important;flex:0 0 100%!important;width:100%!important;max-width:100%!important;
 height:auto!important;min-height:0!important;aspect-ratio:16/9!important;box-sizing:border-box!important;
 border-radius:20px!important;padding:clamp(16px,3.2vw,34px)!important;
 box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),0 16px 34px rgba(9,24,45,.16)!important;
}
#app .home-rotator .home-feature-today{
 background:radial-gradient(circle at 88% 12%,rgba(133,226,191,.24),transparent 30%),linear-gradient(118deg,#082f3b 0%,#105d59 58%,#167d70 100%)!important;
}
#app .home-rotator .home-feature-popular{
 background:radial-gradient(circle at 88% 12%,rgba(128,169,255,.25),transparent 31%),linear-gradient(118deg,#111d3d 0%,#263d70 58%,#315b8d 100%)!important;
}
#app .home-rotator .home-feature-new{
 background:radial-gradient(circle at 88% 12%,rgba(220,185,255,.22),transparent 31%),linear-gradient(118deg,#29213f 0%,#49345f 58%,#675078 100%)!important;
}
#app .home-rotator .home-feature-slide::before{
 width:clamp(150px,24vw,260px)!important;height:clamp(150px,24vw,260px)!important;
 right:-8%!important;top:-52%!important;border:1px solid rgba(255,255,255,.17)!important;
 background:rgba(255,255,255,.035)!important;
}
#app .home-rotator .home-feature-slide::after{
 width:clamp(90px,15vw,160px)!important;height:clamp(90px,15vw,160px)!important;
 right:12%!important;bottom:-68%!important;border:1px solid rgba(255,255,255,.12)!important;
 background:rgba(255,255,255,.035)!important;
}
#app .home-rotator .home-feature-content{
 position:relative!important;z-index:1!important;display:grid!important;
 grid-template-columns:clamp(42px,5vw,58px) minmax(0,1fr)!important;
 grid-template-rows:auto auto auto!important;align-items:center!important;
 column-gap:clamp(10px,2vw,18px)!important;row-gap:7px!important;
 width:100%!important;max-width:880px!important;margin:0 auto!important;
}
#app .home-rotator .home-feature-content::before{
 grid-column:2!important;grid-row:1!important;justify-self:start!important;
 padding:4px 9px!important;border:1px solid rgba(255,255,255,.23)!important;
 border-radius:999px!important;background:rgba(255,255,255,.10)!important;
 color:rgba(255,255,255,.9)!important;font-size:clamp(9px,1.2vw,11px)!important;
 line-height:1.2!important;font-weight:800!important;letter-spacing:.055em!important;
}
#app .home-feature-today .home-feature-content::before{content:"TODAY'S SPOTLIGHT"!important}
#app .home-feature-popular .home-feature-content::before{content:"SEARCH TREND · 8 HOURS"!important}
#app .home-feature-new .home-feature-content::before{content:"LATEST ADDITIONS"!important}
#app .home-rotator .home-feature-icon{
 grid-column:1!important;grid-row:1 / span 3!important;
 width:clamp(42px,5vw,58px)!important;height:clamp(42px,5vw,58px)!important;
 border-radius:17px!important;border:1px solid rgba(255,255,255,.3)!important;
 background:rgba(255,255,255,.13)!important;color:#fff!important;
 font-size:clamp(20px,2.6vw,28px)!important;
 box-shadow:0 8px 20px rgba(0,0,0,.14)!important;backdrop-filter:blur(8px)!important;
}
#app .home-rotator .home-feature-slide h2{
 grid-column:2!important;grid-row:2!important;margin:0!important;
 font-size:clamp(18px,3vw,29px)!important;line-height:1.22!important;
 letter-spacing:-.015em!important;font-weight:900!important;
}
#app .home-rotator .home-feature-entries{
 grid-column:2!important;grid-row:3!important;min-width:0!important;
 display:flex!important;flex-direction:column!important;gap:7px!important;
 margin:2px 0 0!important;text-align:left!important;
}
#app .home-rotator .home-feature-entry{
 display:flex!important;flex-direction:column!important;gap:3px!important;
 min-width:0!important;padding:8px 11px!important;
 border:1px solid rgba(255,255,255,.16)!important;border-left:3px solid rgba(255,255,255,.62)!important;
 border-radius:10px!important;background:rgba(255,255,255,.105)!important;
 box-shadow:0 5px 14px rgba(0,0,0,.08)!important;backdrop-filter:blur(5px)!important;
}
#app .home-rotator .home-feature-entry b{
 color:#fff!important;font-size:clamp(12px,1.8vw,17px)!important;
 font-weight:850!important;line-height:1.3!important;overflow-wrap:anywhere!important;
}
#app .home-rotator .home-feature-entry span{
 color:rgba(255,255,255,.82)!important;font-size:clamp(10px,1.35vw,13px)!important;
 line-height:1.3!important;overflow-wrap:anywhere!important;
}
#app .home-rotator .home-feature-today .home-feature-entry{
 border-left-color:#8de0bd!important;background:rgba(255,255,255,.13)!important;
}
#app .home-rotator .home-feature-popular .home-feature-entries{
 display:flex!important;align-items:flex-start!important;max-width:540px!important;
}
#app .home-rotator .home-feature-popular .home-feature-entry{
 min-width:min(100%,360px)!important;padding:11px 18px!important;
 border:1px solid rgba(190,215,255,.32)!important;border-left:4px solid #9ac6ff!important;
 border-radius:13px!important;background:linear-gradient(100deg,rgba(255,255,255,.17),rgba(255,255,255,.08))!important;
}
#app .home-rotator .home-feature-popular .home-feature-entry b{
 font-size:clamp(18px,3.4vw,30px)!important;letter-spacing:.01em!important;
}
#app .home-rotator .home-feature-popular .home-feature-entry span{display:none!important}
#app .home-rotator .home-feature-entries-list{
 display:flex!important;flex-direction:column!important;gap:5px!important;
 max-width:650px!important;margin:0!important;
}
#app .home-rotator .home-feature-entries-list .home-feature-entry{
 display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;
 align-items:center!important;gap:10px!important;padding:5px 10px!important;
 border-left:3px solid #d6b8ff!important;border-radius:8px!important;
}
#app .home-rotator .home-feature-entries-list .home-feature-entry b{font-size:clamp(11px,1.6vw,15px)!important}
#app .home-rotator .home-feature-entries-list .home-feature-entry span{
 text-align:right!important;font-size:clamp(9px,1.25vw,12px)!important;
}
@media(max-width:600px){
 #app .home-rotator .home-feature-slide{padding:13px 12px!important;border-radius:15px!important}
 #app .home-rotator .home-feature-content{grid-template-columns:38px minmax(0,1fr)!important;column-gap:9px!important;row-gap:5px!important}
 #app .home-rotator .home-feature-icon{width:36px!important;height:36px!important;border-radius:12px!important;font-size:18px!important}
 #app .home-rotator .home-feature-content::before{font-size:8px!important;padding:3px 7px!important}
 #app .home-rotator .home-feature-slide h2{font-size:clamp(16px,4.5vw,21px)!important}
 #app .home-rotator .home-feature-entries{gap:5px!important}
 #app .home-rotator .home-feature-entry{padding:6px 8px!important}
 #app .home-rotator .home-feature-entry b{font-size:12px!important}
 #app .home-rotator .home-feature-entry span{font-size:10px!important}
 #app .home-rotator .home-feature-popular .home-feature-entry{padding:9px 12px!important}
 #app .home-rotator .home-feature-popular .home-feature-entry b{font-size:21px!important}
 #app .home-rotator .home-feature-entries-list .home-feature-entry{grid-template-columns:minmax(0,1fr)!important;gap:2px!important}
 #app .home-rotator .home-feature-entries-list .home-feature-entry span{text-align:left!important}
}
@media(max-width:360px){
 #app .home-rotator .home-feature-slide{padding:11px 9px!important}
 #app .home-rotator .home-feature-content{grid-template-columns:33px minmax(0,1fr)!important;column-gap:7px!important}
 #app .home-rotator .home-feature-icon{width:32px!important;height:32px!important;font-size:16px!important}
 #app .home-rotator .home-feature-slide h2{font-size:15px!important}
}
`;

festivalStyle.textContent+=`
#app .admin-move-item{touch-action:manipulation;-webkit-user-select:none;user-select:none}
#app .admin-move-target{touch-action:manipulation;min-height:88px;padding:14px;justify-content:center;cursor:pointer}
#app .admin-move-target:focus-visible{outline:3px solid #b98a25;outline-offset:2px}
#app .admin-move-targets{margin:10px 0 18px}
`;
/* Admin panel layout and category-first information workflow */
festivalStyle.textContent+=`
#app.admin-shell,#app .admin-shell{width:min(100% - 24px,1040px)!important;margin-inline:auto!important}
#app .admin-dashboard{max-width:1040px!important;margin-inline:auto!important}
#app .admin-tabs{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))!important;gap:8px!important;margin:14px 0 18px!important}
#app .admin-tabs button{min-height:42px!important;padding:9px 10px!important;white-space:normal!important;line-height:1.3!important}
#app .admin-item-filter{background:#fff!important;border:1px solid #d9e0e9!important;border-radius:15px!important;padding:14px!important;margin:0 0 12px!important;box-shadow:0 3px 12px rgba(20,40,70,.045)!important}
#app .admin-filter-heading{display:flex!important;justify-content:space-between!important;align-items:baseline!important;gap:8px!important;margin-bottom:10px!important;color:#172943!important}
#app .admin-filter-heading small,#app .admin-item-toolbar small{display:block!important;color:#64748b!important;font-size:12px!important}
#app .admin-filter-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))!important;gap:10px!important}
#app .admin-filter-level{display:flex!important;flex-direction:column!important;gap:5px!important}
#app .admin-filter-level span{font-size:12px!important;font-weight:700!important;color:#46566d!important}
#app .admin-filter-level select{width:100%!important;min-width:0!important;min-height:44px!important;border:1px solid #cbd5e1!important;border-radius:9px!important;padding:9px 10px!important;background:#fff!important}
#app .admin-item-toolbar{display:flex!important;justify-content:space-between!important;align-items:center!important;gap:12px!important;padding:12px 14px!important;background:#f5f7fa!important;border:1px solid #e1e7ef!important;border-radius:12px!important;margin:10px 0!important}
#app .admin-item-toolbar>div{min-width:0!important}
#app .admin-item-search{margin:10px 0!important}
#app .admin-item-search input{width:100%!important;min-height:44px!important}
#app .admin-item-row{display:flex!important;justify-content:space-between!important;align-items:center!important;gap:12px!important;margin:8px 0!important}
#app .admin-item-main{display:flex!important;flex-direction:column!important;gap:4px!important;min-width:0!important}
#app .admin-item-main small{color:#64748b!important}
#app .admin-dashboard .row{max-width:100%!important;box-sizing:border-box!important}
#app .admin-dashboard .f{max-width:780px!important}
@media(max-width:600px){
 #app .admin-tabs{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}
 #app .admin-tabs button{font-size:12px!important;min-width:0!important}
 #app .admin-item-filter{padding:11px!important}
 #app .admin-filter-grid{grid-template-columns:minmax(0,1fr)!important}
 #app .admin-filter-heading{align-items:flex-start!important;flex-direction:column!important;gap:2px!important}
 #app .admin-item-toolbar{align-items:stretch!important;flex-direction:column!important}
 #app .admin-item-toolbar .btn{width:100%!important;justify-content:center!important}
 #app .admin-item-row{align-items:stretch!important;flex-direction:column!important}
 #app .admin-item-row .acts{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important}
 #app .admin-item-row .acts .btn{min-width:0!important;padding:8px 5px!important;font-size:12px!important}
}
`;
/* Final lock: information cards and uploaded banners share one identical 16:9 frame. */
festivalStyle.textContent+=`
#app .home-rotator .home-slide-window{
 height:auto!important;min-height:0!important;max-height:none!important;overflow:hidden!important;
}
#app .home-rotator .home-slide-track{
 height:auto!important;align-items:stretch!important;
}
#app .home-rotator .home-slide-track>.home-slide,
#app .home-rotator .home-slide-track>.home-feature-slide,
#app .home-rotator .home-slide-track>.home-slide-image{
 flex:0 0 var(--home-slide-width)!important;width:var(--home-slide-width)!important;
 max-width:var(--home-slide-width)!important;min-width:0!important;
 height:auto!important;min-height:0!important;max-height:none!important;
 aspect-ratio:16/9!important;box-sizing:border-box!important;overflow:hidden!important;
}
#app .home-rotator .home-slide-track>.home-slide-image{
 position:relative!important;display:block!important;padding:0!important;
}
#app .home-rotator .home-slide-track>.home-slide-image>img{
 position:absolute!important;inset:0!important;display:block!important;
 width:100%!important;height:100%!important;max-height:none!important;
 aspect-ratio:auto!important;object-fit:cover!important;margin:0!important;
}
#app .home-rotator .home-slide-track>.home-feature-slide{
 display:flex!important;align-items:center!important;justify-content:center!important;
}
`;
festivalStyle.textContent+="\n/* Final desktop-only half-size typography for info slides 2 and 3.\n   Appended after every other homepage style so it cannot be overridden. */\n@media(min-width:1024px){\n #app .home-rotator .home-feature-popular .home-feature-content,\n #app .home-rotator .home-feature-new .home-feature-content{\n  grid-template-columns:28px minmax(0,1fr)!important;column-gap:8px!important;row-gap:4px!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-icon,\n #app .home-rotator .home-feature-new .home-feature-icon{\n  width:28px!important;height:28px!important;font-size:16px!important;border-radius:9px!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-content::before,\n #app .home-rotator .home-feature-new .home-feature-content::before{\n  font-size:5.5px!important;line-height:1.1!important;padding:2px 4px!important;\n }\n #app .home-rotator .home-feature-popular h2,\n #app .home-rotator .home-feature-new h2{\n  font-size:clamp(9px,1.5vw,14.5px)!important;line-height:1.15!important;\n  letter-spacing:0!important;margin:0!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-entries,\n #app .home-rotator .home-feature-new .home-feature-entries{\n  gap:3px!important;margin:1px 0 0!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-entry{\n  min-width:0!important;max-width:180px!important;padding:5px 9px!important;\n  border-radius:7px!important;border-left-width:2px!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-entry b{\n  font-size:clamp(9px,1.7vw,15px)!important;line-height:1.1!important;\n }\n #app .home-rotator .home-feature-new .home-feature-entry{\n  padding:3px 5px!important;gap:1px!important;border-radius:5px!important;\n  border-left-width:2px!important;\n }\n #app .home-rotator .home-feature-new .home-feature-entries-list .home-feature-entry b{\n  font-size:clamp(5.5px,.8vw,7.5px)!important;line-height:1.1!important;\n }\n #app .home-rotator .home-feature-new .home-feature-entries-list .home-feature-entry span{\n  font-size:clamp(4.5px,.675vw,6px)!important;line-height:1.1!important;\n }\n #app .home-rotator .home-feature-popular .home-feature-entries>p,\n #app .home-rotator .home-feature-new .home-feature-entries>p{\n  font-size:5px!important;line-height:1.1!important;margin:1px 0!important;\n }\n}";
festivalStyle.textContent+="\n/* Organize each latest-addition item: name first, place directly below. */\n@media(min-width:1024px){\n #app .home-rotator .home-feature-new .home-feature-entries-list .home-feature-entry{\n  display:flex!important;flex-direction:column!important;align-items:flex-start!important;\n  justify-content:center!important;width:100%!important;min-width:0!important;\n  padding:4px 6px!important;gap:2px!important;text-align:left!important;box-sizing:border-box!important;\n }\n #app .home-rotator .home-feature-new .home-feature-entries-list .home-feature-entry b{\n  display:block!important;width:100%!important;text-align:left!important;\n  font-size:clamp(7px,.9vw,9px)!important;line-height:1.15!important;overflow-wrap:anywhere!important;\n }\n #app .home-rotator .home-feature-new .home-feature-entries-list .home-feature-entry span{\n  display:block!important;width:100%!important;text-align:left!important;\n  font-size:clamp(6px,.75vw,7.5px)!important;line-height:1.15!important;overflow-wrap:anywhere!important;\n }\n}";

/* Match the first information slide typography to the compact desktop sizing of slides 2 and 3. */
festivalStyle.textContent+="\n@media(min-width:1024px){\n #app .home-rotator .home-feature-today .home-feature-content{grid-template-columns:28px minmax(0,1fr)!important;column-gap:8px!important;row-gap:4px!important;}\n #app .home-rotator .home-feature-today .home-feature-icon{width:28px!important;height:28px!important;font-size:16px!important;border-radius:9px!important;}\n #app .home-rotator .home-feature-today .home-feature-content::before{font-size:5.5px!important;line-height:1.1!important;padding:2px 4px!important;}\n #app .home-rotator .home-feature-today h2{font-size:clamp(9px,1.5vw,14.5px)!important;line-height:1.15!important;letter-spacing:0!important;margin:0!important;}\n #app .home-rotator .home-feature-today .home-feature-entries{gap:3px!important;margin:1px 0 0!important;}\n #app .home-rotator .home-feature-today .home-feature-entry{min-width:0!important;max-width:100%!important;padding:3px 5px!important;gap:1px!important;border-radius:5px!important;border-left-width:2px!important;box-sizing:border-box!important;}\n #app .home-rotator .home-feature-today .home-feature-entry b{display:block!important;width:100%!important;font-size:clamp(7px,.9vw,9px)!important;line-height:1.15!important;overflow-wrap:anywhere!important;}\n #app .home-rotator .home-feature-today .home-feature-entry span{display:block!important;width:100%!important;font-size:clamp(6px,.75vw,7.5px)!important;line-height:1.15!important;overflow-wrap:anywhere!important;}\n #app .home-rotator .home-feature-today .home-feature-entries>p{font-size:5px!important;line-height:1.1!important;margin:1px 0!important;}\n}";

/* Mobile first-screen spacing: keep the banner, search and first six categories visible together. */
festivalStyle.textContent+=`
@media(max-width:767px){
 #app .home-content{padding-top:5px!important;padding-bottom:10px!important}
 #app .home-content>.home-rotator{
  margin:4px 0 7px!important;width:100%!important;
 }
 #app .home-rotator .home-feature-slide{
  aspect-ratio:16/9!important;padding:11px 10px!important;border-radius:14px!important;
 }
 #app .home-rotator .home-feature-content{row-gap:4px!important;column-gap:8px!important}
 #app .home-rotator .home-feature-entry{padding:5px 7px!important}
 #app .home-rotator .home-feature-entry b{font-size:11px!important}
 #app .home-rotator .home-feature-entry span{font-size:9px!important}
 #app .home-content>.home-search-first{
  margin:7px auto 10px!important;padding:0!important;
 }
 #app .home-content>.home-search-first .sbox{min-height:48px!important;gap:6px!important}
 #app .home-content>.home-search-first .sbox input{
  min-height:46px!important;padding:6px 10px!important;font-size:15px!important;
 }
 #app .home-content>.home-search-first .sbox .search-submit{
  min-height:46px!important;padding:5px 7px!important;font-size:14px!important;
 }
 #app .home-categories-first{margin-top:0!important}
 #app .home-categories-first .launch-note{margin:0 0 7px!important;padding:4px 11px!important;font-size:10px!important}
 #app .home-categories-first .home-section-head{margin:0 1px 8px!important;padding-bottom:5px!important}
 #app .home-categories-first .home-section-head h2{font-size:1.02rem!important;line-height:1.35!important}
 #app .home-categories-first .home-category-grid{
  grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;
 }
 #app .home-categories-first .home-category-grid .tile{
  min-height:91px!important;height:auto!important;padding:8px 7px!important;
  border-radius:15px!important;display:flex!important;flex-direction:column!important;
  align-items:center!important;justify-content:center!important;text-align:center!important;
  gap:4px!important;box-sizing:border-box!important;
 }
 #app .home-categories-first .home-category-grid .tile .ic{
  font-size:1.45rem!important;line-height:1!important;margin:0 0 2px!important;
 }
 #app .home-categories-first .home-category-grid .tile .tile-name{
  display:block!important;font-size:.82rem!important;line-height:1.28!important;
  font-weight:800!important;overflow-wrap:anywhere!important;
 }
 #app .home-categories-first>.add-info-card{
  margin:14px auto 16px!important;padding:12px 10px!important;gap:8px!important;
 }
}
@media(max-width:390px){
 #app .home-rotator .home-feature-slide{padding:9px 8px!important}
 #app .home-categories-first .home-category-grid{gap:7px!important}
 #app .home-categories-first .home-category-grid .tile{min-height:86px!important;padding:7px 5px!important}
 #app .home-categories-first .home-category-grid .tile .tile-name{font-size:.77rem!important}
}
`;

/* Tighten oversized vertical gaps on the mobile homepage. */
festivalStyle.textContent+=`
@media(max-width:767px){
 #app .home-content .home-categories-first>.home-category-grid{
  row-gap:7px!important;column-gap:8px!important;
 }
 #app .home-content .home-categories-first>.home-category-grid .tile{
  min-height:92px!important;padding:8px 7px!important;gap:5px!important;
 }
 #app .home-content .home-categories-first>.home-category-grid .tile .tile-icon{
  width:34px!important;height:34px!important;flex:0 0 34px!important;
 }
 #app .home-content .home-categories-first>.home-category-grid .tile .tile-icon svg{
  width:19px!important;height:19px!important;
 }
 #app .home-content .home-categories-first>.home-category-grid .tile .tile-name{
  font-size:.80rem!important;line-height:1.3!important;
 }
 #app .home-content .home-categories-first>.add-info-card{
  margin:11px auto 12px!important;padding:11px 12px!important;
  gap:8px!important;border-radius:14px!important;
 }
 #app .home-content .home-categories-first>.add-info-card .add-info-copy b{
  font-size:.86rem!important;line-height:1.35!important;
 }
 #app .home-content .home-categories-first>.add-info-card .add-info-button{
  min-height:39px!important;padding:7px 11px!important;font-size:.79rem!important;
 }
 #app .home-content .home-categories-first>.add-info-card+.home-category-grid{
  margin-top:0!important;
 }
}
@media(max-width:390px){
 #app .home-content .home-categories-first>.home-category-grid .tile{min-height:86px!important}
 #app .home-content .home-categories-first>.add-info-card{margin:9px auto 10px!important;padding:9px 10px!important}
}
`;

/* Premium navy-and-gold search treatment */
festivalStyle.textContent+=`
#app .home-search-first{max-width:780px;margin:14px auto 18px!important;padding:7px!important;border:1px solid rgba(216,182,91,.72)!important;border-radius:24px!important;background:linear-gradient(135deg,#fffdf6 0%,#f5f0df 100%)!important;box-shadow:0 9px 24px rgba(23,41,67,.11),inset 0 1px 0 #fff!important}
#app .home-search-first .search-autocomplete{width:100%!important}
#app .home-search-first .sbox{min-height:60px!important;align-items:center!important;gap:8px!important;padding:5px!important;border:1px solid #d9c58c!important;border-radius:18px!important;background:#fff!important;box-shadow:inset 0 1px 3px rgba(23,41,67,.05)!important;overflow:hidden!important}
#app .home-search-first .sbox input{min-width:0!important;min-height:48px!important;padding:10px 14px!important;border:0!important;outline:0!important;background:transparent!important;color:#172943!important;font-size:16px!important;font-weight:600!important}
#app .home-search-first .sbox input::placeholder{color:#788397!important;font-weight:400!important;opacity:1}
#app .home-search-first .sbox .search-submit{min-height:48px!important;padding:0 20px!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;border:0!important;border-radius:13px!important;background:linear-gradient(135deg,#203b60,#14263f)!important;color:#f5d987!important;font-weight:800!important;box-shadow:0 3px 8px rgba(23,41,67,.2)!important;transition:transform .18s ease,box-shadow .18s ease!important}
#app .home-search-first .sbox .search-submit:active{transform:scale(.97)!important}
#app .home-search-first .search-suggestions{border:1px solid #d8c27a!important;border-radius:15px!important;box-shadow:0 12px 28px rgba(23,41,67,.18)!important}
#app .home-search-first .search-suggestions>a{padding:11px 14px!important}
@media(min-width:768px){
 #app .home-search-first{margin:18px auto 22px!important;padding:9px!important}
 #app .home-search-first .sbox{min-height:66px!important}
 #app .home-search-first .sbox input{font-size:17px!important;padding-left:18px!important}
 #app .home-search-first .sbox .search-submit{min-width:132px!important;font-size:15px!important}
}
@media(max-width:767px){
 #app .home-search-first{margin:7px auto 10px!important;padding:4px!important;border-radius:19px!important}
 #app .home-search-first .sbox{min-height:51px!important;padding:3px!important;gap:4px!important;border-radius:15px!important}
 #app .home-search-first .sbox input{min-height:43px!important;padding:6px 9px!important;font-size:14px!important}
 #app .home-search-first .sbox .search-submit{min-height:43px!important;padding:0 11px!important;gap:5px!important;border-radius:11px!important;font-size:13px!important}
}
`;
/* Daily Engagement card: one automatic slide plus nine admin banners. */
festivalStyle.textContent+=`
#app .home-rotator .home-feature-daily{padding:0!important;background:linear-gradient(135deg,#571b2b,#182b46)!important;color:#fff!important;}
#app .home-daily-card{width:100%;height:100%;box-sizing:border-box;padding:12px 14px;display:flex;flex-direction:column;gap:8px;overflow:hidden;}
#app .home-daily-card>header{display:flex;align-items:center;gap:9px;min-height:28px;}
#app .home-daily-card>header>span{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:rgba(255,255,255,.15);font-size:18px;}
#app .home-daily-card>header small{display:block;color:#f2d88e;font-size:8px;font-weight:800;letter-spacing:.12em;}
#app .home-daily-card>header h2{margin:1px 0 0;color:#fff;font-size:clamp(13px,2vw,18px);line-height:1.2;}
#app .home-daily-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;min-height:0;flex:1;}
#app .home-daily-block{min-width:0;min-height:0;padding:6px 8px;border:1px solid rgba(255,255,255,.2);border-radius:9px;background:rgba(255,255,255,.09);overflow:hidden;}
#app .home-daily-block h3{margin:0 0 4px;color:#f4d98e;font-size:clamp(9px,1.2vw,12px);line-height:1.25;}
#app .home-daily-block .home-feature-entries{display:flex;flex-direction:column;gap:2px;margin:0;}
#app .home-daily-block .home-feature-entry{display:flex;flex-direction:column;gap:0;padding:2px 4px;border:0;border-left:2px solid rgba(244,217,142,.8);border-radius:3px;background:rgba(255,255,255,.08);}
#app .home-daily-block .home-feature-entry b{color:#fff;font-size:clamp(8px,1vw,10px);line-height:1.15;}
#app .home-daily-block .home-feature-entry span{color:rgba(255,255,255,.75);font-size:clamp(7px,.85vw,9px);line-height:1.1;}
#app .home-daily-block>p{margin:0;color:rgba(255,255,255,.8);font-size:9px;}
#app .home-daily-question{display:block;color:#fff;font-size:clamp(9px,1vw,11px);line-height:1.25;margin-bottom:4px;}
#app .home-daily-options{display:flex;flex-wrap:wrap;gap:4px;}
#app .home-daily-vote{padding:4px 7px;border:1px solid rgba(244,217,142,.7);border-radius:6px;background:#f4d98e;color:#172943;font-size:clamp(8px,.9vw,10px);font-weight:800;}
@media(max-width:600px){#app .home-daily-card{padding:9px;gap:6px;}#app .home-daily-grid{gap:5px;}#app .home-daily-block{padding:5px 6px;}#app .home-daily-block h3{font-size:9px;}#app .home-daily-block .home-feature-entry b{font-size:8px;}#app .home-daily-block .home-feature-entry span{font-size:7px;}#app .home-daily-vote{font-size:8px;padding:3px 5px;}}
`;
document.head.appendChild(festivalStyle);
// Christmas greeting popup and fixed Santa GIF are intentionally disabled.

window.addEventListener('error',e=>{
  console.error('Punnukaran runtime error:',e?.message||e);
});
window.addEventListener('unhandledrejection',e=>{
  console.warn('Punnukaran background promise rejected:',e?.reason||e);
});
route();