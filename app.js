const CFG=window.PK_CONFIG||{};
if(!window.supabase?.createClient) throw new Error('Supabase library did not load');
if(!CFG.SUPABASE_URL||!CFG.SUPABASE_KEY) throw new Error('Supabase configuration is missing');
const sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_KEY);
let passwordRecovery=false;
sb.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){passwordRecovery=true;setTimeout(()=>{history.replaceState({},'','/admin?reset=1');adminView()},0)}});
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MONTHS=['ജനുവരി','ഫെബ്രുവരി','മാർച്ച്','ഏപ്രിൽ','മേയ്','ജൂൺ','ജൂലൈ','ഓഗസ്റ്റ്','സെപ്റ്റംബർ','ഒക്ടോബർ','നവംബർ','ഡിസംബർ'];
let CATS=[],ITEMS=[],SET={},CM={},ITEM_COUNT=0,ACTIVE_EVENT=null,festivalExpiryTimer=null;

const img=u=>u?(/^https?:/.test(u)?u:'/'+u):'';
const digits=p=>String(p||'').replace(/\D/g,'');
const wa=p=>{let d=digits(p);if(d.length==10)d='91'+d;return d};
const fdate=d=>new Date(d).toLocaleDateString('ml-IN',{day:'numeric',month:'long',year:'numeric'});
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
function visible(c){let n=0;while(c){if(c.hidden)return false;if(c.parent_id==null)return true;c=CM[c.parent_id];if(++n>20)return false}return false}
function chain(id){const a=[];let c=CM[id],n=0;while(c&&n++<20){a.unshift(c);c=CM[c.parent_id]}return a}
// Visiting cards are for individual service providers, not shops or institutions.
function isVisitingCardEligible(categoryId){return chain(categoryId).some(c=>[4,7,59,162,163].includes(Number(c.id)))}
const label=id=>chain(id).map(c=>c.name).join(' › ');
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
function searchTextMatch(haystack,term){
 const h=String(haystack||'').toLocaleLowerCase(),t=String(term||'').toLocaleLowerCase().trim();
 if(!t)return false;
 const words=t.split(/\s+/).filter(Boolean);
 return h.includes(t)||words.every(w=>h.includes(w));
}
function categorySearchMatch(c,term){
 const aliases=SEARCH_ALIASES[c.id]||'';
 return searchTextMatch(label(c.id)+' '+c.name+' '+aliases,term);
}
function categoryDepth(c){let d=0;while(c?.parent_id!=null&&d<20){d++;c=CM[c.parent_id]}return d;}
function suggestionSort(a,b){return categoryDepth(b)-categoryDepth(a)||(Number(a.sort)||0)-(Number(b.sort)||0)||(a.id-b.id);}

const PUBLIC_ITEM_FIELDS='id,category_id,title,subtitle,place,phone,whatsapp,map_url,month,body,fields,image_url,gallery_images,theme_until,theme_palette,unconfirmed,status,hidden,created_at,updated_at';
const PUBLIC_CARD_FIELDS='id,category_id,title,subtitle,place,image_url,gallery_images,unconfirmed,updated_at';
async function loadPublic(){
  const [c,i,s]=await Promise.all([
    sb.from('categories').select('id,parent_id,name,icon,kind,image_url,sort,hidden').eq('hidden',false).order('sort').order('id'),
    sb.from('items').select(PUBLIC_CARD_FIELDS,{count:'planned'}).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(8),
    sb.from('settings').select('key,value')]);
  if(c.error)throw c.error;if(i.error)throw i.error;if(s.error)throw s.error;
  const allCats=c.data||[];
  const allMap=Object.fromEntries(allCats.map(x=>[x.id,x]));
  const excludedNames=new Set(['നമ്മുടെ നാട്','പുന്നയൂരിന്റെ ചരിത്രം','പഴയകാല ചിത്രങ്ങളും ഓർമകളും']);
  const excludedRoots=new Set(allCats.filter(x=>x.parent_id==null&&excludedNames.has(String(x.name||'').trim())).map(x=>x.id));
  const belongsToExcludedRoot=x=>{let n=0;while(x&&n++<20){if(excludedRoots.has(x.id))return true;x=allMap[x.parent_id]}return false};
  CM=allMap;
  CATS=allCats.filter(x=>visible(x)&&!belongsToExcludedRoot(x));
  CM=Object.fromEntries(CATS.map(x=>[x.id,x]));
  ITEMS=(i.data||[]).filter(x=>CM[x.category_id]);ITEM_COUNT=i.count??ITEMS.length;
  SET=Object.fromEntries((s.data||[]).map(r=>[r.key,r.value]));
  const eventCategoryIds=CATS.filter(c=>topCategoryId(c.id)===3).map(c=>c.id);
  ACTIVE_EVENT=null;
  if(eventCategoryIds.length){
    const ev=await sb.from('items').select('id,category_id,title,subtitle,place,image_url,gallery_images,theme_until,theme_palette,updated_at').in('category_id',eventCategoryIds).eq('status','published').eq('hidden',false).or('theme_until.gt.'+new Date().toISOString()+',theme_palette->>annual.eq.true').order('updated_at',{ascending:false}).limit(10);
    if(ev.error)throw ev.error;
    ACTIVE_EVENT=(ev.data||[]).find(x=>x.theme_palette?.preset!=='christmas'&&x.theme_palette?.enabled!==false&&((Array.isArray(x.gallery_images)&&x.gallery_images.length)||x.theme_palette?.greetingGif||x.theme_palette?.sideGif))||null;
  }
  applyFestivalTheme();
}

const eventImages=item=>Array.isArray(item?.gallery_images)?item.gallery_images.filter(u=>typeof u==='string'&&(u.startsWith('https://')||u.startsWith('http://'))):[];
const randomEventImage=item=>{const images=eventImages(item);if(!images.length)return '';const p=item?.theme_palette||{};if(p.random===false&&Number.isInteger(p.cover)&&images[p.cover])return images[p.cover];return images[Math.floor(Math.random()*images.length)]};
const crumbs=(id,last)=>`<div class="crumbs"><a data-l href="/">ഹോം</a>${chain(id).map((c,k,a)=>` › ${k==a.length-1&&!last?esc(c.name):`<a data-l href="/c/${c.id}">${esc(c.name)}</a>`}`).join('')}${last?' › '+esc(last):''}</div>`;
const card=i=>{const cover=i.image_url||randomEventImage(i);return `<a data-l href="/i/${i.id}" class="card">${cover?`<img loading="lazy" decoding="async" src="${esc(img(cover))}" alt="">`:`<span class="ph">${esc((CM[i.category_id]||{}).icon||'📍')}</span>`}<div class="ci"><b>${esc(i.title)}</b>${i.subtitle?`<span>${esc(i.subtitle)}</span>`:''}${i.place?`<span>📍 ${esc(i.place)}</span>`:''}${i.unconfirmed?'<em class="unc">സ്ഥിരീകരിച്ചിട്ടില്ല</em>':''}</div></a>`};
// Banner images are reserved for top-level categories only; subcategories use icons only.
const categoryImage=c=>{if(c.parent_id!==null&&c.parent_id!==undefined)return '';return (c.id===3&&ACTIVE_EVENT&&ACTIVE_EVENT.theme_palette?.category!==false?randomEventImage(ACTIVE_EVENT):'')||c.image_url||({2:'pk-paddy.jpg',8:'pk-bus.jpg'}[c.id]||'')};
const iconSpecs={
  home:{color:'#3b9b78',bg:'#e8f6ef',svg:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'},
  history:{color:'#b88745',bg:'#fbf3e5',svg:'<path d="M4 5h16v15H4z"/><path d="M8 3v4m8-4v4M8 11h8m-8 4h5"/>'},
  festival:{color:'#d58a52',bg:'#fff1e8',svg:'<path d="M12 3v3m0 0 2-2m-2 2-2-2M5 10h14l-1 10H6z"/><path d="M8 14h.01M12 14h.01M16 14h.01"/>'},
  worker:{color:'#638b70',bg:'#edf5ed',svg:'<path d="m14 6 4-3 3 3-3 4"/><path d="m13 7 4 4-7 7a2 2 0 0 1-3-3z"/><path d="m5 5 4 4m-5 1 4 4"/>'},
  shop:{color:'#bd8750',bg:'#fbf2e8',svg:'<path d="M4 10h16v10H4zM3 10l2-6h14l2 6"/><path d="M3 10a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/><path d="M9 20v-5h6v5"/>'},
  health:{color:'#d16f78',bg:'#fff0f1',svg:'<path d="M4 20V7l8-4 8 4v13"/><path d="M12 9v7m-3.5-3.5h7"/>'},
  vehicle:{color:'#5d91c2',bg:'#edf5fc',svg:'<path d="M3 13h18l-2-6H6z"/><path d="M5 13v5h14v-5m-11 5v2m8-2v2"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/>'},
  bus:{color:'#5a9b9a',bg:'#eaf6f4',svg:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M5 13h14M8 7h8M8 17h.01M16 17h.01M8 21v1m8-1v1"/>'},
  office:{color:'#8a82b8',bg:'#f1effa',svg:'<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4"/>'},
  school:{color:'#6593c5',bg:'#edf4fc',svg:'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v6c3 3 9 3 12 0v-6m4-2v7"/>'},
  worship:{color:'#9b86b5',bg:'#f5f0fa',svg:'<path d="M4 20h16M6 17h12M7 17V9h10v8M5 9h14L12 3z"/>'},
  emergency:{color:'#d66f68',bg:'#fff0ed',svg:'<path d="M12 3 21 19H3z"/><path d="M12 9v5m0 3h.01"/>'},
  gallery:{color:'#9b8bc2',bg:'#f3f0fb',svg:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 5 6"/>'},
  phone:{color:'#579a83',bg:'#eaf6f0',svg:'<path d="M7 3h10v18H7z"/><path d="M10 6h4m-3 12h2"/>'},
  club:{color:'#6f9f86',bg:'#edf6f0',svg:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.5-3.5 2.5-5.5 6-5.5s5.5 2 6 5.5m0-4c3.5-.5 5.5 1 6 4"/>'},
  barber:{color:'#8d83b8',bg:'#f3f0fa',svg:'<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="m8 8 12 10M8 16 20 6"/>'},
  forest:{color:'#57966d',bg:'#edf7ef',svg:'<path d="m12 3 5 7h-3l4 6h-5v5h-2v-5H6l4-6H7z"/>'},
  snake:{color:'#65a66c',bg:'#eff8ec',svg:'<path d="M5 7c2-3 6-3 8 0s-1 6 2 8 5 0 5-2-2-3-4-2"/><circle cx="5" cy="7" r="1.5"/><path d="M16 11h.01"/>'},
  dog:{color:'#bd8a58',bg:'#fbf3e9',svg:'<path d="M7 9 4 6 3 11l3 2m11-4 3-3 1 5-3 2"/><path d="M6 11c0-3 2.5-5 6-5s6 2 6 5v5a6 6 0 0 1-12 0z"/><circle cx="9" cy="13" r=".7"/><circle cx="15" cy="13" r=".7"/><path d="M10 17q2 2 4 0"/>'},
  location:{color:'#62a18b',bg:'#eaf6f0',svg:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'},
  foodstall:{color:'#d58b4e',bg:'#fff3e8',svg:'<path d="M3 10h18l-2 10H5z"/><path d="M4 10 6 4h12l2 6"/><path d="M3 10a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/><path d="M9 20v-5h6v5M12 4V2"/>'},
  homemade:{color:'#6b9c68',bg:'#edf7e9',svg:'<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>'},
  pickle:{color:'#78a85b',bg:'#f0f7e8',svg:'<path d="M8 4h8v2l1 2v10a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V8l1-2z"/><path d="M8 8h8M10 12h.01M14 15h.01M11 18h.01"/>'},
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
  tileworker:{color:'#8b9b69',bg:'#f2f6e8',svg:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'},
  ac:{color:'#579eb6',bg:'#eaf7fb',svg:'<path d="M12 2v20M4 7l16 10M4 17 20 7M9 4l3 3 3-3M9 20l3-3 3 3"/>'},
  cleaning:{color:'#67a58a',bg:'#edf8f2',svg:'<path d="M9 3h6l1 4H8zM10 7v4l-4 9h12l-4-9V7M9 14h6"/>'}

};
function categoryIcon(c){
 const n=String(c.name||'').toLowerCase();
 let key=({
  1:'home',2:'history',3:'festival',4:'worker',5:'shop',6:'health',7:'vehicle',8:'bus',9:'office',10:'school',11:'worship',12:'emergency',13:'gallery',14:'phone',96:'barber',97:'club',
  25:'festival',26:'worship',27:'festival',28:'festival',29:'festival',30:'festival',
  31:'electrician',32:'plumber',33:'carpenter',34:'painter',35:'welder',36:'mechanic',37:'construction',38:'tileworker',39:'ac',41:'cleaning',42:'other',112:'clothing',132:'tileworker',133:'construction',135:'worker',139:'gallery',142:'festival',143:'construction',145:'foodstall',146:'construction',
  43:'shop',44:'foodstall',45:'foodstall',46:'foodstall',47:'clothing',48:'phone',49:'phone',50:'mechanic',51:'construction',52:'health',53:'other',103:'foodstall',107:'office',108:'vehicle',109:'office',113:'shop',114:'shop',115:'shop',116:'vehicle',117:'other',118:'other',119:'festival',120:'other',121:'gallery',122:'vehicle',123:'construction',124:'construction',125:'other',126:'other',127:'construction',128:'vehicle',130:'office',131:'construction',134:'construction',136:'foodstall',141:'health',147:'foodstall',148:'foodstall',152:'clothing',153:'festival',154:'worship',155:'vehicle',156:'foodstall',157:'vehicle',158:'club',159:'foodstall',160:'construction',161:'homemade',
  54:'health',55:'health',56:'health',57:'health',58:'health',59:'health',60:'emergency',140:'health',162:'health',163:'health',
  61:'vehicle',62:'vehicle',63:'vehicle',64:'bus',67:'vehicle',68:'vehicle',69:'vehicle',
  70:'location',71:'location',72:'location',73:'location',95:'location',
  74:'office',75:'office',76:'homemade',77:'phone',78:'electrician',79:'other',80:'office',
  81:'school',82:'school',83:'school',84:'school',85:'worship',86:'school',
  87:'worship',88:'worship',89:'worship',90:'worship',
  91:'emergency',92:'emergency',93:'emergency',94:'phone',104:'forest',105:'snake',106:'dog',
  110:'mechanic',111:'mechanic',129:'mechanic',99:'pickle',100:'cake',101:'clothing',102:'other',150:'homemade',151:'other'
 })[c.id];
 if(!key){
  if(/ഇലക്ട്രീഷ്യൻ|ഇലക്ട്രിക്കൽ/.test(n))key='electrician';
  else if(/പ്ലംബർ|പ്ലംബിംഗ്/.test(n))key='plumber';
  else if(/ആശാരി|കാർപെന്റർ|മരപ്പണി|മരമില്ല്|മര മിൽ/.test(n))key='carpenter';
  else if(/പെയിന്റർ|പെയിന്റിംഗ്/.test(n))key='painter';
  else if(/വെൽഡർ|വെൽഡിംഗ്/.test(n))key='welder';
  else if(/മെക്കാനിക്|വർക്ക്ഷോപ്പ്/.test(n))key='mechanic';
  else if(/ടൈൽ|ഇന്റർലോക്ക്|സ്ലാബ് മതിൽ|കെട്ടിട നിർമ്മാണ|ബിൽഡിംഗ് മെറ്റീരിയൽ/.test(n))key='construction';
  else if(/എസി ടെക്നീഷ്യൻ|എയർ കണ്ടീഷൻ/.test(n))key='ac';
  else if(/ക്ലീനിംഗ്|ഹെൽപ്പർ|തൊഴിലാളി|ഡ്രൈവർ/.test(n))key='worker';
  else if(/ടെയ്ലർ|തയ്യൽ|തുണി|വസ്ത്രം|ബാഗ്/.test(n))key='clothing';
  else if(/ഫോട്ടോഗ്രാഫ|ചിത്രം|ഫോട്ടോ|ഗാലറി/.test(n))key='gallery';
  else if(/പന്തൽ|ഉത്സവ|പെരുന്നാൾ|നേർച്ച|ആഘോഷ|പരിപാടി|ഇവന്റ്|വിവാഹം|ഓഡിറ്റോറിയം|ഹാൾ/.test(n))key='festival';
  else if(/കിണർ/.test(n))key='construction';
  else if(/മത്സ്യ|ഫിഷ്/.test(n))key='foodstall';
  else if(/വനം വകുപ്പ്|ഫോറസ്റ്റ്/.test(n))key='forest';
  else if(/പാമ്പ് പിടുത്ത|സ്നേക്ക്/.test(n))key='snake';
  else if(/പട്ടി പിടുത്ത|നായ പിടുത്ത|ഡോഗ്/.test(n))key='dog';
  else if(/അച്ചാർ|കേക്ക്|ബേക്കറി|ഭക്ഷണം|ഹോട്ടൽ|റെസ്റ്റോറന്റ്|കാറ്ററിംഗ്|തട്ടുകട|ജ്യൂസ്|ഫാസ്റ്റ് ഫുഡ്|പലചരക്ക്|പച്ചക്കറി/.test(n))key='foodstall';
  else if(/ഫ്ലവർ|പൂക്കട|ജ്വല്ലറി|ഗ്ലാസ്|ചെരുപ്പ്|ഗിഫ്റ്റ്|ഫാൻസി|കട|ഷോപ്പ്|മാർക്കറ്റ്/.test(n))key='shop';
  else if(/മതപരമായ സാധനങ്ങൾ|പള്ളി|ക്ഷേത്ര|ആരാധന|മസ്ജിദ്/.test(n))key='worship';
  else if(/സ്പോർട്സ്|കായിക|ക്ലബ്ബ്|സന്നദ്ധ സംഘടന|യുവജന|ആർട്സ്|ഫുട്ബോൾ|ക്രിക്കറ്റ്|വോളിബോൾ/.test(n))key='club';
  else if(/കാർ ഷോറൂം|കാർ ഡീറ്റെയിലിംഗ്|പുക പരിശോധന|കാർ$|ഓട്ടോ|ട്രാവലർ|ടൂറിസ്റ്റ്|ജീപ്പ്|പിക്കപ്പ്|ലോറി|ടിപ്പർ|വാഹനം|ബൈക്ക്|സൈക്കിൾ/.test(n))key='vehicle';
  else if(/ബസ്|യാത്ര|റൂട്ട്/.test(n))key='bus';
  else if(/ആശുപത്രി|ക്ലിനിക്|ഡോക്ടർ|ലാബ്|ഫാർമസി|മെഡിക്കൽ|ആംബുലൻസ്|നഴ്സ്|ഫിസിയോ/.test(n))key='health';
  else if(/സ്കൂൾ|കോളേജ്|മദ്രസ|നഴ്സറി|വിദ്യാഭ്യാസ|ട്യൂഷൻ|അങ്കണവാടി/.test(n))key='school';
  else if(/പോലീസ്|ഫയർ|അടിയന്തര|ഹെൽപ് ലൈൻ/.test(n))key='emergency';
  else if(/പഞ്ചായത്ത്|വില്ലേജ്|കൃഷിഭവൻ|പോസ്റ്റ് ഓഫീസ്|ബോർഡ്|അതോറിറ്റി|ബാങ്ക്|റിയൽ എസ്റ്റേറ്റ്|ഓഫീസ്|അക്ഷയ|ഓൺലൈൻ സർവീസ്|പ്രിന്റിംഗ്|ഫ്ലെക്സ്/.test(n))key='office';
  else if(/മൊബൈൽ|ഇലക്ട്രോണിക്|കമ്പ്യൂട്ടർ|കൊറിയർ|ഗ്യാസ്|ഹാർഡ്‌വെയർ|ഇരുമ്പ്|ആക്രി|അലുമിനിയം|സിമന്റ്/.test(n))key='shop';
  else if(/വിനോദ സഞ്ചാരം|ടൂറിസം|സ്ഥലം|വാർഡ്|പ്രദേശം|കൃഷി|പ്രകൃതി/.test(n))key='location';
  else key='location';
 }
 const spec=iconSpecs[key]||iconSpecs.location;
 return '<span class="tile-icon" style="--icon-color:'+spec.color+';--icon-bg:'+spec.bg+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+spec.svg+'</svg></span>';
}
const tile=c=>'<a data-l href="/c/'+c.id+'" class="tile">'+categoryIcon(c)+'<span class="tile-name">'+esc(c.name)+'</span></a>';

function categoryMenuBranch(c){
  const kids=sortedCats(CATS.filter(x=>x.parent_id==c.id));
  const link='<a class="category-menu-link" data-l href="/c/'+c.id+'">'+categoryIcon(c)+'<span>'+esc(c.name)+'</span></a>';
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
function nav(k){document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.k==k))}
const view=(h,cls='wrap')=>{app.innerHTML=`<div class="${cls}">${h}</div>`;scrollTo(0,0)};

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
async function route(){
  const u=new URL(location.href),p=u.pathname.replace(/\/+$/,'')||'/';
  try{
    if(p.startsWith('/admin')){nav('');return adminView()}
    if(!window._loaded&&p==='/'){
      nav('home');homeView();
      await ensurePublic();
      if((location.pathname.replace(/\/+$/,'')||'/')==='/')homeView();
      return;
    }
    if(!window._loaded)await ensurePublic();
    let m;
    if(p=='/'){nav('home');return homeView()}
    if(m=p.match(/^\/c\/(\d+)/))return await catView(+m[1]);
    if(m=p.match(/^\/i\/(\d+)/))return await itemView(+m[1]);
    if(p=='/search'){nav('search');return await searchView(u.searchParams.get('q')||'')}
    if(p=='/submit'){nav('submit');return submitView(+(u.searchParams.get('category')||0))}
    if(p=='/contact'){nav('contact');return contactView()}
    view('<p class="empty">ഈ പേജ് കണ്ടെത്താനായില്ല. <a data-l href="/"><u>ഹോമിലേക്ക്</u></a></p>');
  }catch(err){console.error(err);view(`<div class="wrap"><div class="empty"><b>ദയവായി ക്ഷമിക്കണം, സൈറ്റ് ഡൗൺ ആണ്. ഞങ്ങൾ പരിശോധിച്ചു വരികയാണ്.</b><p style="margin-top:12px"><button class="btn" onclick="location.reload()">വീണ്ടും ശ്രമിക്കുക</button></p></div></div>`)}
}

// ---------- PUBLIC VIEWS ----------
function searchBox(q=''){
 const id='search-suggest-'+(++searchBox.count);
 return '<div class="search-autocomplete"><form class="sbox" onsubmit="event.preventDefault();go(\'/search?q=\'+encodeURIComponent(this.q.value.trim()))"><input name="q" value="'+esc(q)+'" placeholder="ഇലക്ട്രീഷ്യൻ, പ്ലംബർ, ബാർബർ ഷോപ്പ്" enterkeyhint="search" aria-label="തിരയാനുള്ള വാക്കുകൾ" autocomplete="off" aria-autocomplete="list" aria-controls="'+id+'" oninput="showSearchSuggestions(this)" onfocus="showSearchSuggestions(this)"><button type="submit" class="search-submit">തിരയുക</button></form><div class="search-suggestions" id="'+id+'" hidden></div></div>';
}
searchBox.count=0;
let searchSuggestRequest=0;
window.showSearchSuggestions=async input=>{
 const box=input.closest('.search-autocomplete'),panel=box?.querySelector('.search-suggestions');
 if(!panel)return;
 const raw=String(input.value||'').trim(),term=raw.toLocaleLowerCase();
 if(term.length<1){panel.hidden=true;panel.innerHTML='';return}
 const request=++searchSuggestRequest;
 const matches=CATS.filter(c=>visible(c)&&categorySearchMatch(c,term)).sort(suggestionSort).slice(0,8);
 let found=[];
 if(term.length>=2){
  const safe=raw.replace(/[%_(),]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
  if(safe){
   const directQuery=sb.from('items').select('id,category_id,title,subtitle,place').eq('status','published').eq('hidden',false).or('title.ilike.%'+safe+'%,subtitle.ilike.%'+safe+'%,place.ilike.%'+safe+'%').order('updated_at',{ascending:false}).limit(5);
   const ids=matches.map(c=>c.id);
   const categoryQuery=ids.length?sb.from('items').select('id,category_id,title,subtitle,place').in('category_id',ids).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(8):Promise.resolve({data:[],error:null});
   const [direct,byCategory]=await Promise.all([directQuery,categoryQuery]);
   if(direct.error||byCategory.error)console.warn('Search suggestions:',direct.error||byCategory.error);
   else found=[...new Map([...(direct.data||[]),...(byCategory.data||[])].map(i=>[i.id,i])).values()].slice(0,5);
  }
 }
 if(request!==searchSuggestRequest||!input.isConnected||String(input.value||'').trim()!==raw)return;
 const categoryLinks=matches.slice(0,5).map(c=>'<a data-l class="suggestion-item" href="/c/'+c.id+'"><span class="suggestion-icon">'+esc(c.icon||'📍')+'</span><span><b>'+esc(c.name)+'</b><small>'+esc(label(c.id))+'</small></span><span class="suggestion-arrow">›</span></a>').join('');
 const itemLinks=found.map(i=>'<a data-l class="suggestion-item suggestion-listing" href="/i/'+i.id+'"><span class="suggestion-icon">📌</span><span><b>'+esc(i.title)+'</b><small>'+esc(i.place||label(i.category_id))+'</small></span><span class="suggestion-arrow">›</span></a>').join('');
 const search='<a data-l class="suggestion-search" href="/search?q='+encodeURIComponent(raw)+'">⌕ <span>“'+esc(raw)+'” തിരയുക</span><span class="suggestion-arrow">→</span></a>';
 panel.innerHTML=(itemLinks?'<div class="suggestion-group-title">ലഭ്യമായ വിവരങ്ങൾ</div>'+itemLinks:'')+(categoryLinks?'<div class="suggestion-group-title">വിഭാഗങ്ങൾ</div>'+categoryLinks:'')+search;
 panel.hidden=false;
};
let homeSlideIndex=0,homeSlideTimer=null;
window.homeSlide=step=>{const track=document.getElementById('home-slide-track');if(!track)return;homeSlideIndex=(homeSlideIndex+step+3)%3;track.style.transform='translateX(-'+homeSlideIndex*100+'%)';document.querySelectorAll('.home-slide-dot').forEach((d,i)=>{d.classList.toggle('active',i===homeSlideIndex);d.setAttribute('aria-current',i===homeSlideIndex?'true':'false')})};
function homeSlides(top){
 const christmas=ACTIVE_EVENT?.theme_palette?.preset==='christmas';
 if(christmas){
  const photos=eventImages(ACTIVE_EVENT);
  const wishes=[
   {tag:'🎄 ക്രിസ്മസ് ആശംസകൾ',title:'സ്നേഹവും സമാധാനവും നിറയട്ടെ',copy:'ഉണ്ണിയേശുവിന്റെ തിരുപ്പിറവിയുടെ സന്തോഷം ഓരോ ഹൃദയത്തിലും പ്രകാശമായി നിറയട്ടെ.',art:'🎄 ✨ 🎁',tone:'red'},
   {tag:'🌟 സന്തോഷത്തിന്റെ തിരുനാൾ',title:'കരുണയും പ്രത്യാശയും പകരാം',copy:'ഈ ക്രിസ്മസ് ദിനം കുടുംബങ്ങളിലും സൗഹൃദങ്ങളിലും സന്തോഷവും ഐക്യവും പകരട്ടെ.',art:'🕯️ ⭐ 🕊️',tone:'green'},
   {tag:'🎅🏻 ഹൃദയം നിറഞ്ഞ ആശംസകൾ',title:'എല്ലാവർക്കും സന്തോഷകരമായ ക്രിസ്മസ്',copy:'ചിരിയും സ്നേഹവും പങ്കുവെച്ച് നല്ല ഓർമ്മകൾ സൃഷ്ടിക്കാം. മെറി ക്രിസ്മസ്!',art:'🎅🏻 🎀 🔔',tone:'gold'}
  ];
  const slides=wishes.map((w,k)=>{
   const photo=photos.length?photos[k%photos.length]:'';
   return '<article class="home-slide christmas-wish-slide christmas-wish-'+w.tone+'">'+
    '<div class="christmas-wish-art" aria-hidden="true">'+(photo?'<img loading="lazy" src="'+esc(photo)+'" alt="">':'<span>'+w.art+'</span>')+'</div>'+
    '<div class="home-slide-label">'+w.tag+'</div><div class="christmas-wish-copy"><b>'+w.title+'</b><p>'+w.copy+'</p></div>'+
    '<a data-l class="christmas-wish-link" href="/i/'+ACTIVE_EVENT.id+'">കൂടുതൽ കാണാം <strong>→</strong></a></article>';
  }).join('');
  return '<section class="home-rotator christmas-rotator" aria-label="ക്രിസ്മസ് ആശംസകൾ"><div class="home-slide-window"><div class="home-slide-track" id="home-slide-track">'+slides+'</div></div><div class="home-slide-controls"><button type="button" aria-label="മുൻ ആശംസ" onclick="homeSlide(-1)">‹</button><div><button type="button" class="home-slide-dot active" aria-label="ആശംസ 1" aria-current="true" onclick="homeSlide(-homeSlideIndex)"></button><button type="button" class="home-slide-dot" aria-label="ആശംസ 2" onclick="homeSlide(1-homeSlideIndex)"></button><button type="button" class="home-slide-dot" aria-label="ആശംസ 3" onclick="homeSlide(2-homeSlideIndex)"></button></div><button type="button" aria-label="അടുത്ത ആശംസ" onclick="homeSlide(1)">›</button></div></section>';
 }
 const latest=ITEMS.filter(i=>CM[i.category_id]),featured=latest[0],recent=latest.slice(1,3),quick=top.slice(0,3);
 const first=ACTIVE_EVENT?'<a data-l class="home-slide-link festival-slide-link" href="/i/'+ACTIVE_EVENT.id+'"><span class="home-slide-icon santa-card-icon">🎅🏻</span><span><b>'+esc(ACTIVE_EVENT.title)+'</b></span><strong>→</strong></a>':featured?'<a data-l class="home-slide-link" href="/i/'+featured.id+'"><span class="home-slide-icon">✨</span><span><b>'+esc(featured.title)+'</b><em>'+(esc(featured.place||label(featured.category_id)))+'</em></span><strong>→</strong></a>':'<a data-l class="home-slide-link" href="/submit"><span class="home-slide-icon">✨</span><span><b>നിങ്ങളുടെ വിവരങ്ങളും ചേർക്കൂ</b><em>സൗജന്യമായി വിവരങ്ങൾ നൽകാം</em></span><strong>→</strong></a>';
 const second=ACTIVE_EVENT&&eventImages(ACTIVE_EVENT).length?eventImages(ACTIVE_EVENT).slice(0,3).map((u,k)=>'<a data-l class="home-slide-mini festival-photo-mini" href="/i/'+ACTIVE_EVENT.id+'"><img loading="lazy" src="'+esc(u)+'" alt="" style="width:42px;height:38px;object-fit:cover;border-radius:8px;flex:none"><b>'+esc(ACTIVE_EVENT.title)+'</b><span>ചിത്രം '+(k+1)+'</span><strong>›</strong></a>').join(''):recent.length?recent.map(i=>'<a data-l class="home-slide-mini" href="/i/'+i.id+'"><b>'+esc(i.title)+'</b><span>'+esc(label(i.category_id))+'</span><strong>›</strong></a>').join(''):'<a data-l class="home-slide-link" href="/submit"><span class="home-slide-icon">➕</span><span><small>പുതിയ വിവരങ്ങൾ</small><b>ആദ്യമായി വിവരം ചേർക്കൂ</b><em>മറ്റുള്ളവർക്കും ഉപകാരപ്പെടട്ടെ</em></span><strong>→</strong></a>';
 const third=quick.length?'<div class="home-slide-cats">'+quick.map(c=>'<a data-l href="/c/'+c.id+'"><span>'+esc(c.icon||'📍')+'</span><b>'+esc(c.name)+'</b><i>›</i></a>').join('')+'</div>':'<a data-l class="home-slide-link" href="/search"><span class="home-slide-icon">⌕</span><span><small>തിരയൂ</small><b>ആവശ്യമുള്ള സേവനം കണ്ടെത്താം</b></span><strong>→</strong></a>';
 return '<section class="home-rotator" aria-label="നാട്ടിലെ വിവരങ്ങൾ"><div class="home-slide-window"><div class="home-slide-track" id="home-slide-track"><article class="home-slide"><div class="home-slide-label">⭐ ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ടത്</div>'+first+'</article><article class="home-slide"><div class="home-slide-label">🆕 പുതിയ വിവരങ്ങൾ</div>'+second+'</article><article class="home-slide"><div class="home-slide-label">🔎 വേഗത്തിൽ കണ്ടെത്താം</div>'+third+'</article></div></div><div class="home-slide-controls"><button type="button" aria-label="മുൻ സ്ലൈഡ്" onclick="homeSlide(-1)">‹</button><div><button type="button" class="home-slide-dot active" aria-label="സ്ലൈഡ് 1" aria-current="true" onclick="homeSlide(-homeSlideIndex)"></button><button type="button" class="home-slide-dot" aria-label="സ്ലൈഡ് 2" onclick="homeSlide(1-homeSlideIndex)"></button><button type="button" class="home-slide-dot" aria-label="സ്ലൈഡ് 3" onclick="homeSlide(2-homeSlideIndex)"></button></div><button type="button" aria-label="അടുത്ത സ്ലൈഡ്" onclick="homeSlide(1)">›</button></div></section>';
}
function homeView(){
 setTitle('punnukaran.cv');const top=sortedCats(CATS.filter(c=>c.parent_id==null));if(homeSlideTimer)clearInterval(homeSlideTimer);homeSlideIndex=0;
 const christmasWishes=ACTIVE_EVENT?.theme_palette?.preset==='christmas';
 const homeKicker=christmasWishes?'🎄 ക്രിസ്മസ് ആശംസകൾ':ACTIVE_EVENT?'🎉 '+esc(ACTIVE_EVENT.title):'📍 പുന്നയൂർ & പരിസരം';
 const homeWishText=christmasWishes?'<p style="margin:8px 0 16px;color:#b51f35;font-size:.88rem;line-height:1.8;font-weight:600;max-width:430px">ഉണ്ണിയേശുവിന്റെ തിരുപ്പിറവിയുടെ പുണ്യസ്മരണയിൽ സ്നേഹവും സമാധാനവും സന്തോഷവും നിറയട്ടെ. ഏവർക്കും ഹൃദയം നിറഞ്ഞ ക്രിസ്മസ് ആശംസകൾ!</p>':'';
 const greetingGif=ACTIVE_EVENT?.theme_palette?.greetingGif||'';
 const greetingText=ACTIVE_EVENT?.theme_palette?.greetingText||('🎉 '+(ACTIVE_EVENT?.title||'ആഘോഷ ആശംസകൾ'));
 const greetingBlock=greetingGif?`<section class="festival-greeting-banner" aria-label="ആഘോഷ ആശംസകൾ"><h2>${esc(greetingText)}</h2><img src="${esc(greetingGif)}" alt="${esc(greetingText)}" loading="eager" decoding="async"></section>`:'';
 app.innerHTML=`<section class="home-hero"><h1>നമ്മുടെ നാട്ടിലെ വിവരങ്ങൾ<br>ഒറ്റ ഇടത്ത്.</h1><span class="home-kicker">${homeKicker}</span>${homeWishText}${searchBox()}<div class="home-points"><span>✓ നാട്ടിലെ വിവരങ്ങൾ</span><span>✓ എളുപ്പത്തിലുള്ള തിരച്ചിൽ</span><span>✓ സൗജന്യ ഡയറക്ടറി</span></div><div class="home-stat-row"><div class="home-stat"><b>${CATS.length}+</b><span>വിഭാഗങ്ങൾ</span></div><div class="home-stat"><b>${ITEM_COUNT}+</b><span>ലഭ്യമായ വിവരങ്ങൾ</span></div></div></section><div class="wrap home-content">${greetingBlock}<section class="add-info-card" aria-label="വിവരങ്ങൾ ചേർക്കുക"><div class="add-info-copy"><div><b>നിങ്ങൾക്കും ചേരാം<br>നാടിന്റെ ഡയറക്ടറിയിൽ!</b></div></div><a data-l href="/submit" class="add-info-button">വിവരങ്ങൾ ചേർക്കുക <span class="add-info-arrow">→</span></a></section>${homeSlides(top)}<section class="home-section"><div class="home-section-head"><h2>ആവശ്യമുള്ളത് തിരഞ്ഞെടുക്കൂ</h2></div><div class="launch-note" role="status">Coming Soon</div>${top.length?`<div class="home-category-grid">${top.map(tile).join('')}</div>`:!window._loaded?`<div class="home-category-grid" aria-hidden="true">${Array.from({length:8},()=>'<div class="tile category-skeleton"></div>').join('')}</div>`:'<p class="empty">വിഭാഗങ്ങൾ ഉടൻ ലഭ്യമാകും.</p>'}</section></div>`;

 const rotator=document.querySelector('.home-rotator');let startX=0;rotator?.addEventListener('touchstart',e=>{startX=e.changedTouches[0].clientX},{passive:true});rotator?.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>45)homeSlide(dx<0?1:-1)},{passive:true});if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)homeSlideTimer=setInterval(()=>homeSlide(1),5000);scrollTo(0,0);
}
async function catView(id){
  const c=CM[id];if(!c)return view('<p class="empty">ഈ വിഭാഗം ലഭ്യമല്ല.</p>');
  if(c.kind=='contact')return contactView(c);
  nav(c.parent_id?'':'home');setTitle(c.name);
  const kids=sortedCats(CATS.filter(x=>Number(x.parent_id)===Number(id)));
  const result=await sb.from('items').select(PUBLIC_CARD_FIELDS).eq('category_id',id).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(40);
  if(result.error)throw result.error;const its=result.data||[];
  let body='';
  if(kids.length)body+=`<div class="tiles" style="margin:12px 0">${kids.map(tile).join('')}</div>`;
  if(c.kind=='calendar'){
    const now=new Date().getMonth()+1;
    for(let m=1;m<=12;m++){const l=its.filter(x=>x.month==m);if(l.length)body+=`<span class="month ${m==now?'now':''}">${MONTHS[m-1]}</span><div class="list">${l.map(card).join('')}</div>`}
    const o=its.filter(x=>!x.month);if(o.length)body+=`<span class="month">മാസം ചേർത്തിട്ടില്ല</span><div class="list">${o.map(card).join('')}</div>`;
  }else if(its.length)body+=`<div class="list" style="margin-top:12px">${its.map(card).join('')}</div>`;
  if(!kids.length&&!its.length)body+=`<p class="empty">ഇവിടെ ഇതുവരെ വിവരങ്ങൾ ചേർത്തിട്ടില്ല. നിങ്ങൾക്കറിയാമെങ്കിൽ <a data-l href="/submit?category=${id}"><u>ഈ വിഭാഗത്തിൽ വിവരം ചേർക്കുക</u></a>.</p>`;
  const lu=its.map(x=>x.updated_at).sort().pop();
  view(`${crumbs(id)}<div class="pagehead">${categoryIcon(c)}<h1>${esc(c.name)}</h1></div>${categoryImage(c)?`<img class="cover" loading="lazy" decoding="async" src="${esc(img(categoryImage(c)))}" alt="">`:''}${body}${lu?`<p class="upd">അവസാനം പുതുക്കിയത്: ${fdate(lu)}</p>`:''}`);
}
async function itemView(id){
  const r=await sb.from('items').select(PUBLIC_ITEM_FIELDS).eq('id',id).eq('status','published').eq('hidden',false).maybeSingle();
  if(r.error)throw r.error;
  const i=r.data;
  if(!i)return view('<p class="empty">ഈ വിവരം ലഭ്യമല്ല.</p>');
  setTitle(i.title);
  const rows=(i.fields||'').split('\\n').map(l=>l.trim()).filter(Boolean).map(l=>{const k=l.search(/[:|]/);return k<0?['',l]:[l.slice(0,k).trim(),l.slice(k+1).trim()]});
  const b=[];
  if(i.phone)b.push(`<a class="btn" href="tel:${digits(i.phone)}">📞 വിളിക്കുക</a>`);
  if(i.whatsapp||i.phone)b.push(`<a class="btn wa" href="https://wa.me/${wa(i.whatsapp||i.phone)}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
  if(i.map_url)b.push(`<a class="btn alt" href="${esc(i.map_url)}" target="_blank" rel="noopener">🗺️ മാപ്പ്</a>`);
  const canHaveVisitingCard=isVisitingCardEligible(i.category_id);
  if(canHaveVisitingCard)b.push(`<button type="button" class="btn alt" onclick="shareVisitingCard(${i.id})">▣ വിസിറ്റിംഗ് കാർഡ് ഷെയർ ചെയ്യുക</button>`);
  const showRating=false;
  view(`${crumbs(i.category_id,i.title)}<h1 style="color:var(--g);font-size:1.5rem;line-height:1.35">${esc(i.title)}</h1>
  ${i.subtitle?`<p style="color:var(--mut)">${esc(i.subtitle)}</p>`:''}${i.unconfirmed?'<p><em class="unc">⚠️ സ്ഥിരീകരിച്ചിട്ടില്ലാത്ത വിവരം</em></p>':''}
  ${i.image_url?`<img class="cover" style="max-height:340px" src="${esc(img(i.image_url))}" alt="${esc(i.title)}">`:''}
  ${eventImages(i).length?`<section class="event-gallery"><h3>ആഘോഷ ചിത്രങ്ങൾ</h3><div class="event-gallery-grid">${eventImages(i).map((u,k)=>`<figure class="event-gallery-item"><img loading="lazy" decoding="async" src="${esc(u)}" alt="${esc(i.title)} - ചിത്രം ${k+1}">${i.theme_palette?.photoCaptions?.[k]?`<figcaption>${esc(i.theme_palette.photoCaptions[k])}</figcaption>`:''} </figure>`).join('')}</div></section>`:''}
  <table>${i.place?`<tr><td>സ്ഥലം</td><td>${esc(i.place)}</td></tr>`:''}${i.phone?`<tr><td>ഫോൺ</td><td>${esc(i.phone)}</td></tr>`:''}${i.month?`<tr><td>മാസം</td><td>${MONTHS[i.month-1]}</td></tr>`:''}${rows.map(r=>r[0]?`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`:`<tr><td colspan="2">${esc(r[1])}</td></tr>`).join('')}</table>
  <div class="btns">${b.join('')}</div>${showRating?'<section class="item-rating" id="item-rating"><p class="rating-muted">റേറ്റിംഗ് വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…</p></section>':''}${i.body?`<div class="body">${esc(i.body)}</div>`:''}
  <p class="upd">അവസാനം പുതുക്കിയത്: ${fdate(i.updated_at)}</p>
  <section class="report-card"><button type="button" class="btn alt report-open" onclick="toggleReportForm()">⚑ തെറ്റായ വിവരം അറിയിക്കുക</button><div id="report-form-wrap" hidden><p class="report-help">ഈ വിവരത്തിൽ എന്തെങ്കിലും തെറ്റുണ്ടെങ്കിൽ ഞങ്ങളെ അറിയിക്കൂ. പരിശോധിച്ച് തിരുത്താം.</p><form class="f report-form" onsubmit="sendItemReport(event,${i.id})"><label>എന്താണ് തെറ്റ്?<select name="reason" required><option value="">ഒരു വിഷയം തിരഞ്ഞെടുക്കുക</option><option>ഫോൺ നമ്പർ തെറ്റാണ്</option><option>വിലാസം / സ്ഥലം തെറ്റാണ്</option><option>സ്ഥാപനം പ്രവർത്തിക്കുന്നില്ല</option><option>വിവരങ്ങൾ പഴയതാണ്</option><option>മറ്റൊരു തെറ്റ്</option></select></label><label>കൂടുതൽ വിശദീകരണം (ഓപ്ഷണൽ)<textarea name="details" rows="3" maxlength="1000" placeholder="ശരിയായ വിവരം അറിയാമെങ്കിൽ ഇവിടെ എഴുതാം"></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off"><div class="btns"><button class="btn" type="submit">അറിയിക്കുക</button><button class="btn alt" type="button" onclick="toggleReportForm(false)">റദ്ദാക്കുക</button></div></form></div></section>`);
  if(showRating)await loadItemRating(i.id);
}

window.shareVisitingCard=async itemId=>{
  const button=[...document.querySelectorAll('button')].find(x=>x.getAttribute('onclick')==='shareVisitingCard('+itemId+')');
  if(button){button.disabled=true;button.textContent='കാർഡ് തയ്യാറാക്കുന്നു…'}
  try{
    const {data:i,error}=await sb.from('items').select('id,title,category_id,place,phone,whatsapp,status,hidden').eq('id',itemId).eq('status','published').eq('hidden',false).maybeSingle();
    if(error)throw error;
    if(!i)throw new Error('ഈ വിവരം ലഭ്യമല്ല.');
    if(!isVisitingCardEligible(i.category_id))throw new Error('വിസിറ്റിംഗ് കാർഡ് വ്യക്തിഗത സേവനദാതാക്കൾക്ക് മാത്രമാണ്.');
    if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=720;
    const ctx=canvas.getContext('2d');
    // Premium navy, ivory and champagne-gold identity. Canvas dimensions remain 1080 × 720.
    const bg=ctx.createLinearGradient(0,0,1080,720);
    bg.addColorStop(0,'#fbfaf6');bg.addColorStop(1,'#f0eee7');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1080,720);
    // Deep navy side panel and restrained geometric detailing.
    ctx.fillStyle='#172d3b';ctx.fillRect(0,0,24,720);
    ctx.fillStyle='#203b4a';ctx.beginPath();ctx.moveTo(820,0);ctx.lineTo(1080,0);ctx.lineTo(1080,720);ctx.lineTo(940,720);ctx.closePath();ctx.fill();
    ctx.save();ctx.globalAlpha=.16;ctx.strokeStyle='#d4bd8d';ctx.lineWidth=2;
    for(let n=0;n<7;n++){ctx.beginPath();ctx.arc(1010,350,90+n*34,Math.PI*.55,Math.PI*1.48);ctx.stroke()}
    ctx.restore();
    // Fine double frame.
    ctx.strokeStyle='#b99a60';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(34,30,1012,660,20);ctx.stroke();
    ctx.strokeStyle='rgba(185,154,96,.42)';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(47,43,986,634,14);ctx.stroke();
    // Brand header.
    ctx.fillStyle='#b99a60';ctx.fillRect(96,94,48,4);
    ctx.fillStyle='#203b4a';ctx.textAlign='left';ctx.font='700 22px Arial,sans-serif';
    ctx.fillText('PUNNUKARAN',160,101);
    ctx.fillStyle='#7c8587';ctx.font='500 15px Arial,sans-serif';
    ctx.fillText('LOCAL DIRECTORY  /  PUNNAYUR',160,126);
    // Small gold separator.
    ctx.strokeStyle='#c5aa75';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(96,158);ctx.lineTo(984,158);ctx.stroke();
    const name=String(i.title||'').trim();
    ctx.textAlign='left';ctx.fillStyle='#172d3b';ctx.font='700 66px "Noto Sans Malayalam",sans-serif';
    let nameLines=wrapCardText(ctx,name,825);
    if(nameLines.length>2){ctx.font='700 54px "Noto Sans Malayalam",sans-serif';nameLines=wrapCardText(ctx,name,825)}
    let y=260;
    nameLines.slice(0,2).forEach(line=>{ctx.fillText(line,100,y);y+=74});
    const place=String(i.place||'').trim();
    if(place){
      y+=5;ctx.fillStyle='#68777c';ctx.font='500 27px "Noto Sans Malayalam",sans-serif';
      ctx.fillText('⌖  '+place,103,y,820);y+=62;
    }else y+=34;
    // Occupation block with a restrained gold marker.
    ctx.fillStyle='#b99a60';ctx.fillRect(100,y-4,5,72);
    ctx.fillStyle='#8b7959';ctx.font='600 19px "Noto Sans Malayalam",sans-serif';
    ctx.fillText('തൊഴിൽ / സേവന വിഭാഗം',124,y+17);
    ctx.fillStyle='#203b4a';ctx.font='700 31px "Noto Sans Malayalam",sans-serif';
    const job=label(i.category_id)||'പ്രാദേശിക സേവനം';
    const jobLines=wrapCardText(ctx,job,790);
    jobLines.slice(0,2).forEach((line,k)=>ctx.fillText(line,124,y+56+k*39));
    // Contact details: clean white panel, clear phone and WhatsApp symbols.
    const contactY=575;
    ctx.fillStyle='rgba(255,255,255,.94)';ctx.beginPath();ctx.roundRect(96,contactY-48,870,82,15);ctx.fill();
    ctx.strokeStyle='rgba(185,154,96,.65)';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(96,contactY-48,870,82,15);ctx.stroke();
    const phone=String(i.phone||i.whatsapp||'').trim();
    const whatsapp=String(i.whatsapp||i.phone||'').trim();
    const drawPhone=(x,y)=>{ctx.save();ctx.fillStyle='#203b4a';ctx.beginPath();ctx.arc(x,y,22,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-7,y-9);ctx.quadraticCurveTo(x-12,y-2,x+7,y+9);ctx.stroke();ctx.restore()};
    const drawWhatsApp=(x,y)=>{ctx.save();ctx.fillStyle='#218b65';ctx.beginPath();ctx.arc(x,y,22,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.arc(x,y,11,Math.PI*.2,Math.PI*1.8);ctx.stroke();ctx.beginPath();ctx.moveTo(x-8,y+8);ctx.lineTo(x-12,y+14);ctx.lineTo(x-3,y+11);ctx.stroke();ctx.restore()};
    if(phone&&whatsapp&&phone!==whatsapp){
      drawPhone(143,contactY-7);ctx.fillStyle='#263a43';ctx.font='700 27px Arial,sans-serif';ctx.fillText(phone,180,contactY+3,290);
      drawWhatsApp(535,contactY-7);ctx.fillText(whatsapp,572,contactY+3,340);
    }else{
      drawPhone(145,contactY-7);drawWhatsApp(205,contactY-7);
      ctx.fillStyle='#263a43';ctx.font='700 33px Arial,sans-serif';ctx.fillText(phone||'ബന്ധപ്പെടുക',248,contactY+4,660);
    }
    // Footer.
    ctx.textAlign='left';ctx.fillStyle='#203b4a';ctx.font='600 17px Arial,sans-serif';
    ctx.fillText('punnukaran.cv',100,656);
    ctx.fillStyle='#a68b58';ctx.fillRect(250,647,34,2);
    ctx.textAlign='right';ctx.fillStyle='#d9cba9';ctx.font='500 15px "Noto Sans Malayalam",sans-serif';
    ctx.fillText('നമ്മുടെ നാട് • നമ്മുടെ വിവരങ്ങൾ',980,656);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(new Error('കാർഡ് തയ്യാറാക്കാൻ കഴിഞ്ഞില്ല.')),'image/png'));
    const file=new File([blob],'punnukaran-visiting-card.png',{type:'image/png'});
    if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){
      await navigator.share({files:[file],title:name+' – punnukaran.cv',text:'punnukaran.cv'});
      toast('ഷെയർ ചെയ്യാൻ തയ്യാറായി');
    }else{
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='punnukaran-visiting-card.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
      toast('കാർഡ് ഡൗൺലോഡ് ചെയ്തു. ഇനി WhatsApp-ൽ ഷെയർ ചെയ്യാം.');
    }
  }catch(err){if(err?.name!=='AbortError'){console.error(err);alert(err.message||'കാർഡ് ഷെയർ ചെയ്യാൻ കഴിഞ്ഞില്ല.')}}finally{if(button){button.disabled=false;button.textContent='▣ വിസിറ്റിംഗ് കാർഡ് ഷെയർ ചെയ്യുക'}}
};
function wrapCardText(ctx,text,maxWidth){
  const words=String(text||'').split(/\s+/);const lines=[];let line='';
  for(const word of words){const next=line?line+' '+word:word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line);line=word}else line=next}
  if(line)lines.push(line);return lines;
}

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
async function searchView(q){
  setTitle('തിരയുക');
  const term=String(q||'').trim().replace(/[%,_()]/g,' ').replace(/\s+/g,' ').slice(0,60);
  let res='';
  if(term){
    const cs=CATS.filter(c=>categorySearchMatch(c,term));
    const safe=term.replace(/[^\p{L}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim();
    const direct=await sb.from('items').select(PUBLIC_CARD_FIELDS).eq('status','published').eq('hidden',false).or('title.ilike.%'+safe+'%,subtitle.ilike.%'+safe+'%,place.ilike.%'+safe+'%').order('updated_at',{ascending:false}).limit(30);
    if(direct.error)throw direct.error;
    let aliasItems=[];
    const matchedIds=cs.map(c=>c.id);
    if(matchedIds.length){
      const byCategory=await sb.from('items').select(PUBLIC_CARD_FIELDS).in('category_id',matchedIds).eq('status','published').eq('hidden',false).order('updated_at',{ascending:false}).limit(30);
      if(byCategory.error)throw byCategory.error;
      aliasItems=byCategory.data||[];
    }
    const is=[...new Map([...(direct.data||[]),...aliasItems].map(x=>[x.id,x])).values()].slice(0,30);
    const categoryHtml=cs.length?'<h3>വിഭാഗങ്ങൾ</h3><div class="list">'+cs.slice(0,20).map(c=>'<a data-l href="/c/'+c.id+'" class="card"><span class="ph">'+esc(c.icon||'📍')+'</span><div class="ci"><b>'+esc(c.name)+'</b><span>'+esc(label(c.id))+'</span></div></a>').join('')+'</div>':'';
    const itemHtml=is.length?'<h3>വിവരങ്ങൾ</h3><div class="list">'+is.map(card).join('')+'</div>':'';
    res=categoryHtml+itemHtml||'<p class="empty">ഒന്നും കണ്ടെത്താനായില്ല. മറ്റൊരു വാക്ക് ശ്രമിക്കുക.</p>';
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
  const top=topCategoryId(+id);
  const sets={
    2:[['period','കാലഘട്ടം / ഏകദേശ വർഷം','text','ഉദാ: 1950-കളിൽ'],['source','വിവരത്തിന്റെ ഉറവിടം','text','ഉദാ: നാട്ടിലെ മുതിർന്നവർ']],
    3:[['event_type','ആഘോഷത്തിന്റെ തരം','text','ഉദാ: വാർഷിക ഉത്സവം / ആറാട്ട്'],['approx_date','ഏകദേശ തീയതി','text','ഉദാ: ഡിസംബർ ആദ്യവാരം / ജനുവരി 10-11'],['duration','ആഘോഷം എത്ര ദിവസം','text','ഉദാ: 3 ദിവസം'],['organizer','സംഘാടകർ / കമ്മിറ്റി','text','']],
    4:[['service','നൽകുന്ന സേവനം / ജോലി','text',''],['experience','പ്രവൃത്തിപരിചയം','text',''],['work_area','സേവനം ലഭിക്കുന്ന പ്രദേശം','text',''],['availability','ലഭ്യമായ സമയം','text','']],
    5:[['business_type','സ്ഥാപനത്തിന്റെ തരം','text',''],['opening_hours','പ്രവർത്തന സമയം','text','ഉദാ: രാവിലെ 9 മുതൽ രാത്രി 9 വരെ'],['address_detail','വിലാസം / സമീപസ്ഥലം','text','']],
    6:[['service','വിഭാഗം / ചികിത്സാ സേവനം','text',''],['availability','പ്രവർത്തന സമയം','text',''],['emergency','അടിയന്തര സേവനം ലഭ്യമാണോ?','text','']],
    7:[['vehicle','വാഹനത്തിന്റെ തരം','text',''],['route_area','സർവീസ് നടത്തുന്ന പ്രദേശം / റൂട്ട്','text',''],['availability','ലഭ്യമായ സമയം','text','']],
    8:[['from','പുറപ്പെടുന്ന സ്ഥലം','text',''],['to','പോകുന്ന സ്ഥലം','text',''],['via','വഴി / പ്രധാന സ്റ്റോപ്പുകൾ','text',''],['departure','പുറപ്പെടുന്ന സമയം(കൾ)','text','ഉദാ: രാവിലെ 6:15, 7:30'],['days','സർവീസ് ദിവസങ്ങൾ','text','ഉദാ: എല്ലാ ദിവസവും'],['operator','ബസ് / സർവീസ് പേര്','text','']],
    9:[['office_service','ലഭിക്കുന്ന സേവനങ്ങൾ','text',''],['working_hours','ഓഫീസ് സമയം','text',''],['contact_person','ബന്ധപ്പെടേണ്ട വിഭാഗം / ഉദ്യോഗസ്ഥൻ','text','']],
    10:[['institution_type','സ്ഥാപനത്തിന്റെ തരം','text',''],['classes','ക്ലാസുകൾ / കോഴ്സുകൾ','text',''],['working_hours','പ്രവർത്തന സമയം','text','']],
    11:[['worship_type','ആരാധനാലയത്തിന്റെ തരം','text',''],['timings','പ്രധാന സമയങ്ങൾ','text',''],['contact_detail','ബന്ധപ്പെടാനുള്ള വിവരം','text','']],
    12:[['department','സേവന വിഭാഗം','text',''],['service_area','സേവനം ലഭിക്കുന്ന പ്രദേശം','text',''],['availability','ലഭ്യമായ സമയം','text','']],
    13:[['period','ചിത്രത്തിന്റെ / ഓർമ്മയുടെ ഏകദേശ വർഷം','text','ഉദാ: 1980-കളിൽ'],['people','ചിത്രത്തിലുള്ള / ബന്ധപ്പെട്ട വിവരം','text',''],['source','ചിത്രം നൽകിയ വ്യക്തി / ഉറവിടം','text','']],
    97:[['organization_type','സംഘടനയുടെ തരം','text','ഉദാ: സ്പോർട്സ് ക്ലബ് / സന്നദ്ധ സംഘടന'],['activities','പ്രവർത്തനങ്ങൾ','text',''],['contact_person','ബന്ധപ്പെടേണ്ട വ്യക്തി','text','']]
  };
  return sets[top]||[['details','പ്രധാന വിവരങ്ങൾ','text','കൂടുതൽ വിശദാംശങ്ങൾ ചേർക്കുക']];
}
function renderContributionFields(id){
  if(!id)return '<p style="color:var(--mut);margin:8px 0">ആദ്യം ഒരു വിഭാഗം തിരഞ്ഞെടുക്കുക.</p>';
  return contributionFields(id).map(([k,l,t,p])=>'<label>'+l+'<input name="extra_'+k+'" type="'+t+'" placeholder="'+p+'" maxlength="180"></label>').join('');
}
window.refreshSubmitCategory=()=>{
  const form=document.querySelector('form.f');if(!form)return;
  const main=Number(form.elements.main_category_id.value||0);
  const child=form.elements.subcategory_id;
  const selected=Number(child.value||0);
  child.innerHTML=childOptions(main,selected);
  child.disabled=!childCategories(main).length;
  const finalId=Number(child.value||main);
  const el=document.getElementById('submit-extra-fields');
  if(el)el.innerHTML=renderContributionFields(finalId);
};
function submitView(selectedCategory=0){
  setTitle('വിവരം നൽകുക');
  const chosen=CM[selectedCategory]?selectedCategory:0;
  const main=chosen?topCategoryId(chosen):0;
  const child=chosen&&chosen!==main?chosen:0;
  const kids=main?childCategories(main):[];
  view(`<h2 style="margin-top:6px">വിവരം നൽകുക</h2><p style="color:var(--mut);margin-bottom:10px">ആദ്യം പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക. തുടർന്ന് അതുമായി ബന്ധപ്പെട്ട ഉപവിഭാഗം തിരഞ്ഞെടുക്കാം. ഉപവിഭാഗം ആവശ്യമില്ലെങ്കിൽ പ്രധാന വിഭാഗം മാത്രം തിരഞ്ഞെടുത്താൽ മതി. അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ച ശേഷമേ സൈറ്റിൽ പ്രസിദ്ധീകരിക്കൂ.</p>
  <form class="f" onsubmit="sendSub(event)">
  <label>പ്രധാന വിഭാഗം<select name="main_category_id" required onchange="refreshSubmitCategory()"><option value="">പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക</option>${rootOptions(main)}</select></label>
  <label>ഉപവിഭാഗം (ഓപ്ഷണൽ)<select name="subcategory_id" ${kids.length?'':'disabled'} onchange="refreshSubmitCategory()"><option value="">ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക (ഓപ്ഷണൽ)</option>${kids.map(c=>`<option value="${c.id}" ${c.id==child?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
  <label>പേര് / തലക്കെട്ട്<input name="title" required maxlength="150" placeholder="പേര് നൽകുക"></label>
  <label>ചെറു വിവരണം<input name="subtitle" maxlength="150"></label>
  <label>സ്ഥലം<input name="place" maxlength="100" placeholder="സ്ഥലം / പ്രദേശം"></label>
  <div id="submit-extra-fields">${renderContributionFields(chosen)}</div>
  <label>ഫോൺ നമ്പർ<input name="phone" type="tel" maxlength="20"></label>
  <label>കൂടുതൽ വിവരങ്ങൾ<textarea name="body" rows="4" maxlength="3000" placeholder="ആവശ്യമായ മറ്റ് വിവരങ്ങൾ"></textarea></label>
  <div class="submission-consent">
    <p><b>സമ്മതപത്രം</b></p>
    <p>ഈ വെബ്സൈറ്റിൽ എന്റെ വിവരങ്ങൾ രജിസ്റ്റർ ചെയ്യുന്നത് എന്റെ സ്വന്തം ഇഷ്ടപ്രകാരവും പൂർണ്ണ സമ്മതത്തോടെയുമാണ്. ഞാൻ നൽകിയ ഫോൺ നമ്പറിലേക്ക് എന്റെ തൊഴിൽ, സേവനം അല്ലെങ്കിൽ ബിസിനസ് സംബന്ധമായ അന്വേഷണങ്ങൾക്കായി പൊതുജനങ്ങളിൽ നിന്ന് ഫോൺ കോളുകളും വാട്സ്ആപ്പ് സന്ദേശങ്ങളും ലഭിക്കുന്നതിന് എനിക്ക് സമ്മതമാണ്. ഞാൻ നൽകിയ വിവരങ്ങൾ ശരിയാണെന്നും അവ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കുന്നതിന് എനിക്ക് എതിർപ്പില്ലെന്നും അറിയിക്കുന്നു.</p>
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
    const categoryId=Number(f.get('subcategory_id')||f.get('main_category_id')||0);
    if(!CM[categoryId])throw new Error('ദയവായി ശരിയായ വിഭാഗം തിരഞ്ഞെടുക്കുക.');
    const extra=contributionFields(categoryId).map(([k,l])=>{const v=(f.get('extra_'+k)||'').trim();return v?l+': '+v:null}).filter(Boolean);
    const row={category_id:categoryId,title:f.get('title').trim(),subtitle:f.get('subtitle').trim()||null,place:f.get('place').trim()||null,phone:f.get('phone').trim()||null,body:f.get('body').trim()||null,fields:extra.join('\n')||null,image_url:null,status:'pending',hidden:false};
    const {error}=await sb.from('items').insert(row);if(error)throw error;
    view('<p class="empty">✅ നന്ദി! നിങ്ങളുടെ വിവരം അഡ്മിന്റെ പരിശോധനയ്ക്കായി ലഭിച്ചു. അംഗീകരിച്ച ശേഷം വെബ്സൈറ്റിൽ വരും.</p><a class="btn" data-l href="/">ഹോം</a>');
  }catch(err){b.disabled=false;b.textContent='അയക്കുക';alert('അയക്കാനായില്ല: '+(err.message||err))}
};
window.toggleReportForm=(show)=>{const w=document.getElementById('report-form-wrap');if(!w)return;w.hidden=show===false?true:!w.hidden;if(!w.hidden)w.scrollIntoView({behavior:'smooth',block:'nearest'})};
window.sendItemReport=async(e,itemId)=>{e.preventDefault();const f=new FormData(e.target);if(f.get('website'))return;const b=e.submitter||e.target.querySelector('button[type="submit"]');if(b){b.disabled=true;b.textContent='അയക്കുന്നു…'}try{const reason=String(f.get('reason')||'').trim(),details=String(f.get('details')||'').trim();if(!reason)throw new Error('ദയവായി തെറ്റിന്റെ കാരണം തിരഞ്ഞെടുക്കുക.');const title=document.querySelector('h1')?.textContent?.trim()||('വിവരം #'+itemId);const message=['വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്','വിവരത്തിന്റെ ID: '+itemId,'പേര്: '+title,'കാരണം: '+reason,details?'വിശദീകരണം: '+details:'','ലിങ്ക്: '+location.origin+'/i/'+itemId].filter(Boolean).join(String.fromCharCode(10));const {error}=await sb.from('messages').insert({name:'വെബ്സൈറ്റ് സന്ദർശകൻ',phone:null,message});if(error)throw error;const wrap=document.getElementById('report-form-wrap');if(wrap)wrap.innerHTML='<p class="report-success">നന്ദി! തെറ്റായ വിവരം ഞങ്ങളെ അറിയിച്ചതിന്. പരിശോധിച്ച് ആവശ്യമായ തിരുത്തൽ നടത്താം.</p>';toast('റിപ്പോർട്ട് ലഭിച്ചു, നന്ദി!')}catch(err){if(b){b.disabled=false;b.textContent='അറിയിക്കുക'}alert('അറിയിക്കാനായില്ല: '+(err.message||err))}};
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
 }catch(_){return {primary:'#174b35',secondary:'#286b4b',accent:'#d6b45e',text:'#ffffff'}}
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
function isChristmasSeason(){const d=new Date();return d.getMonth()===11&&d.getDate()<=26}
function renderFestivalSideGif(){
 const id='punnukaran-festival-side-gif';
 let node=document.getElementById(id);
 const url=ACTIVE_EVENT?.theme_palette?.sideGif;
 const annual=ACTIVE_EVENT?.theme_palette?.annual===true;
 const until=ACTIVE_EVENT?.theme_until?new Date(ACTIVE_EVENT.theme_until).getTime():0;
 if(!url||(!annual&&(!until||until<=Date.now()))|| (annual&&!isChristmasSeason())){node?.remove();return}
 if(!node){node=document.createElement('a');node.id=id;node.target='_blank';node.rel='noopener';node.setAttribute('aria-label','ആഘോഷ GIF');document.body.appendChild(node)}
 node.href=url;
 node.innerHTML='<img src="'+esc(url)+'" alt="ആഘോഷ GIF">';
}
function applyFestivalTheme(){
 if(festivalExpiryTimer)clearTimeout(festivalExpiryTimer);
 const id='punnukaran-festival-theme';let style=document.getElementById(id);
 const annual=ACTIVE_EVENT?.theme_palette?.annual===true;
 const until=ACTIVE_EVENT?.theme_until?new Date(ACTIVE_EVENT.theme_until).getTime():0;
 if(!ACTIVE_EVENT||(annual?!isChristmasSeason():(!until||until<=Date.now()))){
  if(style)style.remove();ACTIVE_EVENT=null;document.getElementById('punnukaran-festival-side-gif')?.remove();return;
 }
 const palette=ACTIVE_EVENT.theme_palette||{};
 const valid=c=>/^#[0-9a-f]{6}$/i.test(String(c||''));
 const primary=valid(palette.primary)?palette.primary:'#174b35';
 const secondary=valid(palette.secondary)?palette.secondary:'#286b4b';
 const accent=valid(palette.accent)?palette.accent:'#d6b45e';
 const photo=randomEventImage(ACTIVE_EVENT);
 const safePhoto=photo?photo.replaceAll('"','').replaceAll('\\\\','').replaceAll('\\n','').replaceAll('\\r',''):'';
 if(!style){style=document.createElement('style');style.id=id;document.head.appendChild(style)}
 const bg=valid(palette.background)?palette.background:'#f8faf7';
 const rgb=bg.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
 const isDark=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])<.32;
 const pr=primary.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
 const primaryIsDark=(.2126*pr[0]+.7152*pr[1]+.0722*pr[2])<.42;
 const themeInk=primaryIsDark?'#ffffff':'#151515';
 const css=[
  `:root{--g:${primary};--g2:${secondary};--leaf:${accent};--festival-primary:${primary};--festival-secondary:${secondary};--festival-accent:${accent};--festival-text:${isDark?'#ffffff':'${primary}'};--festival-icon:${isDark?'#ffffff':'${primary}'} }`,
  `body,#app{background:${palette.preset==='christmas'?'#a90018':bg}!important}` ,
  `#app .tile-icon{color:var(--icon-color)!important;background:var(--icon-bg)!important;border:1px solid ${accent}88!important;box-shadow:0 2px 8px ${primary}20!important}#app .tile-icon svg{stroke:currentColor!important;fill:none!important}` ,
  `#app .wrap,#app .home-content,#app .home-section,#app .tiles,#app .list,#app .category-menu-panel,#app .category-menu-children{background:${bg}!important}` ,
  `#app .pagehead,#app .home-category-grid .tile,#app .tiles .tile,#app .card,#app .month,#app .report-card,#app .add-info-card{background:linear-gradient(135deg,${primary} 0%,${secondary} 100%)!important;border-color:${accent}88!important;color:${themeInk}!important;box-shadow:0 4px 16px ${primary}28!important}` ,
  `#app .pagehead h1,#app .tile-name,#app .ci b,#app .card :is(p,span,b,strong,small),#app .month :is(p,span,b,strong),#app .report-card :is(p,span,b,strong),#app .add-info-card :is(p,span,b,strong){color:${themeInk}!important}` ,
  `#app h2,#app h3,#app .home-section-head h2{color:${primary}!important}` ,
  palette.header!==false?`.top{background:linear-gradient(110deg,${primary},${secondary})!important;border-color:${accent}88!important}.top :is(a,button,span,i){color:${themeInk}!important}`:'',
  palette.cards!==false?`.home-category-grid .tile,.tiles .tile,.card{background:linear-gradient(135deg,${primary} 0%,${secondary} 100%)!important;border-color:${accent}88!important;color:${themeInk}!important}.home-category-grid .tile :is(.tile-name,.ci,b,span),.tiles .tile :is(.tile-name,.ci,b,span),.card :is(p,span,b,strong,small){color:${themeInk}!important}.btn:not(.alt){background:${primary}!important;border-color:${accent}88!important}.nav a.on{color:${primary}!important}`:'',
  palette.banner!==false?`.home-hero:before{background:linear-gradient(115deg,${primary}ed 0%,${secondary}c9 58%,${primary}88 100%)${safePhoto?',url("'+safePhoto+'") center/cover':''}!important}.home-kicker{border-color:${accent}88!important;color:#fff!important}`:'',
  palette.slider!==false?`.home-rotator{border-color:${accent}88!important;background:${primary}!important;box-shadow:0 9px 24px ${primary}25!important}.home-slide,.home-slide:nth-child(1),.home-slide:nth-child(2),.home-slide:nth-child(3){color:${themeInk}!important;background:linear-gradient(118deg,${primary} 0%,${secondary} 100%)${safePhoto?',url("'+safePhoto+'") center/cover':''}!important}.home-slide :is(p,span,b,strong,small,a,h2,h3){color:${themeInk}!important}.home-slide-label{color:${themeInk}!important;background:${accent}55!important}.home-slide-mini,.home-slide-cats a{color:${themeInk}!important;background:#ffffff20!important;border-color:${accent}88!important}.home-slide-mini span,.home-slide-mini b,.home-slide-mini strong,.home-slide-link,.home-slide-link b,.home-slide-link small,.home-slide-link em{color:${themeInk}!important}.home-slide-mini strong,.home-slide-link>strong{color:${accent}!important}.home-slide-icon{background:#ffffff25!important;color:var(--icon-color)!important;border-color:${accent}88!important}`:'',
  `h2,h3,.pagehead h1{color:${primary}!important}.event-gallery h3{color:${primary}!important}.event-gallery-grid img{border-color:${accent}88!important}`,
  palette.preset==='christmas'? `
   body,#app{background:#fff!important;color:#292929!important}
   #app .wrap,#app .home-content,#app .home-section,#app .tiles,#app .list,#app .category-menu-panel,#app .category-menu-children{background:#fff!important}
   #app .pagehead,#app .home-category-grid .tile,#app .tiles .tile,#app .card,#app .month,#app .report-card,#app .add-info-card{background:#fff!important;border:1px solid #f0c4c8!important;color:#292929!important;box-shadow:0 3px 12px #b51f3520!important}
   #app :is(h1,h2,h3,.home-section-head h2,.pagehead h1,.tile-name,.ci b,.card span,.card p,.month span,.report-card span,.add-info-card span){color:#292929!important}
   #app h2,#app h3,#app .home-section-head h2,#app .event-gallery h3{color:#b51f35!important}
   .top{background:#b51f35!important;border-bottom:2px solid #fff!important;box-shadow:0 2px 10px #b51f3525}
   .top :is(a,button,span,i){color:#fff!important}
   #app .home-hero:before{background:linear-gradient(115deg,#4b0b20d9 0%,#74152fc7 58%,#9a294899 100%)${safePhoto?',url("'+safePhoto+'") center/cover':''}!important}
    #app .home-hero.christmas-title-wrap .christmas-fixed-title{color:#fff!important;-webkit-text-fill-color:#fff!important;display:block!important;width:100%!important;max-width:100%!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.35!important;overflow-wrap:normal!important;word-break:normal!important;font-size:clamp(1.35rem,5.5vw,2.2rem)!important;text-align:center!important}
    #app .home-hero.christmas-title-wrap .christmas-fixed-title br{display:block!important}
   #app .home-kicker{border-color:#b51f35!important;color:#b51f35!important}
   #app .home-rotator{background:#fff!important;border:1px solid #efc3c9!important;box-shadow:0 4px 14px #b51f3518}
   #app .home-slide,#app .home-slide:nth-child(1),#app .home-slide:nth-child(2),#app .home-slide:nth-child(3){background:linear-gradient(125deg,#fff,#fff5f6)!important;color:#292929!important}
   #app .home-slide :is(p,span,b,strong,small,a,h2,h3),#app .home-slide-mini :is(span,b,strong),#app .home-slide-link :is(b,small,em){color:#292929!important}
   #app .home-slide-label{background:#b51f35!important;color:#fff!important}
   #app .home-slide-mini,.home-slide-cats a{background:#fff!important;border-color:#efc3c9!important;color:#b51f35!important}
   #app .home-slide-mini strong,#app .home-slide-link>strong{color:#b51f35!important}
   /* Christmas greeting templates: keep the main title still and place decoration below it */
   #app .christmas-fixed-title{position:relative!important;animation:none!important;transform:none!important;filter:none!important;z-index:2}
   #app .home-kicker{display:inline-flex!important;margin:12px 0 5px!important;position:relative!important;z-index:2}
   #app .christmas-wish-slide{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:9px;min-height:218px!important;padding:16px!important;overflow:hidden;border-radius:17px}
   #app .christmas-wish-red{background:linear-gradient(135deg,#a9001c,#e52b43 68%,#ff6877)!important;color:#fff!important}
   #app .christmas-wish-green{background:linear-gradient(135deg,#064d37,#13835a 65%,#7aa96b)!important;color:#fff!important}
   #app .christmas-wish-gold{background:linear-gradient(135deg,#7b1424,#b51f35 55%,#d69a37)!important;color:#fff!important}
   #app .christmas-wish-slide :is(.home-slide-label,.christmas-wish-copy b,.christmas-wish-copy p,.christmas-wish-link){color:#fff!important}
   #app .christmas-wish-slide .home-slide-label{align-self:flex-start;background:#ffffff27!important;border:1px solid #ffffff55!important;border-radius:30px;padding:5px 10px}
   #app .christmas-wish-copy{position:relative;z-index:2;max-width:82%}
   #app .christmas-wish-copy b{display:block;font-size:1.12rem;line-height:1.55;font-weight:900}
   #app .christmas-wish-copy p{margin:5px 0 0;font-size:.82rem;line-height:1.65;opacity:.96}
   #app .christmas-wish-art{position:absolute;right:9px;top:45px;width:112px;height:112px;display:grid;place-items:center;opacity:.98;pointer-events:none}
   #app .christmas-wish-art span{font-size:2.2rem;line-height:1.6;text-align:center;filter:drop-shadow(0 3px 5px #35000b55)}
   #app .christmas-wish-art img{width:100%;height:100%;object-fit:cover;border-radius:15px;border:2px solid #ffffffaa;box-shadow:0 5px 15px #38000c55}
   #app .christmas-wish-link{position:relative;z-index:2;align-self:flex-start;font-size:.78rem;font-weight:800;text-decoration:none;padding:6px 11px;border-radius:20px;background:#ffffff25;border:1px solid #ffffff66}
   #app .christmas-wish-link strong{margin-left:5px;color:#fff!important}
   @media(max-width:420px){#app .christmas-wish-slide{min-height:220px!important;padding:14px!important}#app .christmas-wish-copy{max-width:78%}#app .christmas-wish-copy b{font-size:1rem}#app .christmas-wish-art{right:5px;top:53px;width:94px;height:94px}#app .christmas-wish-art span{font-size:1.8rem}}
   @media(prefers-reduced-motion:reduce){#app .christmas-wish-slide{animation:none!important}}
   #app .btn:not(.alt){background:#b51f35!important;color:#fff!important;border:1px solid #b51f35!important;box-shadow:0 2px 8px #b51f3525}
   #app .nav a.on{color:#b51f35!important}
   #app .tile-icon{border:1px solid #efc3c9!important;box-shadow:0 2px 8px #b51f3512!important}
   #app .event-gallery-grid img{border:1px solid #efc3c9!important;box-shadow:0 3px 10px #b51f3518}
   body:before{content:"✦  🎄  ✦  🎀  ✦  🎄  ✦";position:fixed;z-index:9999;pointer-events:none;top:2px;left:0;width:100%;height:24px;text-align:center;font-size:15px;letter-spacing:5px;color:#b51f35;background:linear-gradient(90deg,#fff,#fff5f6,#fff);border-bottom:1px solid #f3dadd}
   body:after{content:"";position:fixed;inset:0;z-index:3;pointer-events:none;opacity:.32;background-image:radial-gradient(circle,#fff 0 2px,transparent 2.8px),radial-gradient(circle,#ffe9ed 0 1.5px,transparent 2.4px),radial-gradient(circle,#fff 0 1px,transparent 2px);background-size:83px 97px,117px 139px,61px 73px;background-position:0 0,35px 48px,20px 12px;animation:pkSnow 10s linear infinite}
   #app:before{content:"🎅🏻  ✦";position:fixed;z-index:4;pointer-events:none;right:10px;bottom:12px;font-size:clamp(22px,4vw,34px);filter:drop-shadow(0 2px 5px #b51f3525);animation:pkFloat 5s ease-in-out infinite}
   #app:after{content:"🌟  🛖  👶🏻  🐑";position:fixed;z-index:4;pointer-events:none;left:10px;bottom:12px;font-size:clamp(18px,3.2vw,28px);letter-spacing:2px;filter:drop-shadow(0 2px 5px #b51f3525);animation:pkFloat 6s ease-in-out infinite reverse}
   #app .home-slide-link.festival-slide-link{background:linear-gradient(135deg,#b90020,#ed243d)!important;border:1px solid #ffb7c2!important;box-shadow:0 8px 22px #65001455!important;color:#fff!important}
   #app .home-slide-link.festival-slide-link :is(b,strong){color:#fff!important}
   #app .santa-card-icon{font-size:34px!important;background:#fff!important;border:2px solid #ffd9df!important;border-radius:50%;width:54px;height:54px;display:grid;place-items:center;animation:pkSanta 2.8s ease-in-out infinite;box-shadow:0 3px 12px #57000f55}
   @keyframes pkSanta{0%,100%{transform:translateY(0) rotate(-5deg)}50%{transform:translateY(-7px) rotate(5deg)}}
   @keyframes pkSnow{0%{background-position:0 0,35px 48px}100%{background-position:0 260px,35px 310px}}
   @keyframes pkFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
   @media(max-width:600px){#app:before{right:4px;bottom:8px}#app:after{left:4px;bottom:8px}}
   @media(max-width:600px){#app .home-rotator{border-radius:18px}#app .home-category-grid .tile,#app .tiles .tile{box-shadow:0 3px 10px #b51f3518!important}.top{border-radius:0}}

   /* White-majority maroon Christmas palette: consistent cards, gold dividers, no green */
   body:before{display:none!important}
   body,#app{background:#fff!important;color:#74152f!important}
   #app .wrap,#app .home-content,#app .home-section,#app .tiles,#app .list,
   #app .category-menu-panel,#app .category-menu-children{background:#fff!important}
   /* Maroon panels use white text; white surfaces use maroon text */
   .top,#app .pagehead,#app .home-hero.christmas-title-wrap{
     background:#74152f!important;color:#fff!important;border-color:#e4bd45!important;
   }
   .top :is(a,button,span,i),#app .pagehead :is(h1,p,span),
   #app .home-hero.christmas-title-wrap :is(.christmas-fixed-title,p){
     color:#fff!important;
   }
   #app .home-hero.christmas-title-wrap{
     border:1px solid #e4bd45!important;border-radius:18px!important;
     padding:22px 18px!important;min-height:unset!important;overflow:visible!important;
   }
   #app .home-hero.christmas-title-wrap .christmas-fixed-title{
     color:#fff!important;text-shadow:none!important;line-height:1.45!important;
     overflow:visible!important;white-space:normal!important;
   }
   #app .home-hero.christmas-title-wrap .home-kicker{
     color:#74152f!important;background:#fff!important;border:1px solid #e4bd45!important;
     margin:14px 0 4px!important;
   }
   #app .home-section-head h2,#app h2,#app h3,#app .event-gallery h3{
     color:#74152f!important;line-height:1.5!important;margin-block:14px!important;
   }
   #app .pagehead{min-height:76px!important;padding:18px 16px!important;overflow:visible!important}
   #app .pagehead h1{color:#fff!important;line-height:1.45!important}
   /* Every content card shares one white background and the same gold outline */
   #app .home-category-grid .tile,#app .tiles .tile,#app .card,
   #app .month,#app .report-card,#app .add-info-card,
   #app .home-rotator,#app .christmas-rotator,#app .home-slide,
   #app .home-slide:nth-child(1),#app .home-slide:nth-child(2),
   #app .home-slide:nth-child(3),#app .christmas-wish-slide{
     background:#fff!important;background-image:none!important;
     color:#74152f!important;border:1px solid #e4bd45!important;
     box-shadow:0 3px 12px #74152f12!important;
   }
   #app .home-category-grid .tile :is(*),#app .tiles .tile :is(*),
   #app .card :is(*),#app .month :is(*),#app .report-card :is(*),
   #app .add-info-card :is(*),#app .home-slide :is(*),
   #app .christmas-wish-slide :is(*){color:#74152f!important}
   /* Keep seasonal artwork/decorative templates outside the content cards */
   #app .christmas-wish-art{display:none!important}
   #app .christmas-wish-slide{position:relative!important;overflow:visible!important;min-height:190px!important}
   #app .christmas-wish-slide:before{
     content:"✦  🎄  ✦";display:block;text-align:right;color:#e4bd45;
     font-size:19px;letter-spacing:5px;margin:0 4px 8px;
   }
   #app .christmas-wish-slide .home-slide-label{
     color:#74152f!important;background:#fff!important;border:1px solid #e4bd45!important;
   }
   #app .christmas-wish-link,#app .home-slide-link.festival-slide-link{
     background:#74152f!important;color:#fff!important;border:1px solid #e4bd45!important;
   }
   #app .christmas-wish-link :is(*),#app .home-slide-link.festival-slide-link :is(*){color:#fff!important}
   /* High-visibility icons: maroon glyph on white disc with gold keyline */
   #app .tile-icon,.santa-card-icon,.home-slide-icon{
     display:grid!important;place-items:center!important;
     background:#fff!important;color:#74152f!important;
     border:2px solid #e4bd45!important;box-shadow:0 2px 8px #74152f18!important;
     opacity:1!important;visibility:visible!important;
   }
   #app .tile-icon svg,#app .home-slide-icon svg{stroke:#74152f!important;opacity:1!important}
   #app .btn:not(.alt),#app button.btn,#app .tabs button.on,
   #app .nav a.on{
     background:#74152f!important;color:#fff!important;
     border:1px solid #e4bd45!important;font-weight:800!important;
   }
   #app .btn.alt,#app .btn.del{background:#fff!important;color:#74152f!important;border:1px solid #e4bd45!important}
   #app .btn.wa{background:#74152f!important;color:#fff!important;border:1px solid #e4bd45!important}
   #app .row,#app form.f,#app table,#app .empty{background:#fff!important;color:#74152f!important}
   #app form.f :is(label,small,p),#app .row :is(label,small,p,b,span),
   #app table :is(td,th),#app .empty{color:#74152f!important}
   #app input:not([type=checkbox]):not([type=color]),#app select,#app textarea{
     background:#fff!important;color:#74152f!important;border-color:#e4bd45!important;
   }
   #app input::placeholder,#app textarea::placeholder{color:#92727d!important;opacity:1!important}
   #app .nav{background:#fff!important;border-top:1px solid #e4bd45!important}
   #app .nav a{color:#74152f!important}
   #app .crumbs,#app .crumbs a,#app .upd,#app .foot{color:#74152f!important}
   #app .home-points span{background:#fff!important;color:#74152f!important;border:1px solid #e4bd45!important}
   #app .event-gallery-grid img{border:1px solid #e4bd45!important}
   #app .home-section-head,#app .pagehead,#app h1,#app h2,#app h3{scroll-margin-top:100px!important}
   /* Contrast correction: dark maroon text on white surfaces; white text only on maroon surfaces */
#app{color:#74152f!important}
#app :is(p,span,b,strong,small,label,li,td,th,a,em,i,h1,h2,h3,h4){color:#74152f!important}
#app .top,#app .pagehead,#app .home-hero.christmas-title-wrap,#app .btn:not(.alt),#app button.btn,#app .tabs button.on,#app .nav a.on,#app .home-slide-link.festival-slide-link,#app .christmas-wish-link{color:#fff!important}
#app .top :is(*),#app .pagehead :is(*),#app .home-hero.christmas-title-wrap :is(.christmas-fixed-title,p),#app .btn:not(.alt) :is(*),#app button.btn :is(*),#app .tabs button.on :is(*),#app .nav a.on :is(*),#app .home-slide-link.festival-slide-link :is(*),#app .christmas-wish-link :is(*){color:#fff!important}
#app .home-category-grid .tile :is(*),#app .tiles .tile :is(*),#app .card :is(*),#app .month :is(*),#app .report-card :is(*),#app .add-info-card :is(*),#app .home-slide :is(*),#app .christmas-wish-slide :is(*),#app .home-rotator :is(*){color:#74152f!important}
#app .home-category-grid .tile,#app .tiles .tile,#app .card,#app .month,#app .report-card,#app .add-info-card,#app .home-rotator,#app .christmas-rotator,#app .home-slide,#app .christmas-wish-slide{background:#fff!important;background-image:none!important}
#app .tile-icon :is(*),#app .home-slide-icon :is(*),#app .santa-card-icon{color:#74152f!important;fill:#74152f!important;stroke:#74152f!important}
#app .home-slide-label,#app .christmas-wish-slide .home-slide-label{background:#fff!important;color:#74152f!important}
#app .home-section-head h2,#app h2,#app h3,#app .event-gallery h3{color:#74152f!important}
#app .btn.alt,#app .btn.del{color:#74152f!important;background:#fff!important}
#app .btn.alt :is(*),#app .btn.del :is(*){color:#74152f!important}
#app input,#app select,#app textarea{color:#74152f!important;background:#fff!important}
#app input::placeholder,#app textarea::placeholder{color:#80616b!important}


/* Christmas hero and rotating greeting cards: colored surfaces with white typography */
#app .home-hero.christmas-title-wrap{
 background:linear-gradient(125deg,#4b0b20 0%,#74152f 52%,#9a2948 100%)!important;
 background-image:linear-gradient(125deg,#4b0b20 0%,#74152f 52%,#9a2948 100%)!important;
 border:1px solid #e4bd45!important;box-shadow:0 8px 22px rgba(76,12,32,.2)!important;
}
#app .home-hero.christmas-title-wrap:before{display:none!important;background:none!important}
#app .home-hero.christmas-title-wrap :is(h1,.christmas-fixed-title,.home-kicker,p,.home-points span,.home-stat,.home-stat b,.home-stat span){color:#fff!important}
#app .home-hero.christmas-title-wrap .home-kicker{
 background:rgba(255,255,255,.12)!important;border:1px solid #e4bd45!important;
}
#app .home-hero.christmas-title-wrap .home-points span,
#app .home-hero.christmas-title-wrap .home-stat{
 background:rgba(255,255,255,.10)!important;border:1px solid rgba(228,189,69,.72)!important;
}
#app .home-hero.christmas-title-wrap .sbox{background:#fff!important;border:1px solid #e4bd45!important}
#app .home-hero.christmas-title-wrap .sbox input{background:#fff!important;color:#74152f!important}
#app .home-hero.christmas-title-wrap .sbox input::placeholder{color:#80616b!important}
#app .home-hero.christmas-title-wrap .sbox button{background:#74152f!important;color:#fff!important}
#app .home-rotator.christmas-rotator{
 background:transparent!important;border:0!important;box-shadow:none!important;
}
#app .christmas-rotator .home-slide,
#app .christmas-rotator .home-slide:nth-child(1),
#app .christmas-rotator .home-slide:nth-child(2),
#app .christmas-rotator .home-slide:nth-child(3),
#app .christmas-rotator .christmas-wish-slide{
 background:linear-gradient(130deg,#4b0b20 0%,#74152f 58%,#9a2948 100%)!important;
 background-image:linear-gradient(130deg,#4b0b20 0%,#74152f 58%,#9a2948 100%)!important;
 color:#fff!important;border:1px solid #e4bd45!important;
 box-shadow:0 6px 18px rgba(76,12,32,.18)!important;
}
#app .christmas-rotator .christmas-wish-green,
#app .christmas-rotator .christmas-wish-gold{
 background:linear-gradient(130deg,#5a1028 0%,#74152f 58%,#9a2948 100%)!important;
}
#app .christmas-rotator .home-slide :is(*),
#app .christmas-rotator .christmas-wish-slide :is(*),
#app .christmas-rotator .home-slide-link,
#app .christmas-rotator .home-slide-mini,
#app .christmas-rotator .home-slide-cats a{color:#fff!important}
#app .christmas-rotator .home-slide-label{
 color:#fff!important;background:rgba(255,255,255,.13)!important;
 border:1px solid rgba(228,189,69,.8)!important;
}
#app .christmas-rotator .christmas-wish-link,
#app .christmas-rotator .home-slide-link.festival-slide-link{
 color:#fff!important;background:rgba(255,255,255,.12)!important;border:1px solid #e4bd45!important;
}
#app .christmas-rotator .home-slide-icon{
 background:rgba(255,255,255,.12)!important;color:#fff!important;border:1px solid #e4bd45!important;
}
#app .christmas-rotator .home-slide-mini,
#app .christmas-rotator .home-slide-cats a{
 background:rgba(255,255,255,.10)!important;border:1px solid rgba(228,189,69,.65)!important;
}
#app .christmas-rotator .home-slide-controls button{
 color:#fff!important;background:#74152f!important;border:1px solid #e4bd45!important;
}
#app .christmas-rotator .home-slide-dot{background:#fff!important}
#app .christmas-rotator .home-slide-dot.active{background:#e4bd45!important}

/* Christmas: unify footer, add-information callout and Coming Soon with maroon surfaces */
.site-footer{
 background:linear-gradient(135deg,#4b0b20 0%,#74152f 58%,#541027 100%)!important;
 color:#fff!important;border:1px solid #d8b34f!important;
 box-shadow:0 -5px 22px rgba(76,12,32,.16)!important;
}
.site-footer :is(b,strong,span,p,small,summary,a,i,.footer-copy,.footer-social-title){
 color:#fff!important;
}
.site-footer .footer-brand>b{color:#fff!important}
.site-footer .footer-brand>span,.site-footer .footer-brand p,
.site-footer .footer-legal summary,.site-footer .footer-legal p,
.site-footer .footer-copy,.site-footer .footer-links i{color:#fff!important;opacity:.92}
.site-footer .footer-legal{border-top:1px solid #d8b34f!important}
.site-footer .footer-social a{border:1px solid #d8b34f!important;background:rgba(255,255,255,.12)!important}
.site-footer .footer-social svg{fill:#fff!important;stroke:#fff!important}
.site-footer .footer-social a:nth-child(2) svg{fill:none!important}
.site-footer .footer-social .footer-play{fill:#fff!important}
#app section.add-info-card,#app .add-info-card{
 background:linear-gradient(125deg,#4b0b20 0%,#74152f 62%,#541027 100%)!important;
 border:1px solid #d8b34f!important;box-shadow:0 6px 18px rgba(76,12,32,.15)!important;
}
#app .add-info-card:after{background:rgba(216,179,79,.13)!important}
#app .add-info-card :is(b,strong,span,small,p){color:#fff!important}
#app .add-info-button{
 background:#fff!important;color:#74152f!important;border:1px solid #d8b34f!important;
 box-shadow:0 4px 12px rgba(35,5,15,.2)!important;animation:none!important;
}
#app .add-info-button :is(*,.add-info-arrow){color:#74152f!important}
#app .launch-note{
 background:linear-gradient(120deg,#4b0b20,#74152f)!important;
 color:#fff!important;border:1px solid #d8b34f!important;
 box-shadow:0 3px 10px rgba(76,12,32,.16)!important;
}


/* Search area: maroon gradient frame with a bright, light page around it */
body,#app{background:#fbfaf8!important}
#app .wrap,#app .home-content,#app .home-section{background:transparent!important}
#app .home-hero.christmas-title-wrap{
  background:linear-gradient(128deg,#3f091b 0%,#68132c 48%,#8f2947 100%)!important;
  background-image:linear-gradient(128deg,#3f091b 0%,#68132c 48%,#8f2947 100%)!important;
  color:#fff!important;border:1px solid #e4bd45!important;
  box-shadow:0 10px 28px rgba(76,12,32,.16)!important;
}
#app .home-hero.christmas-title-wrap .sbox{
  background:linear-gradient(115deg,#4b0b20 0%,#74152f 55%,#9a2948 100%)!important;
  border:1px solid #e4bd45!important;border-radius:15px!important;
  padding:5px!important;gap:5px!important;
  box-shadow:0 5px 16px rgba(25,3,12,.2)!important;
}
#app .home-hero.christmas-title-wrap .sbox input{
  background:#fff!important;color:#74152f!important;border:0!important;
  border-radius:10px!important;
}
#app .home-hero.christmas-title-wrap .sbox input::placeholder{color:#80616b!important;opacity:1!important}
#app .home-hero.christmas-title-wrap .sbox button{
  background:linear-gradient(135deg,#74152f,#4b0b20)!important;
  color:#fff!important;border:1px solid #e4bd45!important;border-radius:10px!important;
}


/* Homepage first-screen hero: full maroon gradient with clear white typography */
#app .home-hero.christmas-title-wrap{
 background:linear-gradient(132deg,#3d081a 0%,#64122b 48%,#8d2947 100%)!important;
 background-image:linear-gradient(132deg,#3d081a 0%,#64122b 48%,#8d2947 100%)!important;
 color:#fff!important;border:1px solid #e4bd45!important;
 box-shadow:0 12px 30px rgba(61,8,26,.2)!important;
}
#app .home-hero.christmas-title-wrap .christmas-fixed-title,
#app .home-hero.christmas-title-wrap .home-kicker,
#app .home-hero.christmas-title-wrap>p,
#app .home-hero.christmas-title-wrap .home-points,
#app .home-hero.christmas-title-wrap .home-stat-row,
#app .home-hero.christmas-title-wrap .home-stat{color:#fff!important}
#app .home-hero.christmas-title-wrap .home-kicker{
 background:rgba(255,255,255,.13)!important;border:1px solid rgba(228,189,69,.8)!important;
}
#app .home-hero.christmas-title-wrap .home-points span,
#app .home-hero.christmas-title-wrap .home-stat{
 background:rgba(255,255,255,.10)!important;border:1px solid rgba(228,189,69,.7)!important;
}

/* Remove green hues from any legacy seasonal gradients and decorative layers */
   #app :is(.christmas-wish-green,.home-slide:nth-child(2)){background:#fff!important}
   body:after{z-index:3!important;pointer-events:none!important}
   #app:before,#app:after{pointer-events:none!important}
   @media(max-width:600px){
     #app .home-hero.christmas-title-wrap{padding:18px 14px!important}
     #app .christmas-fixed-title{font-size:clamp(1.35rem,6vw,2rem)!important}
     #app .pagehead{padding:16px 13px!important}
     #app .pagehead h1{font-size:1.3rem!important}
     #app .home-category-grid .tile,#app .tiles .tile,#app .card,
     #app .month,#app .report-card,#app .add-info-card,
     #app .home-slide,#app .christmas-wish-slide{background:#fff!important}
   }

/* Christmas homepage category squares: deep maroon surfaces with readable white labels */
#app .home-category-grid .tile{
 background:linear-gradient(145deg,#3d081a 0%,#64122b 54%,#842541 100%)!important;
 color:#fff!important;border:1px solid #d8b34f!important;
 box-shadow:0 5px 15px rgba(61,8,26,.18)!important;
}
#app .home-category-grid .tile :is(.tile-name,b,strong,span){color:#fff!important}
#app .home-category-grid .tile .tile-icon{
 display:grid!important;place-items:center!important;
 width:44px!important;height:44px!important;flex:0 0 44px!important;
 color:#fff!important;background:rgba(255,255,255,.13)!important;
 border:1px solid #e4bd45!important;border-radius:14px!important;
 box-shadow:0 2px 8px rgba(20,3,9,.18)!important;
}
#app .home-category-grid .tile .tile-icon svg{
 width:25px!important;height:25px!important;color:#fff!important;
 stroke:#fff!important;opacity:1!important;
}
#app .home-category-grid .tile:active{filter:brightness(1.12)!important}
#app .home-category-grid .category-skeleton{
 background:linear-gradient(135deg,#4b0b20,#74152f)!important;
 border:1px solid #d8b34f!important;
}
#app .home-category-grid .tile:focus-visible{
 outline:3px solid #e4bd45!important;outline-offset:3px!important;
}
@media(max-width:600px){
 #app .home-category-grid .tile{min-height:104px!important;padding:13px 8px!important}
 #app .home-category-grid .tile .tile-name{font-size:.82rem!important;line-height:1.5!important}
 #app .home-category-grid .tile .tile-icon{width:40px!important;height:40px!important;flex-basis:40px!important}
}


  ` : ''
 ].filter(Boolean);
 style.textContent=css.join('\n');
 renderFestivalSideGif();
 if(annual){const now=new Date(),next=new Date(now);if(now.getMonth()===11&&now.getDate()<=26){next.setMonth(11,27,0,0,0);if(next<=now)next.setFullYear(next.getFullYear()+1)}else{next.setMonth(11,1,0,0,0);if(next<=now)next.setFullYear(next.getFullYear()+1)}festivalExpiryTimer=setTimeout(async()=>{await loadPublic();if(location.pathname==='/'||location.pathname==='')homeView()},next-Date.now())}
 else {const remaining=until-Date.now();festivalExpiryTimer=setTimeout(()=>{ACTIVE_EVENT=null;applyFestivalTheme();if(location.pathname==='/'||location.pathname==='')homeView()},Math.min(remaining,2147480000));}
}

/* Temporary festival theme styles are scoped to active local-event records. */
// ---------- ADMIN ----------
const A={tab:'pending',cats:[],items:[],msgs:[],set:{},edit:null,q:'',cf:'',catQ:'',msgFilter:'all',msgQ:''};
let resetEmailDraft='';
async function adminView(){
  setTitle('അഡ്മിൻ');
  if(passwordRecovery)return view(`<h2 style="margin-top:6px">പുതിയ പാസ്‌വേഡ് നൽകുക</h2><p class="upd">പുതിയ പാസ്‌വേഡ് രണ്ടുതവണ നൽകുക.</p><form class="f" onsubmit="saveNewPassword(event)"><label>പുതിയ പാസ്‌വേഡ്<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>പാസ്‌വേഡ് വീണ്ടും നൽകുക<input name="confirm" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">പാസ്‌വേഡ് മാറ്റുക</button></form>`);
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return view(`<h2 style="margin-top:6px">അഡ്മിൻ ലോഗിൻ</h2><form class="f" onsubmit="doLogin(event)"><label>ഇമെയിൽ<input name="email" type="email" required autocomplete="username"></label><label>പാസ്‌വേഡ്<span style="display:flex;align-items:center;gap:8px;position:relative"><input id="admin-password" name="password" type="password" required autocomplete="current-password" style="flex:1;min-width:0;padding-right:12px"><button type="button" class="btn alt sm" onclick="toggleAdminPassword()" aria-label="പാസ്‌വേഡ് കാണിക്കുക" style="flex:none;white-space:nowrap">👁 കാണുക</button></span></label><button class="btn">ലോഗിൻ</button></form><p style="text-align:center;margin:13px 0"><button type="button" class="btn alt sm" onclick="showResetForm()">പാസ്‌വേഡ് മറന്നോ?</button></p>`);
  await aLoad();aRender();
}
window.showResetForm=()=>{const e=document.querySelector('input[name="email"]');if(e)resetEmailDraft=e.value.trim();view(`<h2 style="margin-top:6px">പാസ്‌വേഡ് റീസെറ്റ്</h2><p class="upd">അക്കൗണ്ടുമായി ബന്ധിപ്പിച്ച ഇമെയിൽ നൽകുക. പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ഇമെയിലിലേക്ക് അയയ്ക്കും.</p><form class="f" onsubmit="sendPasswordReset(event)"><label>ഇമെയിൽ<input name="email" type="email" value="${esc(resetEmailDraft)}" required autocomplete="email"></label><button class="btn">റീസെറ്റ് ലിങ്ക് അയയ്ക്കുക</button></form><p style="text-align:center;margin:13px 0"><button type="button" class="btn alt sm" onclick="adminView()">ലോഗിൻ പേജിലേക്ക് മടങ്ങുക</button></p>`)};
window.sendPasswordReset=async e=>{e.preventDefault();const email=new FormData(e.target).get('email').trim();const b=e.target.querySelector('button[type="submit"],button:not([type])');if(b)b.disabled=true;const {error}=await sb.auth.resetPasswordForEmail(email);if(error){if(b)b.disabled=false;return alert('റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനായില്ല: '+error.message)}resetEmailDraft=email;view(`<div class="empty"><b>റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനുള്ള അഭ്യർത്ഥന സ്വീകരിച്ചു.</b><p>ഈ ഇമെയിൽ വിലാസവുമായി അക്കൗണ്ട് ഉണ്ടെങ്കിൽ പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ലഭിക്കും. Inbox, Spam ഫോൾഡറുകൾ പരിശോധിക്കുക.</p></div><button type="button" class="btn alt" onclick="adminView()">ലോഗിൻ പേജിലേക്ക് മടങ്ങുക</button>`)};
window.saveNewPassword=async e=>{e.preventDefault();const f=new FormData(e.target),password=f.get('password');if(password!==f.get('confirm'))return alert('രണ്ട് പാസ്‌വേഡുകളും ഒരുപോലെ ആയിരിക്കണം.');if(password.length<8)return alert('കുറഞ്ഞത് 8 അക്ഷരങ്ങളുള്ള പാസ്‌വേഡ് നൽകുക.');const b=e.target.querySelector('button');b.disabled=true;const {error}=await sb.auth.updateUser({password});if(error){b.disabled=false;return alert('പാസ്‌വേഡ് മാറ്റാനായില്ല: '+error.message)}passwordRecovery=false;await sb.auth.signOut();view(`<div class="empty"><b>പാസ്‌വേഡ് വിജയകരമായി മാറ്റി.</b><p>പുതിയ പാസ്‌വേഡ് ഉപയോഗിച്ച് വീണ്ടും ലോഗിൻ ചെയ്യാം.</p></div><button type="button" class="btn" onclick="adminView()">ലോഗിൻ ചെയ്യുക</button>`)};

window.toggleAdminPassword=()=>{const p=document.getElementById('admin-password');const b=p?.parentElement?.querySelector('button');if(!p||!b)return;const show=p.type==='password';p.type=show?'text':'password';b.textContent=show?'🙈 മറയ്ക്കുക':'👁 കാണുക';b.setAttribute('aria-label',show?'പാസ്‌വേഡ് മറയ്ക്കുക':'പാസ്‌വേഡ് കാണിക്കുക')};
window.doLogin=async e=>{e.preventDefault();const f=new FormData(e.target);const {error}=await sb.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error)return alert('ലോഗിൻ പരാജയപ്പെട്ടു: '+error.message);adminView()};
window.doLogout=async()=>{const {error}=await sb.auth.signOut();if(error)return alert('ലോഗൗട്ട് ചെയ്യാനായില്ല: '+error.message);A.edit=null;adminView()};
async function aLoad(){
  const [c,pending,items,m,s]=await Promise.all([
    sb.from('categories').select('*').order('sort').order('id'),
    sb.from('items').select('*').eq('status','pending').order('created_at',{ascending:true}).limit(100),
    sb.from('items').select('*').neq('status','pending').order('updated_at',{ascending:false}).limit(200),
    sb.from('messages').select('*').order('created_at',{ascending:false}).limit(50),
    sb.from('settings').select('*')]);
  for(const r of [c,pending,items,m,s])if(r.error)throw r.error;
  A.cats=c.data||[];A.items=[...(pending.data||[]),...(items.data||[])];A.msgs=m.data||[];A.set=Object.fromEntries((s.data||[]).map(r=>[r.key,r.value]));
  CM=Object.fromEntries(A.cats.map(x=>[x.id,x]));CATS=A.cats;window._loaded=0;
}
async function refreshAll(){await aLoad();window._loaded=0;aRender()}
const F=(l,n,v='',t='text',x='')=>`<label>${l}<input name="${n}" type="${t}" value="${esc(v)}" ${x}></label>`;
const T=(l,n,v='',r=4)=>`<label>${l}<textarea name="${n}" rows="${r}">${esc(v)}</textarea></label>`;
const S=(l,n,o,v)=>`<label>${l}<select name="${n}">${o.map(([k,t])=>`<option value="${k}" ${String(k)==String(v??'')?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const C=(l,n,v)=>`<label class="chk"><input type="checkbox" name="${n}" ${v?'checked':''}> ${l}</label>`;
function tree(pid=null,d=0){return sortedCats(A.cats.filter(c=>(c.parent_id??null)==pid)).flatMap(c=>[[c,d],...tree(c.id,d+1)])}
function adminCatRows(){
 const q=String(A.catQ||'').trim().toLowerCase();
 const rows=tree().filter(([c])=>!q||String(c.name||'').toLowerCase().includes(q)||chain(c.id).map(x=>String(x.name||'')).join(' ').toLowerCase().includes(q));
 return rows.map(([c,d])=>{
  const parent=q&&d?' · '+esc(chain(c.id).slice(0,-1).map(x=>x.name).join(' › ')):'';
  const hidden=c.hidden?'<span class="badge">മറച്ചത്</span>':'';
  const visibility=c.hidden?'കാണിക്കുക':'മറയ്ക്കുക';
  return '<div class="row admin-cat-row depth-'+Math.min(d,3)+'"><div class="admin-cat-title"><b>'+esc(c.icon||'')+' '+esc(c.name)+'</b> '+hidden+'</div><small class="admin-cat-meta">'+(d?'↳ ഉപവിഭാഗം':'പ്രധാന വിഭാഗം')+' · '+A.items.filter(i=>i.category_id==c.id).length+' വിവരം'+parent+'</small><div class="acts admin-cat-actions"><button class="btn alt sm" onclick="newCat('+c.id+')">+ ഉപവിഭാഗം</button><button class="btn alt sm" onclick="editCat('+c.id+')">എഡിറ്റ്</button><button class="btn alt sm" onclick="togCat('+c.id+')">'+visibility+'</button><button class="btn del sm" onclick="delCat('+c.id+')">നീക്കുക</button></div></div>';
 }).join('')||'<p class="empty">ഈ പേരിൽ വിഭാഗങ്ങളൊന്നും കണ്ടെത്തിയില്ല.</p>';
}
function aRender(){
  const pend=A.items.filter(i=>i.status=='pending').length;
  const tabs=[['pending',`⏳ പുതിയവ (${pend})`],['items','📋 വിവരങ്ങൾ'],['festival','🎉 ആഘോഷ തീം'],['cats','🗂️ വിഭാഗങ്ങൾ'],['msgs',`✉️ സന്ദേശങ്ങൾ (${A.msgs.length})`],['set','⚙️ സെറ്റിംഗ്സ്']];
  let b='';
  if(A.edit)b=A.edit.type=='item'?itemForm(A.edit.row):catForm(A.edit.row);
  else if(A.tab=='pending'){const l=A.items.filter(i=>i.status=='pending');b=l.length?l.map(i=>`<div class="row"><b>${esc(i.title)}</b><br><small>${esc(label(i.category_id))}${i.place?' · '+esc(i.place):''}${i.phone?' · '+esc(i.phone):''}</small>${i.subtitle?`<div>${esc(i.subtitle)}</div>`:''}${i.body?`<div class="body" style="margin:4px 0">${esc(i.body)}</div>`:''}${i.image_url?`<img src="${esc(i.image_url)}" style="max-width:120px;border-radius:8px">`:''}<div class="acts"><button class="btn sm" onclick="setStatus(${i.id},'published')">✅ അംഗീകരിക്കുക</button><button class="btn alt sm" onclick="editItem(${i.id})">എഡിറ്റ്</button><button class="btn del sm" onclick="delItem(${i.id})">നിരസിക്കുക</button></div></div>`).join(''):'<p class="empty">പരിശോധിക്കാൻ പുതിയ വിവരങ്ങളൊന്നുമില്ല.</p>'}
  else if(A.tab=='items'){
    const q=A.q.toLowerCase();let l=A.items.filter(i=>i.status!='pending'&&(!A.cf||i.category_id==A.cf)&&(!q||(i.title+' '+(i.place||'')).toLowerCase().includes(q)));
    b=`<div class="btns"><button class="btn" onclick="newItem()">➕ പുതിയ വിവരം</button></div><div class="f" style="margin-bottom:10px"><select onchange="A.cf=this.value;aRender()"><option value="">എല്ലാ വിഭാഗവും</option>${catOptions(A.cf)}</select><input placeholder="പേര് തിരയുക" value="${esc(A.q)}" onchange="A.q=this.value;aRender()"></div>
    ${l.slice(0,100).map(i=>`<div class="row"><b>${esc(i.title)}</b> ${i.hidden?'<span class="badge">മറച്ചത്</span>':''}${i.unconfirmed?'<span class="badge">സ്ഥിരീകരിച്ചിട്ടില്ല</span>':''}${i.status=='rejected'?'<span class="badge r">നിരസിച്ചത്</span>':''}<br><small>${esc(label(i.category_id))} · ${fdate(i.updated_at)}</small><div class="acts"><button class="btn alt sm" onclick="editItem(${i.id})">എഡിറ്റ്</button><button class="btn alt sm" onclick="togItem(${i.id})">${i.hidden?'കാണിക്കുക':'മറയ്ക്കുക'}</button><button class="btn del sm" onclick="delItem(${i.id})">നീക്കുക</button></div></div>`).join('')||'<p class="empty">വിവരങ്ങളില്ല.</p>'}${l.length>100?'<p class="empty">ആദ്യ 100 മാത്രം. മുകളിൽ ഫിൽട്ടർ ഉപയോഗിക്കുക.</p>':''}`;
  }else if(A.tab=='festival'){
    const eventItems=A.items.filter(i=>topCategoryId(i.category_id)===3);
    b=`<p class="upd">ആഘോഷം തിരഞ്ഞെടുക്കി എഡിറ്റ് ചെയ്യുക. ഫോട്ടോകൾ, നിറങ്ങൾ, ബാനർ, സ്ലൈഡർ, തീമിന്റെ അവസാന സമയം എന്നിവ ഇവിടെ നിയന്ത്രിക്കാം.</p>
    <div class="btns"><button class="btn" onclick="A.cf='3';newItem()">➕ പുതിയ ആഘോഷം ചേർക്കുക</button></div>
    ${eventItems.map(i=>`<div class="row"><b>${esc(i.title)}</b> ${i.theme_palette?.enabled===false?'<span class="badge">തീം ഓഫ്</span>':i.theme_until&&new Date(i.theme_until)>new Date()?'<span class="badge">തീം സജീവം</span>':'<span class="badge">തീം സെറ്റ് ചെയ്യുക</span>'}<br><small>${esc(i.place||label(i.category_id))} · ${Array.isArray(i.gallery_images)?i.gallery_images.length:0} ഫോട്ടോ</small><div class="acts"><button class="btn alt sm" onclick="editItem(${i.id})">തീം / ഫോട്ടോ ക്രമീകരിക്കുക</button></div></div>`).join('')||'<p class="empty">ആഘോഷ വിവരങ്ങളില്ല. പുതിയ ആഘോഷം ചേർക്കുക.</p>'}`;
  }else if(A.tab=='cats')b=`<div class="btns"><button class="btn" onclick="newCat(null)">➕ പുതിയ പ്രധാന വിഭാഗം</button></div><input type="search" placeholder="വിഭാഗം / ഉപവിഭാഗം തിരയുക..." value="${esc(A.catQ)}" oninput="A.catQ=this.value;document.getElementById('admin-cat-results').innerHTML=adminCatRows()" style="width:100%;margin:8px 0 12px"><div id="admin-cat-results">${adminCatRows()}</div>`;
  else if(A.tab=='msgs'){
    const isReport=m=>String(m.message||'').includes('വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്');
    const reports=A.msgs.filter(isReport), normal=A.msgs.filter(m=>!isReport(m));
    const list=(A.msgFilter==='reports'?reports:A.msgFilter==='normal'?normal:A.msgs).filter(m=>!A.msgQ||(String(m.name||'')+' '+String(m.phone||'')+' '+String(m.message||'')).toLowerCase().includes(A.msgQ.toLowerCase()));
    b=`<div class="msg-summary"><div><b>${A.msgs.length}</b><small>ആകെ സന്ദേശങ്ങൾ</small></div><div><b>${reports.length}</b><small>തെറ്റായ വിവരം റിപ്പോർട്ടുകൾ</small></div></div>
    <div class="msg-filters"><button class="btn sm ${A.msgFilter==='all'?'':'alt'}" onclick="A.msgFilter='all';aRender()">എല്ലാം (${A.msgs.length})</button><button class="btn sm ${A.msgFilter==='reports'?'':'alt'}" onclick="A.msgFilter='reports';aRender()">⚑ റിപ്പോർട്ടുകൾ (${reports.length})</button><button class="btn sm ${A.msgFilter==='normal'?'':'alt'}" onclick="A.msgFilter='normal';aRender()">സാധാരണ സന്ദേശങ്ങൾ (${normal.length})</button></div>
    <input class="msg-search" type="search" placeholder="പേര് / ഫോൺ / സന്ദേശം തിരയുക" value="${esc(A.msgQ)}" oninput="A.msgQ=this.value;aRender()">
    ${list.map(m=>`<div class="row msg-row"><div class="msg-head"><b>${esc(m.name||'പേര് നൽകിയിട്ടില്ല')}</b>${isReport(m)?'<span class="badge r">തെറ്റായ വിവരം റിപ്പോർട്ട്</span>':''}</div>${m.phone?`<a href="tel:${digits(m.phone)}">${esc(m.phone)}</a>`:''}<br><small>${fdate(m.created_at)}</small><div class="body msg-body">${esc(m.message)}</div><button class="btn del sm" onclick="delMsg(${m.id})">നീക്കുക</button></div>`).join('')||'<p class="empty">ഈ വിഭാഗത്തിൽ സന്ദേശങ്ങളില്ല.</p>'}
    <p class="upd">ഏറ്റവും പുതിയ 50 സന്ദേശങ്ങളാണ് ഇപ്പോൾ കാണിക്കുന്നത്.</p>`;
  }
  else b=`<form class="f" onsubmit="saveSet(event)">${F('Instagram ലിങ്ക്','instagram',A.set.instagram,'url')}${F('Facebook ലിങ്ക്','facebook',A.set.facebook,'url')}${F('WhatsApp നമ്പർ','whatsapp',A.set.whatsapp,'tel')}${F('ഫോൺ നമ്പർ','phone',A.set.phone,'tel')}<button class="btn">സേവ് ചെയ്യുക</button></form>
    <div class="btns"><button class="btn alt" onclick="backup()">💾 ബാക്കപ്പ് ഡൗൺലോഡ് (JSON)</button></div>`;
  const publishedCount=A.items.filter(i=>i.status==='published'&&!i.hidden).length;
  view(`<div class="admin-head"><h2>അഡ്മിൻ പാനൽ</h2><button class="btn alt sm" onclick="doLogout()">ലോഗൗട്ട്</button></div><div class="admin-overview"><div><b>${pend}</b><span>പരിശോധനയ്ക്ക്</span></div><div><b>${publishedCount}</b><span>ലഭ്യമായത്</span></div><div><b>${A.cats.length}</b><span>വിഭാഗങ്ങൾ</span></div></div>${A.edit?'':`<div class="tabs admin-tabs">${tabs.map(([k,t])=>`<button class="${A.tab==k?'on':''}" onclick="A.tab='${k}';aRender()">${t}</button>`).join('')}</div>`}${A.edit?'<p class="admin-hint">വിവരങ്ങൾ ശ്രദ്ധിച്ച് പൂരിപ്പിച്ച് സേവ് ചെയ്യുക.</p>':''}${b}`);
}
const blank=()=>({id:0});
window.newItem=()=>{A.edit={type:'item',row:{category_id:A.cf||'',status:'published'}};aRender()};
window.editItem=id=>{A.edit={type:'item',row:A.items.find(i=>i.id==id)};aRender()};
function itemForm(r){
 const eventItem=!!r.category_id&&topCategoryId(+r.category_id)===3;
 const gallery=Array.isArray(r.gallery_images)?r.gallery_images:[];
 return `<h3>${r.id?'വിവരം എഡിറ്റ് ചെയ്യുക':'പുതിയ വിവരം'}</h3><form class="f" onsubmit="saveItem(event,${r.id||0})">
 <label>വിഭാഗം<select name="category_id" required onchange="toggleFestivalFields()"><option value="">തിരഞ്ഞെടുക്കുക</option>${catOptions(r.category_id)}</select></label>
 ${F('പേര് / തലക്കെട്ട്','title',r.title,'text','required')}${F('ചെറു വിവരണം','subtitle',r.subtitle)}${F('സ്ഥലം','place',r.place)}${F('ഫോൺ നമ്പർ','phone',r.phone,'tel')}${F('WhatsApp നമ്പർ (ഫോൺ തന്നെയെങ്കിൽ ഒഴിച്ചിടുക)','whatsapp',r.whatsapp,'tel')}${F('മാപ്പ് ലിങ്ക്','map_url',r.map_url,'url')}
 ${S('ആഘോഷ മാസം (ആഘോഷങ്ങൾക്ക് മാത്രം)','month',[['','—'],...MONTHS.map((m,k)=>[k+1,m])],r.month)}
 ${T('വിശദാംശങ്ങൾ','body',r.body,5)}${T('പട്ടിക വിവരങ്ങൾ (ഓരോ വരിയിലും തലക്കെട്ട്: വിവരം)','fields',r.fields,6)}
 <input type="hidden" name="image_url" value="${esc(r.image_url||'')}">
 <section id="festival-options" style="display:${eventItem?'grid':'none'};gap:10px;padding:13px;border:1px solid #d7e6d3;border-radius:14px;background:#f2f8ed">
  <h3 style="margin:0">🎉 ആഘോഷ ഫോട്ടോകളും താൽക്കാലിക തീമും</h3>
  <p class="admin-hint">പരമാവധി 12 ഫോട്ടോകൾ. ശുപാർശ: പ്രധാന ബാനറിന് 1600 × 900 px (16:9); ഗാലറിക്ക് 1080 × 1350 px അല്ലെങ്കിൽ 1080 × 1080 px. JPG / PNG / WebP ഫോർമാറ്റ് ഉപയോഗിക്കുക. വലിയ ഫോട്ടോകൾ സൈറ്റ് സ്വയം കംപ്രസ് ചെയ്യും.</p>
  <div id="festival-image-preview" class="event-admin-gallery">${gallery.map((u,k)=>'<div class="event-admin-thumb"><img src="'+esc(u)+'" alt="ആഘോഷ ചിത്രം"><button type="button" class="btn del sm" onclick="removeFestivalImage('+k+')">നീക്കുക</button><label>ഈ ഫോട്ടോയുടെ പ്രത്യേക വിവരം<textarea name="gallery_caption_'+k+'" rows="2" maxlength="240" placeholder="ഉദാ: നേർച്ചയുടെ ദീപാലങ്കാരം, ആന എഴുന്നള്ളിപ്പ്, ചന്ദനക്കുട ഘോഷയാത്ര...">'+esc(r.theme_palette?.photoCaptions?.[k]||'')+'</textarea></label></div>').join('')}</div>
  <label>കൂടുതൽ ഫോട്ടോകൾ അപ്‌ലോഡ് ചെയ്യുക (ഒന്നിലധികം തിരഞ്ഞെടുക്കാം)<input type="file" name="gallery_files" accept="image/*" multiple onchange="previewFestivalFiles(this)"></label>
  <small id="festival-file-count" class="admin-hint">ഒരു തവണയിൽ ഒന്നിലധികം ചിത്രങ്ങൾ തിരഞ്ഞെടുക്കാം; ആകെ 12 ചിത്രങ്ങൾ വരെ.</small>
  <label>തീം ആക്ടിവേറ്റ് ചെയ്യുക <input type="checkbox" name="theme_enabled" ${r.theme_palette?.enabled===false?'':'checked'}></label>
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="theme_annual" ${r.theme_palette?.annual?'checked':''}> എല്ലാ വർഷവും ക്രിസ്മസ് സീസണിൽ സ്വയം ഓൺ ചെയ്യുക (ഡിസംബർ 1 – ഡിസംബർ 26)</label>
  <label>തീം അവസാനിക്കേണ്ട തീയതിയും സമയവും (ഇന്ത്യൻ സമയം)<input type="datetime-local" name="theme_until" value="${esc(indiaDateTimeValue(r.theme_until))}"></label>
  <small class="admin-hint">നൽകിയ സമയത്ത് തീം സ്വയം ഓഫ് ആയി പഴയ പച്ച ഡിസൈനിലേക്ക് മടങ്ങും.</small>
  <div class="christmas-preset-admin" style="padding:12px;border:1px solid #d6b45e;border-radius:14px;background:linear-gradient(120deg,#0b3027,#102b43);color:#fff">
   <b style="display:block;margin-bottom:6px">🎄 Christmas Premium Theme</b>
   <p style="margin:0 0 9px;font-size:.86rem;line-height:1.5;color:#fff">സൈറ്റിന്റെ മുഴുവൻ ഭാഗങ്ങളിലും ക്രിസ്മസ് നിറങ്ങൾ, ഗോൾഡ് ഹൈലൈറ്റുകൾ, ലൈറ്റുകൾ, മൃദുവായ സ്നോ ഇഫക്റ്റ് എന്നിവ പ്രയോഗിക്കാൻ.</p>
   <button type="button" class="btn" style="background:#e6bd55;color:#173326;border-color:#f8df8a" onclick="applyChristmasPreset()">🎄 ക്രിസ്മസ് ഡിസൈൻ പ്രയോഗിക്കുക</button>
  </div>
  <h4 style="margin:4px 0">കളറുകൾ ക്രമീകരിക്കുക</h4>
  <div class="festival-color-controls">
   <label>പ്രധാന നിറം <input type="color" name="theme_primary" value="${esc(r.theme_palette?.primary||'#174b35')}"></label>
   <label>രണ്ടാം നിറം <input type="color" name="theme_secondary" value="${esc(r.theme_palette?.secondary||'#286b4b')}"></label>
   <label>ഹൈലൈറ്റ് നിറം <input type="color" name="theme_accent" value="${esc(r.theme_palette?.accent||'#d6b45e')}"></label>
   <label>പശ്ചാത്തല നിറം <input type="color" name="theme_background" value="${esc(r.theme_palette?.background||'#f8faf7')}"></label>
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
  <div class="festival-greeting-admin" style="padding:12px;border:1px solid #cfe0d0;border-radius:14px;background:#f6fbf6;display:grid;gap:8px">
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
 const values={theme_primary:'#0b3d2e',theme_secondary:'#102f4a',theme_accent:'#f6c85f',theme_background:'#071b20'};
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
    const categoryId=+f.get('category_id'),isFestival=topCategoryId(categoryId)===3;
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
       primary:f.get('theme_primary')||palette.primary||'#174b35',
       secondary:f.get('theme_secondary')||palette.secondary||'#286b4b',
       accent:f.get('theme_accent')||palette.accent||'#d6b45e',
       background:f.get('theme_background')||palette.background||'#f8faf7',
       header:!!f.get('theme_header'),banner:!!f.get('theme_banner'),
       slider:!!f.get('theme_slider'),category:!!f.get('theme_category'),
       cards:!!f.get('theme_cards'),random:!!f.get('theme_random'),annual:!!f.get('theme_annual'),
       cover:f.get('theme_cover')===''?null:Number(f.get('theme_cover'))};
    }
    const themeUntil=isFestival&&palette.enabled&&!palette.annual?indiaDateTimeToISO(f.get('theme_until')):null;
    if(isFestival&&palette.enabled&&!palette.annual&&!themeUntil)throw new Error('തീം ഓൺ ആണെങ്കിൽ അവസാന തീയതിയും സമയവും നൽകണം.');
    const row={category_id:categoryId,title:f.get('title').trim(),subtitle:g('subtitle'),place:g('place'),phone:g('phone'),whatsapp:g('whatsapp'),map_url:g('map_url'),month:+f.get('month')||null,body:g('body'),fields:g('fields'),image_url:g('image_url'),gallery_images:galleryImages,theme_until:themeUntil,theme_palette:palette,status:f.get('status'),unconfirmed:!!f.get('unconfirmed'),hidden:!!f.get('hidden')};
    const r=id?await sb.from('items').update(row).eq('id',id):await sb.from('items').insert(row);if(r.error)throw r.error;
    const removed=oldGallery.filter(u=>!galleryImages.includes(u));
    const removedGif=[oldGif&&oldGif!==palette.sideGif?oldGif:'',oldGreetingGif&&oldGreetingGif!==palette.greetingGif?oldGreetingGif:''].filter(Boolean);
    if(removed.length||removedGif.length)await removeEventStorageImages([...removed,...removedGif]);
    A.edit=null;toast('സേവ് ചെയ്തു');if(isFestival||(oldItem&&topCategoryId(oldItem.category_id)===3))await loadPublic();await refreshAll();
  }catch(err){if(uploadedImages.length)await removeEventStorageImages(uploadedImages);b.disabled=false;b.textContent='സേവ് ചെയ്യുക';alert('പിശക്: '+(err.message||err))}
};
window.setStatus=async(id,s)=>{const {error}=await sb.from('items').update({status:s,hidden:false}).eq('id',id);if(error)return alert(error.message);toast('പ്രസിദ്ധീകരിച്ചു');refreshAll()};
window.togItem=async id=>{const i=A.items.find(x=>x.id==id);const {error}=await sb.from('items').update({hidden:!i.hidden}).eq('id',id);if(error)return alert(error.message);refreshAll()};
window.delItem=async id=>{if(!confirm('ഈ വിവരം പൂർണ്ണമായി നീക്കം ചെയ്യണോ?'))return;const item=A.items.find(x=>x.id==id);const {error}=await sb.from('items').delete().eq('id',id);if(error)return alert(error.message);if(item)await removeEventStorageImages([...(Array.isArray(item.gallery_images)?item.gallery_images:[]),item.theme_palette?.sideGif||'']);if(item&&topCategoryId(item.category_id)===3)await loadPublic();else{ACTIVE_EVENT=null;applyFestivalTheme()}refreshAll()};
window.newCat=pid=>{A.edit={type:'cat',row:{parent_id:pid,kind:'list',sort:100,icon:'📍'}};aRender()};
window.editCat=id=>{A.edit={type:'cat',row:A.cats.find(c=>c.id==id)};aRender()};
function catForm(r){return `<h3>${r.id?'വിഭാഗം എഡിറ്റ് ചെയ്യുക':'പുതിയ വിഭാഗം'}</h3><form class="f" onsubmit="saveCat(event,${r.id||0})">
 ${F('പേര്','name',r.name,'text','required')}${F('ചിഹ്നം (ഒരു emoji)','icon',r.icon)}
 <label>മാതൃ വിഭാഗം<select name="parent_id"><option value="">— പ്രധാന വിഭാഗം —</option>${sortedCats().filter(c=>c.id!=r.id).map(c=>`<option value="${c.id}" ${c.id==r.parent_id?'selected':''}>${esc(label(c.id))}</option>`).join('')}</select></label>
 ${S('തരം','kind',[['list','സാധാരണ പട്ടിക'],['calendar','ആഘോഷ കലണ്ടർ (മാസം അനുസരിച്ച്)'],['contact','ബന്ധപ്പെടൽ പേജ്']],r.kind)}${F('ക്രമം (ചെറിയ സംഖ്യ ആദ്യം)','sort',r.sort,'number')}
 ${r.image_url?`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><img src="${esc(img(r.image_url))}" style="max-width:140px;border-radius:10px"><label class="chk"><input type="checkbox" name="remove_image"> ചിത്രം നീക്കം ചെയ്യുക</label></div>`:''}<input type="hidden" name="image_url" value="${esc(r.image_url||'')}"><label>ചിത്രം ${r.image_url?'മാറ്റാൻ പുതിയ ചിത്രം തിരഞ്ഞെടുക്കുക':'ചേർക്കുക'}<input type="file" name="file" accept="image/*"></label>
 ${C('താൽക്കാലികമായി മറയ്ക്കുക','hidden',r.hidden)}<button class="btn" id="svb">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="A.edit=null;aRender()">റദ്ദാക്കുക</button></form>`}
window.saveCat=async(e,id)=>{
  e.preventDefault();const f=new FormData(e.target),b=document.getElementById('svb');b.disabled=true;
  try{
    const file=f.get('file');let image_url=f.get('image_url')||null;if(f.get('remove_image'))image_url=null;if(file&&file.size)image_url=await upload(file,'cats');
    const row={name:f.get('name').trim(),icon:f.get('icon')||'📍',parent_id:+f.get('parent_id')||null,kind:f.get('kind'),sort:+f.get('sort')||100,image_url,hidden:!!f.get('hidden')};
    const r=id?await sb.from('categories').update(row).eq('id',id):await sb.from('categories').insert(row);if(r.error)throw r.error;
    A.edit=null;toast('സേവ് ചെയ്തു');await refreshAll();
  }catch(err){b.disabled=false;alert('പിശക്: '+(err.message||err))}
};
window.togCat=async id=>{const c=A.cats.find(x=>x.id==id);const {error}=await sb.from('categories').update({hidden:!c.hidden}).eq('id',id);if(error)return alert(error.message);refreshAll()};
window.delCat=async id=>{if(!confirm('ഈ വിഭാഗവും അതിലെ എല്ലാ ഉപവിഭാഗങ്ങളും വിവരങ്ങളും നീക്കം ചെയ്യും. ഉറപ്പാണോ?'))return;const {error}=await sb.from('categories').delete().eq('id',id);if(error)return alert(error.message);refreshAll()};
window.delMsg=async id=>{await sb.from('messages').delete().eq('id',id);refreshAll()};
window.saveSet=async e=>{e.preventDefault();const f=new FormData(e.target);const rows=['instagram','facebook','whatsapp','phone'].map(k=>({key:k,value:(f.get(k)||'').trim()}));const {error}=await sb.from('settings').upsert(rows);if(error)return alert(error.message);toast('സേവ് ചെയ്തു');refreshAll()};
window.backup=()=>{const blob=new Blob([JSON.stringify({date:new Date().toISOString(),categories:A.cats,items:A.items,messages:A.msgs,settings:A.set},null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='punnu_karan-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click()};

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
document.head.appendChild(festivalStyle);

window.addEventListener('error',e=>{
  console.error('Punnukaran runtime error:',e?.message||e);
});
window.addEventListener('unhandledrejection',e=>{
  console.warn('Punnukaran background promise rejected:',e?.reason||e);
});
route();