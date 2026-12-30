/* PUNNUKARAN universal celebration admin extension.
   Loaded after app.js; uses the existing authenticated Supabase client and Admin session. */
(() => {
  const CE = { types: [], polls: [], notices: [], programs: [], sights: [], pushLogs: [], eventId: '', edit: null, ready: false, busy: false };
  const escHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dtLocal = v => { if(!v) return ''; const d=new Date(v); if(Number.isNaN(d.getTime())) return ''; return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); };
  const val = (row,key) => escHtml(row?.[key] ?? '');
  const statusLabel = s => ({draft:'ഡ്രാഫ്റ്റ്',published:'പ്രസിദ്ധീകരിച്ചത്',hidden:'മറച്ചിരിക്കുന്നു',paused:'താൽക്കാലികമായി നിർത്തി',closed:'അടച്ചു'}[s] || s);
  const currentEvent = () => (window.A?.events || []).find(x => x.id === CE.eventId) || null;
  async function queryRows(table, eventId=CE.eventId) {
    const {data,error}=await sb.from(table).select('*').eq('event_id',eventId).order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
  }
  async function load() {
    if(!window.A?.events?.length) {
      const {data,error}=await sb.from('events').select('*').order('starts_at',{ascending:false});
      if(error) throw error;
      A.events=data||[];
    }
    if(!CE.eventId || !A.events.some(x=>x.id===CE.eventId)) CE.eventId=A.events[0]?.id || '';
    const [types,polls,pushLogs]=await Promise.all([
      sb.from('event_types').select('*').order('sort_order').order('name'),
      CE.eventId ? sb.from('event_polls').select('*').eq('event_id',CE.eventId).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
      CE.eventId ? sb.from('event_push_log').select('*').eq('event_id',CE.eventId).order('created_at',{ascending:false}).limit(20) : Promise.resolve({data:[],error:null})
    ]);
    if(types.error) throw types.error; if(polls.error) throw polls.error; if(pushLogs.error) throw pushLogs.error;
    CE.types=types.data||[]; CE.polls=polls.data||[]; CE.pushLogs=pushLogs.data||[];
    if(CE.eventId) {
      [CE.notices,CE.programs,CE.sights]=await Promise.all([
        queryRows('event_notices'),queryRows('event_programs'),queryRows('event_sights')
      ]);
    } else { CE.notices=[]; CE.programs=[]; CE.sights=[]; }
    CE.ready=true;
  }
  function typeOptions(selected) {
    return CE.types.filter(t=>t.is_active).map(t=>'<option value="'+t.id+'" '+(t.id===selected?'selected':'')+'>'+escHtml(t.icon)+' '+escHtml(t.name)+'</option>').join('');
  }
  function eventOptions() {
    return (A.events||[]).map(e=>'<option value="'+e.id+'" '+(e.id===CE.eventId?'selected':'')+'>'+escHtml(e.title)+'</option>').join('');
  }
  function editor(kind,row={}) {
    const id=val(row,'id');
    if(kind==='notice') return '<form class="f pk-ce-form" onsubmit="pkCESave(event,\'event_notices\')"><input type="hidden" name="id" value="'+id+'"><label>അറിയിപ്പിന്റെ തലക്കെട്ട്<input name="title" required minlength="2" maxlength="180" value="'+val(row,'title')+'"></label><label>അറിയിപ്പ്<textarea name="body" required rows="4">'+val(row,'body')+'</textarea></label><label>പ്രാധാന്യം<select name="priority"><option value="normal" '+(row.priority==='normal'?'selected':'')+'>സാധാരണ</option><option value="important" '+(row.priority==='important'?'selected':'')+'>പ്രധാനപ്പെട്ടത്</option><option value="urgent" '+(row.priority==='urgent'?'selected':'')+'>അടിയന്തര അറിയിപ്പ്</option></select></label><label>നില<select name="status"><option value="draft" '+(row.status==='draft'?'selected':'')+'>ഡ്രാഫ്റ്റ്</option><option value="published" '+(row.status==='published'?'selected':'')+'>പ്രസിദ്ധീകരിക്കുക</option><option value="hidden" '+(row.status==='hidden'?'selected':'')+'>മറയ്ക്കുക</option></select></label><div class="acts"><button class="btn">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="pkCECancelEdit()">റദ്ദാക്കുക</button></div></form>';
    if(kind==='program') return '<form class="f pk-ce-form" onsubmit="pkCESave(event,\'event_programs\')"><input type="hidden" name="id" value="'+id+'"><label>പരിപാടിയുടെ പേര്<input name="title" required minlength="2" maxlength="180" value="'+val(row,'title')+'"></label><label>വിശദാംശങ്ങൾ<textarea name="details" rows="3">'+val(row,'details')+'</textarea></label><label>ആരംഭ സമയം (ഐച്ഛികം)<input name="starts_at" type="datetime-local" value="'+dtLocal(row.starts_at)+'"></label><label>അവസാന സമയം (ഐച്ഛികം)<input name="ends_at" type="datetime-local" value="'+dtLocal(row.ends_at)+'"></label><label>സ്ഥലം<input name="venue" value="'+val(row,'venue')+'"></label><label>ക്രമം<input name="sort_order" type="number" value="'+(row.sort_order??0)+'"></label><label>നില<select name="status"><option value="draft" '+(row.status==='draft'?'selected':'')+'>ഡ്രാഫ്റ്റ്</option><option value="published" '+(row.status==='published'?'selected':'')+'>പ്രസിദ്ധീകരിക്കുക</option><option value="hidden" '+(row.status==='hidden'?'selected':'')+'>മറയ്ക്കുക</option></select></label><div class="acts"><button class="btn">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="pkCECancelEdit()">റദ്ദാക്കുക</button></div></form>';
    if(kind==='sight') return '<form class="f pk-ce-form" onsubmit="pkCESave(event,\'event_sights\')"><input type="hidden" name="id" value="'+id+'"><label>കാഴ്ച / സംഘത്തിന്റെ പേര്<input name="name" required minlength="2" maxlength="180" value="'+val(row,'name')+'"></label><label>പങ്കെടുക്കുന്ന സ്ഥലം / ഉത്ഭവം<input name="origin" value="'+val(row,'origin')+'"></label><label>വിവരണം<textarea name="description" rows="3">'+val(row,'description')+'</textarea></label><label>പ്രത്യേകതകൾ (കോമ ഉപയോഗിച്ച് വേർതിരിക്കുക)<input name="features" value="'+escHtml((row.features||[]).join(', '))+'"></label><label>ക്രമം<input name="sort_order" type="number" value="'+(row.sort_order??0)+'"></label><label>നില<select name="status"><option value="draft" '+(row.status==='draft'?'selected':'')+'>ഡ്രാഫ്റ്റ്</option><option value="published" '+(row.status==='published'?'selected':'')+'>പ്രസിദ്ധീകരിക്കുക</option><option value="hidden" '+(row.status==='hidden'?'selected':'')+'>മറയ്ക്കുക</option></select></label><div class="acts"><button class="btn">സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="pkCECancelEdit()">റദ്ദാക്കുക</button></div></form>';
    return '';
  }
  function listRows(kind,rows) {
    const title = kind==='notice'?'title':kind==='program'?'title':'name';
    return rows.map(r=>'<article class="pk-ce-item"><div><b>'+escHtml(r[title])+'</b><small>'+statusLabel(r.status||'draft')+'</small></div><div class="acts"><button class="btn alt sm" onclick="pkCEEdit(\''+kind+'\',\''+r.id+'\')">തിരുത്തുക</button><button class="btn del sm" onclick="pkCEDelete(\''+kind+'\',\''+r.id+'\')">നീക്കുക</button></div></article>').join('') || '<p class="admin-hint">വിവരങ്ങൾ ചേർത്തിട്ടില്ല.</p>';
  }
  function pollEditor() {
    const p=CE.edit?.kind==='poll'?CE.edit.row:{};
    return '<form class="f pk-ce-form" onsubmit="pkCESavePoll(event)"><input type="hidden" name="id" value="'+val(p,'id')+'"><label>Poll ചോദ്യം<input name="question" required minlength="5" maxlength="240" value="'+val(p,'question')+'"></label><label>ഓപ്ഷനുകൾ (ഓരോ വരിയിലും ഒന്ന്)<textarea name="options" rows="4" required>'+escHtml((p.options||[]).join('\n'))+'</textarea></label><label>ആരംഭം<input type="datetime-local" name="starts_at" required value="'+dtLocal(p.starts_at||new Date(Date.now()+60000).toISOString())+'"></label><label>അവസാനം<input type="datetime-local" name="ends_at" required value="'+dtLocal(p.ends_at||new Date(Date.now()+86400000).toISOString())+'"></label><label>നില<select name="status"><option value="draft" '+(p.status==='draft'?'selected':'')+'>ഡ്രാഫ്റ്റ്</option><option value="published" '+(p.status==='published'?'selected':'')+'>പ്രസിദ്ധീകരിക്കുക</option><option value="paused" '+(p.status==='paused'?'selected':'')+'>താൽക്കാലികമായി നിർത്തുക</option><option value="closed" '+(p.status==='closed'?'selected':'')+'>അടയ്ക്കുക</option></select></label><label><input type="checkbox" name="results_visible" '+(p.results_visible===false?'':'checked')+'> Poll അവസാനിച്ച ശേഷം ഫലം പൊതുജനങ്ങൾക്ക് കാണിക്കുക</label><div class="acts"><button class="btn">Poll സേവ് ചെയ്യുക</button><button type="button" class="btn alt" onclick="pkCECancelEdit()">റദ്ദാക്കുക</button></div><small class="admin-hint">OTP / Login ഇല്ല. ഓരോ Poll-ലും ഒരു ഉപകരണത്തിൽ നിന്ന് ഒരു വോട്ട് എന്ന device-key നിയന്ത്രണം; ഇത് 100% വഞ്ചനാതടയൽ അല്ല.</small></form>';
  }
  function pollCards() {
    return CE.polls.map(p=>'<article class="pk-ce-item"><div><b>'+escHtml(p.question)+'</b><small>'+statusLabel(p.status)+' · '+new Date(p.starts_at).toLocaleString('ml-IN')+' – '+new Date(p.ends_at).toLocaleString('ml-IN')+'</small></div><div class="acts"><button class="btn sm" onclick="pkCEResults(\''+p.id+'\')">ഫലം</button><button class="btn alt sm" onclick="pkCEEdit(\'poll\',\''+p.id+'\')">തിരുത്തുക</button><button class="btn del sm" onclick="pkCEDelete(\'poll\',\''+p.id+'\')">നീക്കുക</button></div>'+(CE.result?.pollId===p.id?'<div class="pk-ce-results">'+CE.result.rows.map((r,i)=>'<div>'+escHtml(p.options[r.option_index]||('ഓപ്ഷൻ '+(r.option_index+1)))+' <b>'+r.votes_count+'</b></div>').join('')+'</div>':'')+'</article>').join('')||'<p class="admin-hint">ഈ ആഘോഷത്തിന് Poll ഇല്ല.</p>';
  }
  function render() {
    const host=document.getElementById('pk-celebration-tools'); if(!host) return;
    const ev=currentEvent();
    host.innerHTML='<style>.pk-ce-panel{margin:14px 0;padding:14px;border:1px solid #d8b65b;border-radius:16px;background:#fffdf7}.pk-ce-panel h3{margin:0 0 10px;color:#5b1024}.pk-ce-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.pk-ce-grid>*{min-width:0}.pk-ce-item{display:grid;gap:8px;padding:11px 0;border-bottom:1px solid #eadfce}.pk-ce-item small{display:block;color:#64748b;margin-top:3px}.pk-ce-form{margin-top:12px}.pk-ce-results{padding:8px;background:#f5f0e6;border-radius:10px}.pk-ce-results div{display:flex;justify-content:space-between;padding:5px}.pk-ce-toolbar{display:flex;gap:8px;align-items:end;flex-wrap:wrap}.pk-ce-toolbar label{flex:1;min-width:180px}@media(max-width:430px){.pk-ce-grid{grid-template-columns:1fr}}</style>'+
    '<section class="pk-ce-panel"><h3>ആഘോഷ തരം / Event Type</h3><p class="admin-hint">മുൻകൂട്ടി നൽകിയ ആഘോഷ തരം തിരഞ്ഞെടുക്കാം. ആവശ്യമെങ്കിൽ പുതിയ തരം ചേർക്കാം.</p><div class="pk-ce-toolbar"><label>നിലവിലെ ആഘോഷം<select id="pk-ce-event" onchange="pkCESelectEvent(this.value)">'+eventOptions()+'</select></label><label>ആഘോഷ തരം<select id="pk-ce-type"><option value="">തരം തിരഞ്ഞെടുക്കുക</option>'+typeOptions(ev?.event_type_id)+'</select></label><button class="btn" onclick="pkCESetEventType()">തരം സേവ് ചെയ്യുക</button></div><form class="f" onsubmit="pkCEAddType(event)"><div class="pk-ce-grid"><label>പുതിയ തരം (മലയാളം)<input name="name" required maxlength="80"></label><label>English Name<input name="name_en" maxlength="80"></label><label>URL Slug<input name="slug" required pattern="[a-z0-9-]{2,80}" placeholder="community-festival"></label><label>Icon / Emoji<input name="icon" maxlength="8" value="🎉"></label></div><button class="btn alt">പുതിയ ആഘോഷ തരം ചേർക്കുക</button></form></section>'+
    (!ev?'<p class="empty">ആദ്യം ഒരു ആഘോഷം സൃഷ്ടിക്കുക.</p>':
    '<section class="pk-ce-panel"><h3>അറിയിപ്പുകൾ</h3>'+listRows('notice',CE.notices)+(CE.edit?.kind==='notice'?editor('notice',CE.edit.row):'<button class="btn alt" onclick="pkCEEdit(\'notice\',null)">➕ അറിയിപ്പ് ചേർക്കുക</button>')+'</section>'+
    '<section class="pk-ce-panel"><h3>പരിപാടികൾ</h3>'+listRows('program',CE.programs)+(CE.edit?.kind==='program'?editor('program',CE.edit.row):'<button class="btn alt" onclick="pkCEEdit(\'program\',null)">➕ പരിപാടി ചേർക്കുക</button>')+'</section>'+
    '<section class="pk-ce-panel"><h3>കാഴ്ചകൾ / പങ്കെടുക്കുന്ന സംഘങ്ങൾ</h3>'+listRows('sight',CE.sights)+(CE.edit?.kind==='sight'?editor('sight',CE.edit.row):'<button class="btn alt" onclick="pkCEEdit(\'sight\',null)">➕ കാഴ്ച ചേർക്കുക</button>')+'</section>'+
    '<section class="pk-ce-panel"><h3>ആഘോഷ Poll</h3>'+pollCards()+(CE.edit?.kind==='poll'?pollEditor():'<button class="btn alt" onclick="pkCEEdit(\'poll\',null)">➕ പുതിയ Poll</button>')+'</section>'+
    '<section class="pk-ce-panel"><h3>Push Notification — Admin സ്ഥിരീകരിച്ചാൽ മാത്രം</h3><p class="admin-hint">അറിയിപ്പ് / പരിപാടി / കാഴ്ച മാറ്റിയാൽ സ്വയം Push അയയ്ക്കില്ല. താഴെ പ്രത്യേകം തയ്യാറാക്കി Preview ചെയ്ത് സ്ഥിരീകരിച്ചാൽ മാത്രം അയയ്ക്കും.</p><form class="f" onsubmit="pkCESendPush(event)"><label>തലക്കെട്ട്<input name="title" required maxlength="100"></label><label>സന്ദേശം<textarea name="body" required maxlength="3500" rows="3"></textarea></label><button class="btn" type="submit">Preview &amp; സ്ഥിരീകരിച്ച് Push അയയ്ക്കുക</button></form><h4>അയച്ച Push ചരിത്രം</h4>'+ (CE.pushLogs.map(x=>'<article class="pk-ce-item"><b>'+escHtml(x.title)+'</b><small>'+new Date(x.created_at).toLocaleString('ml-IN')+' · അയച്ചത് '+Number(x.sent_count||0)+' · പരാജയം '+Number(x.failed_count||0)+' / ഉപകരണങ്ങൾ '+Number(x.total_devices||0)+'</small></article>').join('')||'<p class="admin-hint">ഇതുവരെ Push അയച്ചിട്ടില്ല.</p>')+'</section>') ;
  }
  async function refresh() { await load(); render(); }
  window.pkCESelectEvent=async id=>{CE.eventId=id;CE.edit=null;CE.result=null;try{await refresh()}catch(e){alert('ആഘോഷ വിവരങ്ങൾ ലഭ്യമാക്കാനായില്ല: '+e.message)}};
  window.pkCESetEventType=async()=>{const id=CE.eventId,typeId=document.getElementById('pk-ce-type')?.value||null;if(!id)return;const {error}=await sb.from('events').update({event_type_id:typeId,updated_at:new Date().toISOString()}).eq('id',id);if(error)return alert(error.message);const ev=A.events.find(x=>x.id===id);if(ev)ev.event_type_id=typeId;toast('ആഘോഷ തരം സേവ് ചെയ്തു');render()};
  window.pkCEAddType=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const row={name:String(f.get('name')).trim(),name_en:String(f.get('name_en')||'').trim(),slug:String(f.get('slug')).trim(),icon:String(f.get('icon')||'🎉').trim(),is_custom:true,is_active:true,sort_order:500};const {error}=await sb.from('event_types').insert(row);if(error)return alert('തരം ചേർക്കാനായില്ല: '+error.message);toast('പുതിയ തരം ചേർത്തു');await refresh()};
  window.pkCEEdit=(kind,id)=>{const map={notice:CE.notices,program:CE.programs,sight:CE.sights,poll:CE.polls};CE.edit={kind,row:id?(map[kind]||[]).find(x=>x.id===id)||{}:{}};render()};
  window.pkCECancelEdit=()=>{CE.edit=null;render()};
  window.pkCESave=async(e,table)=>{e.preventDefault();const f=new FormData(e.currentTarget),kind=table==='event_notices'?'notice':table==='event_programs'?'program':'sight',row={event_id:CE.eventId,updated_at:new Date().toISOString(),status:String(f.get('status')||'draft')};const id=String(f.get('id')||'');if(kind==='notice')Object.assign(row,{title:String(f.get('title')).trim(),body:String(f.get('body')).trim(),priority:String(f.get('priority')||'normal')});if(kind==='program')Object.assign(row,{title:String(f.get('title')).trim(),details:String(f.get('details')||''),starts_at:f.get('starts_at')?new Date(f.get('starts_at')).toISOString():null,ends_at:f.get('ends_at')?new Date(f.get('ends_at')).toISOString():null,venue:String(f.get('venue')||''),sort_order:Number(f.get('sort_order')||0)});if(kind==='sight'){Object.assign(row,{name:String(f.get('name')).trim(),origin:String(f.get('origin')||''),description:String(f.get('description')||''),features:String(f.get('features')||'').split(',').map(x=>x.trim()).filter(Boolean),sort_order:Number(f.get('sort_order')||0)});if(!id)row.media_urls=[];}const q=id?sb.from(table).update(row).eq('id',id):sb.from(table).insert(row);const {error}=await q;if(error)return alert('സേവ് ചെയ്യാനായില്ല: '+error.message);CE.edit=null;toast('വിവരം സേവ് ചെയ്തു');await refresh()};
  window.pkCESavePoll=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),options=String(f.get('options')||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),start=new Date(f.get('starts_at')),end=new Date(f.get('ends_at'));if(options.length<2||options.length>6)return alert('2 മുതൽ 6 വരെ ഓപ്ഷനുകൾ നൽകുക.');if(end<=start)return alert('അവസാന സമയം ആരംഭത്തിന് ശേഷമായിരിക്കണം.');const id=String(f.get('id')||''),row={event_id:CE.eventId,question:String(f.get('question')).trim(),options,starts_at:start.toISOString(),ends_at:end.toISOString(),status:String(f.get('status')||'draft'),results_visible:f.get('results_visible')==='on',updated_at:new Date().toISOString()};const q=id?sb.from('event_polls').update(row).eq('id',id):sb.from('event_polls').insert(row);const {error}=await q;if(error)return alert('Poll സേവ് ചെയ്യാനായില്ല: '+error.message);CE.edit=null;toast('Poll സേവ് ചെയ്തു');await refresh()};
  window.pkCEDelete=async(kind,id)=>{if(!confirm('ഈ വിവരം സ്ഥിരമായി നീക്കം ചെയ്യണോ?'))return;const table={notice:'event_notices',program:'event_programs',sight:'event_sights',poll:'event_polls'}[kind];if(!table)return;const {error}=await sb.from(table).delete().eq('id',id);if(error)return alert('നീക്കം ചെയ്യാനായില്ല: '+error.message);toast('നീക്കം ചെയ്തു');await refresh()};
  window.pkCEResults=async id=>{const {data,error}=await sb.rpc('get_event_poll_results',{p_poll_id:id});if(error)return alert('ഫലം ലഭ്യമാക്കാനായില്ല: '+error.message);CE.result={pollId:id,rows:data||[]};render()};
  window.pkCESendPush=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),title=String(f.get('title')).trim(),body=String(f.get('body')).trim();if(!confirm('ഈ ആഘോഷത്തിനായി ഇപ്പോൾ Push Notification അയയ്ക്കണോ?\n\n'+title+'\n'+body))return;const button=e.currentTarget.querySelector('button');button.disabled=true;try{const {data,error}=await sb.functions.invoke('event-manual-push',{body:{event_id:CE.eventId,title,body}});if(error)throw error;alert('Push അഭ്യർത്ഥന പൂർത്തിയായി. അയച്ചത്: '+(data?.sent??0)+' · പരാജയം: '+(data?.failed??0));}catch(err){alert('Push അയയ്ക്കാനായില്ല: '+(err.message||err));}finally{button.disabled=false;}};
  function mount() {
    const dash=document.querySelector('#app .admin-dashboard');
    if(!dash || A.tab!=='festival' || A.eventEdit || dash.querySelector('#pk-celebration-tools')) return;
    const tabs=dash.querySelector('.admin-tabs');
    if(!tabs) return;
    const host=document.createElement('div');host.id='pk-celebration-tools';tabs.insertAdjacentElement('afterend',host);
    refresh().catch(e=>{host.innerHTML='<section class="pk-ce-panel"><b>Celebration Admin ലോഡ് ചെയ്യാനായില്ല</b><p>'+escHtml(e.message)+'</p><button class="btn" onclick="location.reload()">വീണ്ടും ശ്രമിക്കുക</button></section>'});
  }

  async function mountPublicPolls() {
    const page=document.querySelector('#app .pk-event-page');
    if(!page || page.querySelector('#pk-ce-public-polls') || location.pathname.startsWith('/admin')) return;
    const slug=decodeURIComponent(location.pathname.split('/').filter(Boolean)[1]||'');
    if(!slug) return;
    const host=document.createElement('section');host.id='pk-ce-public-polls';host.className='pk-event-section';
    const back=page.querySelector('.pk-event-back');if(back)page.insertBefore(host,back);else page.appendChild(host);
    host.innerHTML='<h2>ആഘോഷ Poll</h2><p>Poll വിവരങ്ങൾ ലഭ്യമാക്കുന്നു…</p>';
    try {
      const {data:event,error:eventError}=await sb.from('events').select('id').eq('slug',slug).eq('status','published').maybeSingle();
      if(eventError)throw eventError;if(!event){host.remove();return;}
      const now=new Date().toISOString();
      const [active,ended]=await Promise.all([
        sb.from('event_polls').select('*').eq('event_id',event.id).eq('status','published').lte('starts_at',now).gt('ends_at',now).order('created_at',{ascending:false}),
        sb.from('event_polls').select('*').eq('event_id',event.id).in('status',['published','closed']).eq('results_visible',true).lte('starts_at',now).lte('ends_at',now).order('created_at',{ascending:false})
      ]);
      if(active.error)throw active.error;if(ended.error)throw ended.error;
      const polls=[...(active.data||[]),...(ended.data||[])];
      if(!polls.length){host.remove();return;}
      const resultRows={};
      for(const poll of polls) if(poll.ends_at<=now && poll.results_visible) {
        const {data,error}=await sb.rpc('get_event_poll_results',{p_poll_id:poll.id});
        if(!error)resultRows[poll.id]=data||[];
      }
      host.innerHTML='<h2>ആഘോഷ Poll</h2>'+polls.map(p=>{
        const closed=p.ends_at<=now||p.status==='closed',rows=resultRows[p.id]||[],total=rows.reduce((n,x)=>n+Number(x.votes_count||0),0);
        return '<article class="pk-event-card pk-ce-public-poll" data-poll="'+escHtml(p.id)+'"><b>'+escHtml(p.question)+'</b>'+
          (closed?'<small>വോട്ടിംഗ് അവസാനിച്ചു</small>':(p.options||[]).map((o,i)=>'<label class="pk-ce-option"><input type="radio" name="pk-ce-'+escHtml(p.id)+'" value="'+i+'"> '+escHtml(o)+'</label>').join(''))+
          (closed&&p.results_visible?(p.options||[]).map((o,i)=>{const n=Number(rows.find(x=>Number(x.option_index)===i)?.votes_count||0),pct=total?Math.round(n/total*100):0;return '<div class="pk-ce-public-result"><div><span>'+escHtml(o)+'</span><b>'+pct+'% · '+n+'</b></div><i><em style="width:'+pct+'%"></em></i></div>'}).join(''):'')+
          (!closed?'<button type="button" class="btn pk-ce-vote" data-poll-vote="'+escHtml(p.id)+'">വോട്ട് രേഖപ്പെടുത്തുക</button><small>പങ്കെടുക്കുന്നത് ഐച്ഛികമാണ്. OTP / Login ആവശ്യമില്ല. ഡിവൈസ് തിരിച്ചറിയൽ പൂർണ്ണമായും വഞ്ചനാതടയുന്നതല്ല; ആപ്പ് ഡാറ്റ നീക്കുകയോ ഉപകരണം മാറ്റുകയോ ചെയ്താൽ നിയന്ത്രണം മറികടക്കാം.</small>':'')+
          '<p class="pk-ce-vote-message" aria-live="polite"></p></article>';
      }).join('')+
      '<style>#pk-ce-public-polls .pk-ce-option{display:flex;align-items:center;gap:9px;margin:9px 0;padding:9px;border-radius:10px;background:#fff8ed;color:#30222a}#pk-ce-public-polls .pk-ce-option input{width:18px;height:18px;accent-color:#5b1024}#pk-ce-public-polls .pk-ce-vote{margin-top:10px;background:#5b1024;color:#fff;border-color:#d8b65b}#pk-ce-public-polls .pk-ce-public-result{margin:10px 0}#pk-ce-public-polls .pk-ce-public-result>div{display:flex;justify-content:space-between;gap:8px;font-size:13px}#pk-ce-public-polls .pk-ce-public-result>i{display:block;height:8px;background:#eee5d8;border-radius:8px;overflow:hidden;margin-top:4px}#pk-ce-public-polls .pk-ce-public-result em{display:block;height:100%;background:#d8b65b}#pk-ce-public-polls .pk-ce-vote-message{color:#5b1024;font-weight:700}</style>';
      host.querySelectorAll('[data-poll-vote]').forEach(button=>button.addEventListener('click',()=>submitPublicVote(button)));
    } catch(error) {
      host.innerHTML='<h2>ആഘോഷ Poll</h2><p>Poll വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല.</p>';
      console.warn('Celebration poll load failed:',error);
    }
  }
  async function submitPublicVote(button) {
    const card=button.closest('[data-poll]'),pollId=button.dataset.pollVote;
    const selected=card?.querySelector('input[type="radio"]:checked'),message=card?.querySelector('.pk-ce-vote-message');
    if(!selected){if(message)message.textContent='ഒരു ഓപ്ഷൻ തിരഞ്ഞെടുക്കുക.';return;}
    button.disabled=true;
    try {
      let deviceId=localStorage.getItem('pk_ce_device_id');
      if(!deviceId){deviceId=crypto.randomUUID();localStorage.setItem('pk_ce_device_id',deviceId);}
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(deviceId));
      const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
      const {data,error}=await sb.rpc('cast_event_poll_vote',{p_poll_id:pollId,p_option_index:Number(selected.value),p_voter_hash:hash});
      if(error)throw error;
      if(data?.success){if(message)message.textContent='നിങ്ങളുടെ വോട്ട് രേഖപ്പെടുത്തി.';card.querySelectorAll('input').forEach(x=>x.disabled=true);button.textContent='വോട്ട് രേഖപ്പെടുത്തി';}
      else {if(message)message.textContent=data?.reason==='already_voted'?'ഈ ഉപകരണത്തിൽ നിന്ന് ഇതിനകം വോട്ട് രേഖപ്പെടുത്തിയിട്ടുണ്ട്.':'വോട്ടിംഗ് അവസാനിച്ചു അല്ലെങ്കിൽ വോട്ട് രേഖപ്പെടുത്താനായില്ല.';button.disabled=false;}
    } catch(error) {if(message)message.textContent='ഇപ്പോൾ വോട്ട് രേഖപ്പെടുത്താനായില്ല. വീണ്ടും ശ്രമിക്കുക.';button.disabled=false;}
  }


  let stagedArtworkUrl=null,saveEventWrapped=false,cancelEventWrapped=false;
  function storagePathFromUrl(url) {
    try {
      const parsed=new URL(url),marker='/storage/v1/object/public/images/',at=parsed.pathname.indexOf(marker);
      return at>=0?decodeURIComponent(parsed.pathname.slice(at+marker.length)):null;
    } catch { return null; }
  }
  async function removeEventArtwork(url) {
    const path=storagePathFromUrl(url);
    if(!path)return;
    const {error}=await sb.storage.from('images').remove([path]);
    if(error)console.warn('Old event artwork could not be removed:',error);
  }
  window.pkCEUploadArtwork=async input=>{
    const file=input?.files?.[0];if(!file)return;
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){alert('JPG, PNG അല്ലെങ്കിൽ WebP ചിത്രം തിരഞ്ഞെടുക്കുക.');input.value='';return;}
    input.disabled=true;
    try {
      if(stagedArtworkUrl)await removeEventArtwork(stagedArtworkUrl);
      const url=await upload(file,'events');
      stagedArtworkUrl=url;
      const form=input.closest('form'),urlInput=form?.querySelector('input[name="background_url"]');
      if(urlInput)urlInput.value=url;
      const preview=form?.querySelector('#pk-ce-art-preview');
      if(preview){preview.src=url;preview.hidden=false;}
    } catch(error) { alert('Artwork അപ്‌ലോഡ് ചെയ്യാനായില്ല: '+(error.message||error)); }
    finally { input.disabled=false; }
  };
  function mountEventArtwork() {
    if(!A.eventEdit)return;
    const form=document.querySelector('#app .admin-dashboard form[onsubmit*="saveEvent"]');
    if(!form||form.querySelector('#pk-ce-art-upload'))return;
    const urlInput=form.querySelector('input[name="background_url"]');
    if(!urlInput)return;
    const label=document.createElement('label');label.id='pk-ce-art-upload';
    label.innerHTML='<span>2D Artwork / പശ്ചാത്തല ചിത്രം അപ്‌ലോഡ് ചെയ്യുക</span><input type="file" accept="image/jpeg,image/png,image/webp"><small class="admin-hint">JPG / PNG / WebP. ചിത്രം സ്വയം കംപ്രസ് ചെയ്യും. സേവ് വിജയിച്ചശേഷം മാത്രമേ പഴയ ചിത്രം Storage-ൽ നിന്ന് നീക്കൂ.</small><img id="pk-ce-art-preview" alt="Artwork preview" style="display:'+(urlInput.value?'block':'none')+';max-width:100%;max-height:210px;object-fit:contain;border-radius:12px;margin-top:8px" '+(urlInput.value?'src="'+escHtml(urlInput.value)+'"':'')+'>'';
    urlInput.parentElement.insertAdjacentElement('afterend',label);
    label.querySelector('input[type="file"]').addEventListener('change',e=>window.pkCEUploadArtwork(e.currentTarget));
  }
  if(!saveEventWrapped && typeof window.saveEvent==='function') {
    const original=window.saveEvent;
    window.saveEvent=async e=>{
      const form=e.currentTarget,data=new FormData(form),id=String(data.get('id')||'');
      const oldUrl=id?(A.events||[]).find(x=>x.id===id)?.background_url:null;
      const targetUrl=String(data.get('background_url')||'').trim()||null;
      const slug=String(data.get('slug')||'').trim();
      await original(e);
      const saved=id?(A.events||[]).find(x=>x.id===id):(A.events||[]).find(x=>x.slug===slug);
      if(saved && (saved.background_url||null)===targetUrl) {
        if(oldUrl && oldUrl!==targetUrl)await removeEventArtwork(oldUrl);
        if(stagedArtworkUrl && stagedArtworkUrl!==targetUrl)await removeEventArtwork(stagedArtworkUrl);
      } else if(stagedArtworkUrl) {
        await removeEventArtwork(stagedArtworkUrl);
      }
      stagedArtworkUrl=null;
    };
    saveEventWrapped=true;
  }
  if(!cancelEventWrapped && typeof window.cancelEventEdit==='function') {
    const original=window.cancelEventEdit;
    window.cancelEventEdit=()=>{
      original();
      if(stagedArtworkUrl)removeEventArtwork(stagedArtworkUrl).catch(()=>{});
      stagedArtworkUrl=null;
    };
    cancelEventWrapped=true;
  }

  const observer=new MutationObserver(()=>{mount();mountPublicPolls();mountEventArtwork();});
  observer.observe(document.getElementById('app'),{childList:true,subtree:true});
  setTimeout(()=>{mount();mountPublicPolls();mountEventArtwork();},0);
})();