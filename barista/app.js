'use strict';
/* Δεδομένα: Firebase Realtime Database του barista-support, μόνο κάτω από το /apo. Κανόνες: database.rules.json */
const FKEY='AIzaSyCsG_d8bfUGfXoEqyCW7rVSdoCk_QqSKPY', DB='https://barista-support-default-rtdb.europe-west1.firebasedatabase.app/apo';
const CATS=['Μηχανές','Μύλοι','Accessories','Ανταλλακτικά','Γρανιτομηχανές','Καθαριστικά','Κούπες / Φλιτζάνια','Πατητήρια','Φίλτρα νερού','Χωρίς ομάδα στο SoftOne','Λοιπά είδη'];
const SER=['Μηχανές','Μύλοι','Γρανιτομηχανές'], NOB='Χωρίς κατασκευαστή';
const $=i=>document.getElementById(i), h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const LOOK={'Α':'A','Β':'B','Ε':'E','Ζ':'Z','Η':'H','Ι':'I','Κ':'K','Μ':'M','Ν':'N','Ο':'O','Ρ':'P','Τ':'T','Υ':'Y','Χ':'X'};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]/g,c=>LOOK[c]).replace(/\s+/g,' ').trim();
const num=n=>Number(n).toLocaleString('el-GR',{maximumFractionDigits:3});
const when=t=>new Date(t).toLocaleString('el-GR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
const lget=k=>{try{return localStorage.getItem(k)}catch{return null}},lset=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const K=(new URLSearchParams(location.search).get('k')||lget('bapo_k')||'').trim();if(K)lset('bapo_k',K);

/* Μνήμη συσκευής: ό,τι γράφεται μπαίνει πρώτα εδώ, ώστε να μη χάνεται χωρίς σήμα */
const idb=new Promise(ok=>{try{const r=indexedDB.open('bapo',1);r.onupgradeneeded=()=>{r.result.createObjectStore('q',{keyPath:'n',autoIncrement:true});r.result.createObjectStore('kv')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch{ok(null)}});
const tx=async(s,m,f)=>{const d=await idb;if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction(s,m),r=f(t.objectStore(s));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};

const S={tab:'count',wh:lget('bapo_wh')||'',me:null,ses:null,items:[],by:new Map(),E:new Map(),R:new Map(),q:[],names:{},users:null,show:true,iv:0,since:null,on:false,cat:null,mode:'brand',grp:null,o:'prog',flt:'diff',fc:'',find:'',max:80,bad:'',imp:null};
let tid;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tid);tid=setTimeout(()=>$('toast').hidden=true,3500)};
const NOW={'.sv':'timestamp'},hex=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
/* Κάθε link παίρνει στη συσκευή μια ανώνυμη ταυτότητα και τη δένει με το κλειδί του. Οι κανόνες της βάσης ελέγχουν το κλειδί. */
const AU={},jf=async(u,o)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),45000);try{const r=await fetch(u,{...o,signal:c.signal}),j=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(Error(j?.error?.message||j?.error||'http'),{s:r.status});return j}finally{clearTimeout(t)}};
async function auth(k){const n='bapo_a_'+k.slice(0,8);let a=AU[k];if(!a)try{a=JSON.parse(lget(n))}catch{}
  if(a&&a.exp>Date.now()+6e4)return AU[k]=a;
  const J={'Content-Type':'application/json'};let fresh=null;
  if(a?.rt)try{const r=await jf('https://securetoken.googleapis.com/v1/token?key='+FKEY,{method:'POST',headers:J,body:JSON.stringify({grant_type:'refresh_token',refresh_token:a.rt})});fresh={id:r.id_token,rt:r.refresh_token,uid:r.user_id,exp:Date.now()+r.expires_in*1e3,ok:a.ok}}catch(e){if(!e.s)throw e}
  if(!fresh){const r=await jf('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+FKEY,{method:'POST',headers:J,body:'{"returnSecureToken":true}'});fresh={id:r.idToken,rt:r.refreshToken,uid:r.localId,exp:Date.now()+r.expiresIn*1e3}}
  AU[k]=fresh;lset(n,JSON.stringify(fresh));return fresh}
const rq=async(k,path,o={},q='')=>{const a=await auth(k);return jf(DB+path+'.json?auth='+a.id+q,o)};
const wr=(k,m,path,b)=>rq(k,path,{method:m,body:JSON.stringify(b)});
const no=e=>e.s===401||e.s===403;
async function claim(k){const a=await auth(k);if(a.ok)return;await wr(k,'PUT','/sess/'+a.uid,k);a.ok=1;lset('bapo_a_'+k.slice(0,8),JSON.stringify(a))}
async function call(op,p={},k=K){if(!/^[0-9a-f]{32}$/.test(k))return {err:'link'};
  try{await claim(k);return await OPS[op](p,k)}
  catch(e){if(!no(e))throw e;
    // Άρνηση: κλειδωμένη απογραφή, ανενεργό link ή ξένη εγγραφή
    try{const u=await rq(k,'/users/'+k);if(!u?.active)return {err:'link'};if(p.sid){const q=await rq(k,'/sessions/'+p.sid);if(q?.locked)return {err:q.void?'void':'locked'}}}catch(x){if(no(x))return {err:'link'};throw x}
    return {err:'other'}}}
const list_=o=>Object.entries(o||{}).map(([id,v])=>({...v,id}));
const chunks=a=>{const o=[];for(let i=0;i<a.length;i+=1000)o.push(JSON.stringify(a.slice(i,i+1000)));return o};
const unch=o=>Object.values(o||{}).flatMap(x=>JSON.parse(x));
// Τα υπόλοιπα γράφονται μόνο στο full, που το διαβάζει μόνο το γραφείο
const itemsPatch=rows=>({full:chunks(rows),items:chunks(rows.map(r=>[...r.slice(0,6),null,r[7]||0])),'meta/iv':Date.now(),'meta/show_bal':false});
let seenAt=0;
const OPS={
  async sync(p,k){const [me,meta]=await Promise.all([rq(k,'/users/'+k),rq(k,'/meta')]);if(!me?.active)return {err:'link'};
    const sid=meta.cur,full=p.sid!==sid||!p.since,q=full?'':'&orderBy="upd"&startAt='+(p.since-30000);
    const [ses,names,E,R,it,us,seen]=await Promise.all([rq(k,'/sessions/'+sid),rq(k,'/names'),rq(k,'/entries/'+sid,{},q),rq(k,'/serials/'+sid,{},q),p.iv!==meta.iv?rq(k,me.admin?'/full':'/items'):null,me.admin?rq(k,'/users'):null,me.admin?rq(k,'/seen'):null]);
    if(Date.now()-seenAt>6e4){seenAt=Date.now();wr(k,'PUT','/seen/'+me.id,NOW).catch(()=>{})}
    const entries=list_(E),serials=list_(R),now=Math.max(full?1:p.since,...entries.map(e=>e.upd),...serials.map(e=>e.upd));
    return {now,me:{id:me.id,name:me.name,admin:!!me.admin},show_bal:!!meta.show_bal,bc:meta.bc?JSON.parse(meta.bc):{},iv:meta.iv,full,session:{id:sid,title:ses.title,locked:ses.locked||null},names:names||{},entries,serials,items:p.iv!==meta.iv?unch(it):null,
      users:us&&Object.entries(us).map(([token,u])=>({...u,token,seen:seen?.[u.id]})).sort((a,b)=>a.id<b.id?-1:1)}},
  async photo(p,k){return {b:await rq(k,'/photos/'+S.ses.id+'/'+p.id)}},
  entry:(p,k)=>rec('entries',p,k,{c:p.c,d:p.d.slice(0,300),k:p.k,q:p.q,pl:(p.pl||'').slice(0,60),n:(p.n||'').slice(0,500)}),
  serial:(p,k)=>rec('serials',p,k,{c:p.c,s:(p.s||'').slice(0,80),ph:!!(p.b||p.ph)}),
  async import(p,k){const m=new Map(unch(await rq(k,'/full')).map(r=>[r[0],r]));p.rows.forEach(r=>m.set(r[0],r));const a=[...m.values()].sort((x,y)=>x[1].localeCompare(y[1],'el'));
    if(await rq(k,'/sessions/'+S.ses.id+'/locked'))return {err:'locked'};await wr(k,'PATCH','',itemsPatch(a));return {ok:true}},
  async user_add(p,k){const id='u'+Date.now().toString(36),name=p.name.trim().slice(0,80);if(name.length<2)return {err:'bad'};await wr(k,'PATCH','',{['users/'+hex()]:{id,name,admin:!!p.admin,active:true},['names/'+id]:name});return {ok:true}},
  async user_set(p,k){const u=S.users.find(u=>u.id===p.id);await wr(k,'PATCH','/users/'+u.token,{active:p.active});return {ok:true}},
  async lock(p,k){await wr(k,'PATCH','',{['sessions/'+S.ses.id+'/locked']:p.on?NOW:null,...(p.on?{['snap/'+S.ses.id]:await rq(k,'/full')}:{})});return {ok:true}},
  // Μηδενισμός: νέα κενή απογραφή με τον ίδιο τίτλο. Η παλιά μένει κλειδωμένη στη βάση
  async reset(p,k){const id='s'+Date.now().toString(36);await wr(k,'PATCH','',{['sessions/'+S.ses.id+'/locked']:NOW,['sessions/'+S.ses.id+'/void']:true,['sessions/'+id]:{title:S.ses.title,created:NOW},'meta/cur':id,'meta/bc':JSON.stringify(Object.fromEntries(learned()))});return {ok:true}},
  async new(p,k){if(!S.ses.locked)return {err:'open'};const id='s'+Date.now().toString(36);await wr(k,'PATCH','',{['sessions/'+id]:{title:p.title.trim().slice(0,80),created:NOW},'meta/cur':id,'meta/bc':JSON.stringify(Object.fromEntries(learned()))});return {ok:true}}};
async function rec(col,p,k,v){const a=await rq(k,'/users/'+k),path=col+'/'+p.sid+'/'+p.id;
  await wr(k,'PATCH','',{[path]:{...v,c:v.c||null,u:p.u,t:p.t,x:!!p.x,upd:NOW},...(p.b?{['photos/'+p.sid+'/'+p.id]:p.b}:{}),...(p.was?{['log/'+p.sid+'/'+hex()]:{u:a?.id,t:NOW,p:JSON.stringify({id:p.id,was:p.was}).slice(0,4900)}}:{})});return {ok:true}}
const boxes=p=>String(p||'').split(/[,;]/).map(norm).filter(Boolean);
// Σειρά: 2 = έχει απόθεμα, 1 = έχει αγοραστεί ή κινηθεί, 0 = δεν ήρθε ποτέ. Μέσα σε κάθε ομάδα αλφαβητικά, χωρίς ένδειξη στην οθόνη
const sq=x=>norm(x).replace(/[^\p{L}\p{N}]/gu,'');
function setItems(a){S.items=a.map(([c,d,k,b,pos,f,bal,rk,wh])=>({rk:rk||0,wh:wh||null,c,d,k,b:b||NOB,pos,bx:boxes(pos),f,bal,n:norm(c+' '+d+' '+f+' '+b),sq:sq(f)})).sort((x,y)=>y.rk-x.rk);S.by=new Map(S.items.map(i=>[i.c,i]))}
const live=m=>[...m.values()].filter(x=>!x.x);
let cc=null; // ανά κωδικό: σύνολο και εγγραφές
const counts=()=>{if(cc)return cc;cc=new Map();for(const e of live(S.E))if(e.c){const o=cc.get(e.c)||{q:0,a:[]};o.q=+(o.q+ +e.q).toFixed(3);o.a.push(e);cc.set(e.c,o)}return cc};
const apply=(op,p)=>{const m=op==='entry'?S.E:S.R,o=m.get(p.id)||{};m.set(p.id,{...o,...p,b:undefined,was:undefined,ph:o.ph||!!p.b});cc=null};

async function put(op,p){if(S.ses.locked){toast('Η απογραφή είναι κλειδωμένη.');return false}
  const w=(op==='entry'?S.E:S.R).get(p.id);p={...p,sid:S.ses.id,u:w?.u||S.me.id,t:w?.t||new Date().toISOString(),...(w?{was:{...w,b:undefined},ph:w.ph}:{})};const o={op,p,k:K};
  try{o.n=await tx('q','readwrite',s=>s.add(o))}catch{toast('Δεν χωράει άλλο στη συσκευή. Βρες σήμα για να σταλούν όσα περιμένουν.');return false}
  S.q.push(o);apply(op,p);flush();return true}
let busy=false;
async function flush(){if(busy)return;busy=true;S.bad='';
  try{while(S.q.length){const o=S.q[0],r=await call(o.op,o.p,o.k);S.on=true;
    if(r.err==='locked'){S.bad='Η απογραφή κλειδώθηκε πριν σταλούν '+S.q.length+' καταχωρίσεις. Μένουν σε αυτή τη συσκευή. Πες το στο γραφείο.';break}
    if(r.err==='link'){S.bad='Το link δεν ισχύει πια. Ζήτησε καινούριο από το γραφείο.';break}
    if(r.err&&r.err!=='void'){toast(r.err==='other'?'Αυτή την καταχώριση την έκανε άλλος. Δεν άλλαξε.':'Μια αλλαγή δεν έγινε δεκτή.');S.since=null}
    S.q.shift();if(o.n!=null)await tx('q','readwrite',s=>s.delete(o.n))}}
  catch{S.on=false}busy=false;head()}
let syn=false;
async function sync(){if(syn||!K)return;syn=true;
  try{await flush();const r=await call('sync',{since:S.since,sid:S.ses?.id,iv:S.iv});S.on=true;
    if(r.err){S.bad='link';S.me=null;return head(),draw()}
    const same=JSON.stringify([r.entries.map(e=>[e.id,e.q,e.x,e.pl,e.c]),r.serials.map(e=>[e.id,e.s,e.x,e.ph])])===S.sig&&!r.items&&S.me&&S.ses.locked===r.session.locked;
    S.sig=JSON.stringify([r.entries.map(e=>[e.id,e.q,e.x,e.pl,e.c]),r.serials.map(e=>[e.id,e.s,e.x,e.ph])]);
    S.me=r.me;S.ses=r.session;S.names=r.names;S.users=r.users;S.show=r.show_bal;S.bc=r.bc;S.since=r.now;if(r.items){setItems(r.items);S.iv=r.iv}
    if(r.full){S.E.clear();S.R.clear()}const pend=new Set(S.q.map(o=>o.p.id));
    for(const e of r.entries)if(!pend.has(e.id))S.E.set(e.id,e);for(const e of r.serials)if(!pend.has(e.id))S.R.set(e.id,e);
    S.q.filter(o=>o.p.sid===S.ses.id).forEach(o=>apply(o.op,o.p));cc=null;
    if(r.items)await tx('kv','readwrite',s=>s.put({k:K,iv:S.iv,raw:r.items},'i')).catch(()=>{});
    if(!same)tx('kv','readwrite',s=>s.put({k:K,me:S.me,ses:S.ses,names:S.names,show:S.show,bc:S.bc,E:[...S.E],R:[...S.R]},'c')).catch(()=>{});
    head();if(!same&&!/INPUT|SELECT/.test(document.activeElement?.tagName))draw()
  }catch(e){S.on=false;head();if(!S.me)draw()}finally{syn=false}}

function head(){const n=S.q.length;$('title').textContent=S.ses?.title?S.ses.title+' · barista.gr':'Απογραφή barista.gr';$('who').textContent=S.me?.name||'';
  $('sync').textContent=!K||S.bad==='link'?'':n?(S.on?'Στέλνονται ':'Χωρίς σήμα. Περιμένουν ')+n:S.on?'Όλα αποθηκευμένα':S.me?'Χωρίς σήμα':'Σύνδεση…';
  const t=S.bad&&S.bad!=='link'?S.bad:S.ses?.locked?'Η απογραφή έκλεισε. Δεν γίνονται αλλαγές.':'';$('bar').hidden=!t;$('bar').className=S.bad?'e':'';$('bar').firstChild.textContent=t;
  $('nav').hidden=!S.me;$('noff').hidden=!S.me?.admin;document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===S.tab))}

/* ---------- Οθόνες ---------- */
const seg=(a,cur,at)=>`<div class="seg">${a.map(([v,l])=>`<button ${at}="${h(v)}" aria-pressed="${v===cur}">${h(l)}</button>`).join('')}</div>`;
const bal=i=>S.tab!=='office'||i.bal==null?'':`SoftOne ${num(i.bal)}${whTxt(i)?` (${h(whTxt(i))})`:''}`;
function itemRow(i,box){const o=counts().get(i.c),q=o&&(box?o.a.filter(e=>norm(e.pl)===box).reduce((s,e)=>s+ +e.q,0):o.q),any=o&&(!box||o.a.some(e=>norm(e.pl)===box));const s=SER.includes(i.k)?live(S.R).filter(r=>r.c===i.c).length:0;
  return `<button data-it="${h(i.c)}"><span><b>${h(i.d)}</b><span class="mut">${h([i.c,i.f,i.pos&&'θέση '+i.pos,s&&s+' serial'].filter(Boolean).join(' · '))}</span></span><span class="q">${any?`<b class="ok">✓ ${num(q)}</b>`:'<b class="mut">–</b>'}<span class="mut">${bal(i)}</span></span></button>`}
const more=(a,f)=>`<div class="li">${a.slice(0,S.max).map(f).join('')}</div>${a.length>S.max?`<button data-a="more" style="width:100%;margin-top:10px">Δείξε κι άλλα (${a.length-S.max})</button>`:''}`;
const search=(q,a)=>{const w=norm(q).split(' ').filter(Boolean);const o=a.filter(i=>w.every(x=>i.n.includes(x)));if(o.length)return o;const k=sq(q);return k.length>=4?a.filter(i=>i.sq.includes(k)):[]};
const near=(q,a)=>{const k=sq(q);for(let n=k.length-1;n>=5;n--){const o=a.filter(i=>i.sq.startsWith(k.slice(0,n)));if(o.length)return o.slice(0,8)}return []};
const none=(q,box)=>{const a=near(q,S.items);return '<p style="margin-bottom:10px"><b>Δεν βρέθηκε.</b> Μη σταματάς: σκάναρε το barcode ή πάτα «Φωτογραφία» και συνέχισε.</p>'+(a.length?`<h3>Μήπως είναι κάποιο από αυτά;</h3><div class="li">${a.map(i=>itemRow(i,box)).join('')}</div>`:'')};
// Τυφλή απογραφή: στην καταμέτρηση δεν φαίνεται πουθενά τι περιμένει το SoftOne, ούτε στον διαχειριστή
const done=a=>{const c=counts();let d=0;for(const i of a)if(c.has(i.c))d++;return d?`<span class="q ok">✓ ${num(d)} ${d===1?'μετρημένο':'μετρημένα'}</span>`:''};
function groups(){const m=new Map(),a=S.items.filter(i=>i.k===S.cat);
  if(S.mode==='brand')a.forEach(i=>(m.get(i.b)||m.set(i.b,[]).get(i.b)).push(i));
  else{const bs=new Set(a.flatMap(i=>i.bx));S.items.forEach(i=>i.bx.forEach(b=>{if(bs.has(b))(m.get(b)||m.set(b,[]).get(b)).push(i)}));live(S.E).filter(e=>e.k===S.cat&&e.pl).forEach(e=>{const b=norm(e.pl);if(!m.has(b))m.set(b,[])})}
  return [...m].sort((x,y)=>x[0]===NOB?1:y[0]===NOB?-1:x[0].localeCompare(y[0],'el',{numeric:true}))}
function boxItems(b){const a=S.items.filter(i=>i.bx.includes(b)),s=new Set(a.map(i=>i.c));live(S.E).forEach(e=>{if(e.c&&norm(e.pl)===b&&!s.has(e.c)&&S.by.has(e.c)){s.add(e.c);a.push(S.by.get(e.c))}});return a}
const serOf=e=>live(S.R).filter(r=>r.c==='#'+e.id);
const freeRow=e=>`<button data-en="${e.id}"><span><b>${h(e.d)}</b><span class="mut">Χωρίς κωδικό${serOf(e).some(r=>r.ph)?' · με φωτογραφία':''}${serOf(e).filter(r=>r.s).map(r=>' · S/N '+h(r.s)).join('')}${S.tab==='office'&&e.n?' · '+h(e.n):''} · ${h(S.names[e.u]||'')}${e.pl?' · θέση '+h(e.pl):''}</span></span><span class="q"><b class="ok">✓ ${num(e.q)}</b></span></button>`;

function draw(){const m=$('m');head();$('fab').hidden=true;
  if(!K||S.bad==='link')return m.innerHTML='<div class="card st"><h2>Χρειάζεσαι το προσωπικό σου link</h2><p>Άνοιξε ολόκληρο το link που σου έστειλαν. Αν δεν δουλεύει, ζήτησε καινούριο από το γραφείο.</p></div>';
  if(!S.me)return m.innerHTML=`<p class="mut">${S.on?'Φορτώνει…':'Γίνεται σύνδεση. Αν αργεί, έλεγξε το σήμα.'}</p>`;
  $('fab').hidden=S.tab!=='count'||!!S.ses.locked;
  m.innerHTML=S.tab==='mine'?mine():S.tab==='office'&&S.me.admin?office():count();
  if(S.tab==='count')list();else if(S.tab==='office'&&S.o==='lab')labList()}
function count(){
  if(!S.cat)return `<input id="f" type="search" placeholder="Κωδικός, εργοστασιακός ή περιγραφή" aria-label="Αναζήτηση είδους" value="${h(S.find)}" autocomplete="off"><div id="ls" style="margin-top:14px"></div><button data-a="free" style="width:100%;margin-top:14px">Δεν το βρίσκω στη λίστα</button>`;
  const back=`<div class="row"><button data-a="back">‹ Πίσω</button><h2 style="flex:1">${h(S.grp?(S.mode==='box'?'Κουτί '+S.grp:S.grp):S.cat)}</h2></div>`;
  if(!S.grp)return `<div class="st">${back}${seg([['brand','Ανά κατασκευαστή'],['box','Ανά κουτί']],S.mode,'data-m')}<input id="f" type="search" placeholder="${S.mode==='box'?'Γράψε κουτί, π.χ. B232':'Βρες κατασκευαστή'}" aria-label="Φίλτρο" value="${h(S.find)}" autocomplete="off" autocapitalize="characters"><div id="ls"></div></div>`;
  return `<div class="st">${back}<input id="f" type="search" placeholder="${S.mode==='box'?'Πρόσθεσε στο κουτί: κωδικός ή περιγραφή':'Φίλτρο στα είδη'}" aria-label="Αναζήτηση" value="${h(S.find)}" autocomplete="off"><div id="ls"></div><button data-a="free" style="width:100%">Δεν το βρίσκω στη λίστα</button></div>`}
function list(){const el=$('ls'),f=norm(S.find);if(!el)return;
  if(!S.cat){if(f){const a=search(S.find,S.items);return el.innerHTML=a.length?more(a,i=>itemRow(i)):none(S.find)}
    return el.innerHTML=`<h3 style="margin-top:4px">Τι απογράφεις;</h3><div class="li">${CATS.map(c=>{const a=S.items.filter(i=>i.k===c);return !a.length&&CATS.indexOf(c)>8?'':`<button data-cat="${h(c)}" ${a.length?'':'disabled'}><b>${h(c)}</b>${a.length?done(a):'<span class="q mut">Δεν φορτώθηκαν ακόμα</span>'}</button>`}).join('')}</div>`}
  if(!S.grp){const g=groups().filter(x=>norm(x[0]).includes(f)),exact=S.mode==='box'&&f&&!g.some(x=>x[0]===f);
    return el.innerHTML=(exact?`<button class="p" data-grp="${h(f)}" style="width:100%;margin-bottom:12px">Άνοιγμα κουτιού ${h(f)}</button>`:'')+(g.length?more(g,([n,a])=>`<button data-grp="${h(n)}"><b>${h(n)}</b>${done(a)}</button>`):exact?'':`<p class="mut">${S.mode==='box'?'Γράψε το κουτί που έχεις μπροστά σου.':'Δεν βρέθηκε.'}</p>`)}
  if(S.mode==='box'){if(f){const a=search(S.find,S.items);return el.innerHTML=a.length?more(a,i=>itemRow(i,S.grp)):none(S.find,S.grp)}
    const a=boxItems(S.grp),fr=live(S.E).filter(e=>!e.c&&norm(e.pl)===S.grp);
    return el.innerHTML=a.length||fr.length?`<div class="li">${a.map(i=>itemRow(i,S.grp)).join('')}${fr.map(freeRow).join('')}</div>`:'<p class="mut">Κανένα είδος δεν έχει αυτή τη θέση στο SoftOne. Ψάξε από πάνω ό,τι βρίσκεις μέσα.</p>'}
  const a=search(S.find,S.items.filter(i=>i.k===S.cat&&i.b===S.grp)),fr=f?[]:live(S.E).filter(e=>!e.c&&e.k===S.cat&&e.d.startsWith(S.grp+': '));
  el.innerHTML=(a.length?more(a,i=>itemRow(i)):none(S.find))+(fr.length?`<h3>Γραμμένα με περιγραφή</h3><div class="li">${fr.map(freeRow).join('')}</div>`:'')}
function mine(){const a=live(S.E).filter(e=>e.u===S.me.id).sort((x,y)=>x.t<y.t?1:-1);
  return a.length?`<p class="mut" style="margin-bottom:10px">${a.length} καταχωρίσεις. Πάτα μία για διόρθωση.</p>`+more(a,e=>`<button data-en="${e.id}"><span><b>${h(e.d)}</b><span class="mut">${h([e.c||'Χωρίς κωδικό',e.pl&&'θέση '+e.pl,when(e.t)].filter(Boolean).join(' · '))}</span></span><span class="q"><b>${num(e.q)}</b></span></button>`):'<p class="mut">Δεν έχεις μετρήσει κάτι ακόμα.</p>'}

/* ---------- Φύλλο καταχώρισης ---------- */
let D=null;
function sheet(o){D={dups:new Map(),fresh:new Set(),fid:o.i?null:o.e?o.e.id:uuid(),cat:S.cat||'',qty:'',pl:S.tab==='count'&&S.mode==='box'&&S.grp?S.grp:'',n:'',...o};paint();if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
// Σε κατασκευαστή η περιγραφή παίρνει μπροστά το όνομά του
const pre=()=>S.tab==='count'&&S.cat&&S.grp&&S.mode==='brand'&&S.grp!==NOB?S.grp+': ':'';
const sk=()=>D.i?D.i.c:'#'+D.fid, serName=c=>S.by.get(c)?.d||(c[0]==='#'&&S.E.get(c.slice(1))?.d)||c;
// Ίδιο serial δεύτερη φορά: αγνοεί κενά, παύλες, πεζά και ελληνικά/λατινικά που μοιάζουν
const snk=x=>norm(x).replace(/[^\p{L}\p{N}]/gu,'');
const dup=(id,v)=>{const k=snk(v);return k?live(S.R).find(r=>r.id!==id&&snk(r.s)===k):null};
const dupMsg=x=>`Αυτό το serial υπάρχει ήδη: ${serName(x.c)}, ${S.names[x.u]||''}, ${when(x.t)}. Αν είναι το ίδιο μηχάνημα, πάτα ✕ και μην το ξαναμετρήσεις. Αν έγινε λάθος στο νούμερο, διόρθωσέ το.`;
function snCheck(t){const x=dup(t.dataset.sn,t.value),w=t.closest('.sn').nextElementSibling;D.dups.delete(t.dataset.sn);if(x)D.dups.set(t.dataset.sn,t.value);if(w){w.hidden=!x;w.textContent=x?dupMsg(x):''}return x}
function serials(){const c=sk(),a=live(S.R).filter(r=>r.c===c);
  return `<div class="card"><h2 style="font-size:17px">Serial numbers${a.length?` (${a.length})`:''}</h2>${a.map(r=>{const mine=r.u===S.me.id||S.me.admin;return `<div class="sn"><button type="button" class="im" data-ph="${r.id}" ${r.ph?'':'disabled'} aria-label="Φωτογραφία">${th.has(r.id)?`<img src="${th.get(r.id)}" alt="">`:r.ph?'Δες':'–'}</button><input data-sn="${r.id}" value="${h(D.dups.get(r.id)??r.s)}" placeholder="Γράψε το serial" aria-label="Serial number" autocomplete="off" autocapitalize="characters" ${mine?'':'readonly'}>${mine?`<button type="button" class="d" data-sx="${r.id}" aria-label="Διαγραφή serial">✕</button>`:''}</div><p class="red" role="alert" style="font-weight:600;margin-top:6px" ${D.dups.has(r.id)?'':'hidden'}>${D.dups.has(r.id)?h(dupMsg(dup(r.id,D.dups.get(r.id))||r)):''}</p>`}).join('')}
  <div class="g2" style="margin-top:12px"><button type="button" data-a="cam">Φωτογραφία serial</button><button type="button" data-a="snt">Γράψε serial</button></div><button type="button" data-a="sns" style="width:100%;margin-top:10px">Σκάναρε serial</button></div>`}
function paint(){const {i,e}=D,ed=!!e,free=!i,ex=i&&!ed?counts().get(i.c):null,who=x=>h(S.names[x.u]||'');
  $('dl').innerHTML=`<form id="fe" class="st"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1"><h2>${h(i?i.d:ed?e.d:'Είδος που δεν είναι στη λίστα')}</h2>${i?`<p class="mut">${h([i.c,i.f&&'εργοστ. '+i.f,i.b,i.pos&&'θέση '+i.pos].filter(Boolean).join(' · '))}</p>${bal(i)?`<p>${bal(i)}</p>`:''}`:''}${D.scan&&D.scan.by==='learned'?'<button type="button" class="t" data-a="notit">Δεν είναι αυτό το είδος</button>':''}</div><button type="button" data-a="x" aria-label="Κλείσιμο">✕</button></div>
  ${ex?`<div class="card"><b>Έχει ήδη μετρηθεί: ${num(ex.q)}</b>${ex.a.map(x=>`<div class="row" style="justify-content:space-between"><span class="mut">${who(x)}: ${num(x.q)}${x.pl?' · θέση '+h(x.pl):''} · ${when(x.t)}</span>${x.u===S.me.id||S.me.admin?`<span style="flex:none"><button type="button" class="t" data-en="${x.id}">Διόρθωση</button> <button type="button" class="t d" data-ex="${x.id}">Διαγραφή</button></span>`:''}</div>`).join('')}<p class="mut" style="margin-top:6px">Ό,τι γράψεις παρακάτω προστίθεται σε αυτά.</p></div>`:''}
  ${free&&!ed?`<div><label for="ed">Περιγραφή</label><input id="ed" required value="${h(D.d||'')}" autocomplete="off" placeholder="Τι γράφει πάνω, κωδικοί, μάρκα"></div>${S.cat?'':`<div><label for="ec">Κατηγορία</label><select id="ec" required><option value="">Διάλεξε</option>${CATS.filter(c=>c!==CATS[9]).map(c=>`<option ${c===D.cat?'selected':''}>${h(c)}</option>`).join('')}</select></div>`}`:''}
  <div><label for="eq">Τεμάχια</label><div class="step"><button type="button" data-s="-1" aria-label="Μείον">−</button><input id="eq" inputmode="decimal" autocomplete="off" required value="${h(D.qty)}"><button type="button" data-s="1" aria-label="Συν">+</button></div></div>
  <div class="g2"><div><label for="ep">Θέση ή κουτί</label><input id="ep" value="${h(D.pl)}" autocomplete="off" autocapitalize="characters" placeholder="π.χ. B232"></div><div><label for="en">Σχόλιο</label><input id="en" value="${h(D.n)}" autocomplete="off"></div></div>
  ${!i||SER.includes(i.k)?serials():''}
  ${ed&&free&&S.me.admin?`<div><label for="as">Κωδικός SoftOne</label><input id="as" type="search" placeholder="Ψάξε για αντιστοίχιση" autocomplete="off"><div id="asl"></div></div>`:''}
  <button class="p" style="width:100%">${ed?'Αποθήκευση αλλαγής':ex?'Προσθήκη στο σύνολο':'Καταχώριση'}</button>${ed?'<button type="button" class="d" data-a="del" style="width:100%">Διαγραφή καταχώρισης</button>':''}</form>`}
const keep=()=>{if(!D||!$('eq'))return;D.qty=$('eq').value;D.pl=$('ep').value;D.n=$('en').value;if($('ed'))D.d=$('ed').value;if($('ec'))D.cat=$('ec').value};
const entSheet=id=>{const e=S.E.get(id);if(!e)return;if(e.u!==S.me.id&&!S.me.admin)return toast('Μόνο όποιος το μέτρησε ή το γραφείο μπορεί να το αλλάξει.');sheet({e,i:e.c?S.by.get(e.c):null,qty:String(e.q).replace('.',','),pl:e.pl,n:e.n})};
$('dlg').addEventListener('close',()=>{if(!D||D.saved)return;for(const id of D.dups.keys()){const x=S.R.get(id);if(x&&!x.s&&!x.x){put('serial',{id,c:x.c,s:'',x:true});D.ns--}}if(D.e||!(D.ns>0))return;if(D.i)toast('Το serial κρατήθηκε, αλλά δεν γράφτηκαν τεμάχια. Άνοιξε ξανά το είδος και πάτα Καταχώριση.');else live(S.R).filter(r=>r.c==='#'+D.fid).forEach(r=>put('serial',{id:r.id,c:r.c,s:r.s,x:true}))});
const qv=s=>{s=String(s).replace(/\s/g,'').replace(',','.');return /^\d+(\.\d{1,3})?$/.test(s)&&+s<1e6?+s:null};
async function save(){keep();
  const sn=[...document.querySelectorAll('#dl [data-sn]:not([readonly])')].filter(t=>D.fresh.has(t.dataset.sn)||t.value.trim()!==(S.R.get(t.dataset.sn)?.s||'')),bad=sn.find(t=>snCheck(t));if(bad){bad.closest('.sn').scrollIntoView({block:'center'});return toast('Δεν καταχωρίστηκε. Αυτό το serial υπάρχει ήδη.')}
  const no=sn.find(t=>!t.value.trim());if(no&&!D.nosn){D.nosn=1;no.focus();return toast('Γράψε το νούμερο του serial, για να πιάνονται τα διπλά. Αν δεν διαβάζεται, πάτα ξανά Καταχώριση.')}
  const q=qv(D.qty);if(q==null){toast('Γράψε τα τεμάχια με αριθμό. Αν δεν υπάρχει κανένα, γράψε 0.');return $('eq').focus()}
  const {e,i}=D,p={id:e?e.id:D.fid||uuid(),c:e?e.c:i?.c||null,d:e?e.d:i?i.d:pre()+D.d.trim(),k:e?e.k:i?i.k:D.cat,q,pl:norm(D.pl),n:[D.n.trim(),D.bc&&'Barcode: '+D.bc].filter(Boolean).join(' · ')};
  if(await put('entry',p)){D.saved=1;$('dlg').close();if(S.find&&(!S.cat||S.grp))S.find='';draw();toast(`Καταχωρίστηκε: ${num(q)} τμχ`)}}

/* ---------- Φωτογραφίες ---------- */
const th=new Map();
async function shrink(f){const u=URL.createObjectURL(f);try{const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=u});
  for(const [w,q] of [[1400,.75],[1100,.65],[900,.55]]){const r=Math.min(1,w/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*r);c.height=Math.round(im.naturalHeight*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',q);if(d.length<420000||w===900)return d}}finally{URL.revokeObjectURL(u)}}
// Σβήνει μια μέτρηση. Αν δεν μένει άλλη για το είδος, φεύγουν και τα serial της, για να μπορεί να ξαναμετρηθεί
async function delEntry(e){if(!e||!await put('entry',{id:e.id,c:e.c,d:e.d,k:e.k,q:e.q,pl:e.pl,n:e.n,x:true}))return false;const key=e.c||'#'+e.id,own=S.R.get(e.id);if(own&&!own.x)await put('serial',{id:own.id,c:own.c,s:own.s,x:true});
  if(!e.c||!live(S.E).some(x=>x.c===e.c))for(const r of live(S.R).filter(r=>r.c===key&&(r.u===S.me.id||S.me.admin)))await put('serial',{id:r.id,c:r.c,s:r.s,x:true});return true}
async function addSer(b,url,val){keep();const id=uuid(),two=val&&dup(id,val);if(two)D.dups.set(id,val);if(!await put('serial',{id,c:sk(),s:val&&!two?val.slice(0,80):'',...(b?{b}:{})}))return;if(url)th.set(id,url);D.fresh.add(id);
  D.ns=(D.ns||0)+1;if(!D.e&&(D.qty===''||D.qty===String(D.ns-1)))D.qty=String(D.ns);paint();document.querySelector(`[data-sn="${id}"]`)?.focus()}
async function photo(id){let u=th.get(id);if(!u){const o=S.q.find(o=>o.p.id===id&&o.p.b);if(o)u='data:image/jpeg;base64,'+o.p.b;else try{const r=await call('photo',{id});if(r.b)u='data:image/jpeg;base64,'+r.b}catch{}}
  if(!u)return toast('Η φωτογραφία δεν φορτώθηκε. Δοκίμασε ξανά με σήμα.');th.set(id,u);$('big').firstChild.src=u;$('big').showModal()}

/* ---------- Φωτογραφία ετικέτας: καταχωρεί αμέσως 1 τεμάχιο και μετά προσπαθεί να διαβάσει κωδικό και serial ---------- */
const PH='Από φωτογραφία',AUTO='Αυτόματη αναγνώριση';
async function snap(f){let u;try{u=await shrink(f)}catch{return toast('Η φωτογραφία δεν διαβάστηκε. Δοκίμασε ξανά.')}
  const id=uuid(),sid=id/* ίδιο id: η μέτρηση και η φωτογραφία της πάνε μαζί */,pl=S.mode==='box'&&S.cat&&S.grp?S.grp:'';
  if(!await put('entry',{id,c:null,d:pre()+PH,k:S.cat||'Μηχανές',q:1,pl,n:''}))return;if(!await put('serial',{id:sid,c:'#'+id,s:'',b:u.split(',')[1]}))return;
  th.set(sid,u);draw();toast('Καταχωρίστηκε 1 τεμάχιο. Συνέχισε στο επόμενο.');ocrQ=ocrQ.then(()=>read(id,sid,f)).catch(()=>{})}
let ocrQ=Promise.resolve(),W=null;
const engine=()=>W||(W=(async()=>{if(!window.Tesseract)await new Promise((ok,no)=>{const x=document.createElement('script');x.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';x.onload=ok;x.onerror=no;document.head.append(x)});return Tesseract.createWorker('eng')})().catch(e=>{W=null;throw e}));
// Γράμματα που μπερδεύει η ανάγνωση γίνονται ίδια και στις δύο πλευρές
const fold=x=>sq(x).replace(/[OQD]/g,'0').replace(/[IL]/g,'1').replace(/S/g,'5').replace(/B/g,'8').replace(/Z/g,'2').replace(/G/g,'6');
let ix=null,ixFor=null;
function index(){if(ixFor===S.items)return ix;ix=new Map();ixFor=S.items;for(const i of S.items)if(SER.includes(i.k)&&i.sq.length>=5&&/\d/.test(i.sq)){const k=fold(i.f);ix.has(k)?ix.get(k).push(i):ix.set(k,[i])}return ix}
function match(text){const T=norm(text),lines=T.split('\n').length>1?T.split('\n'):String(text).split('\n').map(norm),toks=new Set(),glued=lines.map(l=>fold(l));lines.forEach(l=>l.split(/[^\p{L}\p{N}\-/.]+/u).forEach(t=>toks.add(fold(t))));
  const hits=[];for(const [k,a] of index())if(a.length===1){const i=a[0],brand=norm(i.b).split(' ')[0],bOk=i.b!==NOB&&T.includes(brand);if(toks.has(k)?(k.length>=7||bOk):(k.length>=9&&glued.some(g=>g.includes(k))))hits.push(i)}
  const m=Math.max(0,...hits.map(i=>i.sq.length)),top=hits.filter(i=>i.sq.length===m);return top.length===1?top[0]:null}
const serialOf=t=>{const m=String(t).toUpperCase().match(/(?:\bS\s*[\/.I1L|!]?\s*N\b|SERIAL(?:\s*(?:NO|NUMBER|N))?|MATRICOLA)[\s.:°º#-]*([A-Z0-9][A-Z0-9\-\/]{4,24})/);return m&&/\d{3}/.test(m[1])?m[1]:''};
async function read(id,sid,src){const w=await engine(),{data}=await w.recognize(src),text=data.text||'',e=S.E.get(id),r=S.R.get(sid);
  // Στο μεταξύ μπορεί να το διόρθωσε ή να το έσβησε άνθρωπος
  if(!e||e.x||e.c||!e.d.endsWith(PH)||!r||r.x)return false;
  const i=match(text),s=r.s||serialOf(text),seen=text.replace(/[|\\]/g,' ').split('\n').map(l=>l.trim()).filter(l=>/[A-Za-z0-9]{4}/.test(l)).join(' · ').slice(0,300);
  if(i){await put('entry',{id,c:i.c,d:i.d,k:i.k,q:e.q,pl:e.pl,n:AUTO+': '+i.f})}else if(seen)await put('entry',{id,c:null,d:e.d,k:e.k,q:e.q,pl:e.pl,n:'Γράφει: '+seen});
  if(i||s)await put('serial',{id:sid,c:i?i.c:r.c,s});
  const x=s&&dup(sid,s);if(!/INPUT|SELECT/.test(document.activeElement?.tagName))draw();
  if(x)toast('Προσοχή, το serial '+s+' έχει ήδη μετρηθεί. Δες τις «Οι δικές μου» και σβήσε το διπλό.');else if(i&&S.tab!=='office')toast('Αναγνωρίστηκε: '+i.d);return !!i}
async function again(b){const a=live(S.E).filter(e=>!e.c&&e.d.endsWith(PH));let n=0,ok=0;b.disabled=true;for(const e of a){b.textContent=`Διαβάζω ${++n} από ${a.length}…`;const r=live(S.R).find(r=>r.c==='#'+e.id&&r.ph);if(!r)continue;try{let u=th.get(r.id);if(!u){const p=await call('photo',{id:r.id});u='data:image/jpeg;base64,'+p.b}if(await read(e.id,r.id,u))ok++}catch{}}draw();toast(`Αναγνωρίστηκαν ${ok} από ${a.length}`)}

/* ---------- Γραφείο ---------- */
const linkOf=t=>location.origin+location.pathname+'?k='+t;
const WH=[['','Όλοι οι χώροι'],['0','Κόρινθος'],['0,2','Κόρινθος και Service'],['1','Αθήνα'],['2','Service'],['3','Αυτόνομοι πωλητές']];
const exp=i=>S.wh&&i.wh?+S.wh.split(',').reduce((a,j)=>a+(+i.wh[j]||0),0).toFixed(3):S.wh?0:i.bal;
const whTxt=i=>i.wh?['Κόρινθος','Αθήνα','Service','Πωλητές'].map((n,j)=>i.wh[j]?n+' '+num(i.wh[j]):'').filter(Boolean).join(', '):'';
function diffs(){const c=counts();return S.items.filter(i=>!S.fc||i.k===S.fc).map(i=>{const o=c.get(i.c);return {i,o,q:o?o.q:null,bal:exp(i),df:o?+(o.q-exp(i)).toFixed(3):null}})}
function office(){const t=seg([['prog','Πρόοδος'],['diff','Διαφορές'],['ser','Serial'],['lab','Ετικέτες'],['links','Links'],['set','Ρυθμίσεις']],S.o,'data-o');return t+({prog:oProg,diff:oDiff,ser:oSer,lab:oLab,links:oLinks,set:oSet})[S.o]()}
function oProg(){const c=counts(),E=live(S.E);if(!S.items.length)return '<div class="card st"><h2>Δεν υπάρχουν κωδικοί</h2><p>Πέρασε πρώτα το Excel του SoftOne από τις Ρυθμίσεις.</p><button class="p" data-o="set">Άνοιγμα ρυθμίσεων</button></div>';
  return `<h3>Είδη με υπόλοιπο που έχουν μετρηθεί</h3><div class="li">${CATS.map(k=>{const a=S.items.filter(i=>i.k===k&&exp(i)>0),d=a.filter(i=>c.has(i.c)).length;return S.items.some(i=>i.k===k)?`<div class="r"><span style="flex:1"><b>${h(k)}</b><span class="pb" style="display:block"><i style="width:${a.length?d/a.length*100:0}%"></i></span></span><span class="q">${d} από ${a.length}</span></div>`:''}).join('')}</div>
  <h3>Υπάλληλοι</h3><div class="li">${(S.users||[]).filter(u=>u.active).map(u=>{const a=E.filter(e=>e.u===u.id);return `<div class="r"><span><b>${h(u.name)}</b><span class="mut">${u.seen?'Τελευταία σύνδεση '+when(u.seen):'Δεν έχει ανοίξει το link'}</span></span><span class="q">${a.length} εγγραφές</span></div>`}).join('')}</div>`}
function oDiff(){const a=diffs(),free=live(S.E).filter(e=>!e.c),L={diff:a.filter(x=>x.df).sort((x,y)=>Math.abs(y.df)-Math.abs(x.df)),miss:a.filter(x=>!x.o&&x.bal),free,all:a.filter(x=>x.o),auto:live(S.E).filter(e=>e.c&&e.n?.startsWith(AUTO))};
  return `<button class="p" data-a="xls" style="width:100%;margin-bottom:12px">Κατέβασμα Excel</button>${S.items.some(i=>i.wh)?`<label for="whs">Σύγκριση με υπόλοιπο SoftOne</label><select id="whs" data-c="wh" style="margin-bottom:10px">${WH.map(([v,l])=>`<option value="${v}" ${v===(S.wh||'')?'selected':''}>${l}</option>`).join('')}</select>`:''}<select data-c="fc" aria-label="Κατηγορία" style="margin-bottom:10px"><option value="">Όλες οι κατηγορίες</option>${CATS.map(k=>`<option ${k===S.fc?'selected':''}>${h(k)}</option>`).join('')}</select>
  ${seg([['diff',`Με διαφορά (${L.diff.length})`],['miss',`Δεν μετρήθηκαν (${L.miss.length})`],['free',`Χωρίς κωδικό (${free.length})`],['auto',`Από φωτογραφία (${L.auto.length})`],['all',`Μετρημένα (${L.all.length})`]],S.flt,'data-f')}
  ${!L[S.flt].length?'<p class="mut">Τίποτα εδώ.</p>':S.flt==='free'?`<button data-a="again" style="width:100%;margin-bottom:12px">Ξαναδιάβασε τις φωτογραφίες</button>`+more(free,freeRow):S.flt==='auto'?`<p class="mut" style="margin-bottom:10px">Τα ταίριαξε μόνη της η εφαρμογή. Ρίξε μια ματιά στη φωτογραφία.</p>`+more(L.auto,e=>`<button data-en="${e.id}"><span><b>${h(e.d)}</b><span class="mut">${h(e.c)} · ${h(e.n)} · ${h(S.names[e.u]||'')}</span></span><span class="q"><b>${num(e.q)}</b></span></button>`):more(L[S.flt],x=>`<button data-it="${h(x.i.c)}"><span><b>${h(x.i.d)}</b><span class="mut">${h(x.i.c)} · ${h(x.i.b)} · SoftOne ${num(x.bal)}${x.o?' · μέτρηση '+num(x.q):''}${whTxt(x.i)?` · (${h(whTxt(x.i))})`:''}</span></span><span class="q"><b class="${x.df<0?'red':x.df>0?'ok':'mut'}">${x.df==null?'–':(x.df>0?'+':'')+num(x.df)}</b></span></button>`)}`}
function oSer(){const two=new Map();live(S.R).forEach(r=>{const k=snk(r.s);if(k)two.set(k,(two.get(k)||0)+1)});const a=live(S.R).sort((x,y)=>(x.s?1:0)-(y.s?1:0)||(x.t<y.t?1:-1)),n=a.filter(r=>!r.s).length;
  return `<p class="mut" style="margin-bottom:10px">${a.length} serial${n?`. Σε ${n} λείπει το νούμερο: άνοιξε τη φωτογραφία και γράψ' το.`:'.'}</p>${a.length?`<div class="li">${a.slice(0,S.max).map(r=>`<div style="padding:12px 14px"><b>${h(serName(r.c))}</b><span class="mut">${h(r.c[0]==='#'?'Χωρίς κωδικό':r.c)} · ${h(S.names[r.u]||'')} · ${when(r.t)}</span>${two.get(snk(r.s))>1?'<b class="red">Διπλό serial</b>':''}<div class="sn" style="grid-template-columns:auto 1fr"><button class="im" data-ph="${r.id}" ${r.ph?'':'disabled'}>${r.ph?'Δες':'–'}</button><input data-sn="${r.id}" value="${h(r.s)}" placeholder="Γράψε το serial" aria-label="Serial number" autocomplete="off"></div></div>`).join('')}</div>${a.length>S.max?'<button data-a="more" style="width:100%;margin-top:10px">Δείξε κι άλλα</button>':''}`:''}`}
function oLinks(){return `<p class="mut" style="margin-bottom:10px">Κάθε link είναι προσωπικό και ανοίγει κατευθείαν με το όνομα του υπαλλήλου. Μην το ανεβάζεις σε ομαδική συνομιλία.</p><div class="li">${(S.users||[]).map(u=>`<div style="padding:12px 14px"><b>${h(u.name)}${u.admin?' · γραφείο':''}${u.active?'':' · ανενεργό'}</b><div class="row">${u.active?`${navigator.share?`<button class="p" data-ls="${u.id}">Αποστολή</button>`:''}<button data-lc="${u.id}">Αντιγραφή link</button>`:''}${u.id===S.me.id?'':`<button class="t ${u.active?'d':''}" data-ua="${u.id}">${u.active?'Απενεργοποίηση':'Ενεργοποίηση'}</button>`}</div></div>`).join('')}</div>
  <form id="fu" class="card st" style="margin-top:14px"><h2>Νέος υπάλληλος</h2><div><label for="un">Όνομα</label><input id="un" required minlength="2" autocomplete="off"></div><label class="row" style="font-weight:400"><input type="checkbox" id="ua"> Βλέπει και το Γραφείο</label><button class="p">Δημιουργία link</button></form>`}
function oSet(){const I=S.imp;return `<div class="card st"><h2>Κωδικοί από το SoftOne</h2><p class="mut">${S.items.length} κωδικοί περασμένοι. Ένα νέο Excel ενημερώνει υπόλοιπα και προσθέτει ό,τι λείπει, χωρίς να πειράζει τις μετρήσεις.</p>
  <div><label for="ik">Κατηγορία</label><select id="ik"><option value="">Αυτόματα από την Ομάδα του SoftOne</option>${CATS.map(k=>`<option>${h(k)}</option>`).join('')}</select></div><div><label for="if">Αρχείο Excel</label><input id="if" type="file" accept=".xlsx,.xls,.csv"></div>
  ${I?`<div><p><b>${I.rows.length} είδη στο «${h(I.name)}»</b></p>${Object.entries(I.by).map(([k,n])=>`<p class="mut">${h(k)}: ${n}</p>`).join('')}${I.nopos?`<p class="mut">${num(I.nopos)} έχουν υπόλοιπο αλλά όχι θέση ή κουτί</p>`:''}${I.skip?`<p class="mut">${num(I.skip)} δεν περνάνε, γιατί ο κωδικός τους δεν ξεκινά από W</p>`:''}</div><button class="p" data-a="imp" style="width:100%">Πέρασμα στην απογραφή</button>`:''}</div>
  <div class="card st"><h2>${h(S.ses.title)}</h2>${S.ses.locked?`<p>Έκλεισε ${when(S.ses.locked)}.</p><button data-a="unlock">Άνοιγμα ξανά</button><form id="fs" class="st"><div><label for="st">Νέα απογραφή</label><input id="st" required placeholder="π.χ. Απογραφή 31/01/2027"></div><p class="mut">Κατέβασε πρώτα το Excel αυτής. Η νέα ξεκινά άδεια, με τους ίδιους κωδικούς και links.</p><button class="p">Έναρξη νέας</button></form>`:`<p class="mut">Όταν τελειώσουν όλοι, κλείδωσέ την για να μην αλλάξει τίποτα.</p><div class="row"><button data-a="lock">Κλείδωμα απογραφής</button><button class="d" data-a="reset">Μηδενισμός</button></div>`}</div>`}
const adm=async(op,p,msg)=>{try{const r=await call(op,p);if(r.err)return toast({open:'Κλείδωσε πρώτα την τρέχουσα.',locked:'Η απογραφή είναι κλειδωμένη.'}[r.err]||'Δεν έγινε.'),false;if(msg)toast(msg);await sync();draw();return true}catch{toast('Δεν υπάρχει σύνδεση. Δοκίμασε ξανά.');return false}};

/* ---------- Excel ---------- */
const xlsx=()=>window.XLSX?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
const BR=[['ROCKET','Rocket Espresso Milano'],['LELIT','Lelit Macchine caffe'],['EUREKA|MIGNON','Eureka Grinders'],['MACAP','Macap'],['CEADO','Ceado'],['VICTORIA ARDUINO','Victoria Arduino'],['NUOVA SIMONELLI|^APPIA|^KIT - APPIA','Nuova Simonelli'],['RANCILIO','Rancilio'],['PROFITEC','Profitec'],['MAHLKONIG','Mahlkonig'],['ECM ','ECM Espresso Machine'],['FLAIR','Flair'],['BARATZA','Baratza'],['ANFIM','Anfim Milano'],['LA MARZOCCO','La Marzocco'],['MAZZER','Mazzer'],['EXPOBAR','Expobar'],['BRASILIA|BRAZILIA','BRASILIA'],['WEGA','Wega'],['SYNESSO','Synesso'],['VBM','Vibiemme'],['CIMBALI','CIMBALI'],['WMF','WMF'],['FAUSTINO','Rocket Espresso Milano'],['GAGGIA','Gaggia Home']].map(([r,b])=>[new RegExp(r),b]);
function mm(d,b){const t=norm(d),x=norm(d+' '+b);
  if(/ΓPANIT/.test(t))return 'Γρανιτομηχανές';if(/THERMOMETER|PORTAFILTER|DEMTRUK/.test(t)||/^NANOPRESSO NS ADAPTER/.test(t))return 'Accessories';if(/TAZZA|CUP COUNTS/.test(t))return 'Κούπες / Φλιτζάνια';if(/TAMPER/.test(t))return 'Πατητήρια';
  if(/ESPRESSO MACHINE|COFFEE MACHINE|& SPECIALITA|& SETTE|& EUREKA|& 16CR/.test(t))return 'Μηχανές';
  return /MYΛO|GRINDER|GINDER|MAZZER|MACAP|CEADO|EUREKA|MIGNON|ANFIM|BARATZA|QUAMAR|MYTHOS|MAHLK|FIORENZATO|DIP GRIND|1ZPRESSO|ATOM |MDJ OD|MY85|KRYO|FAUSTINO/.test(x)?'Μύλοι':'Μηχανές'}
const G=[[/^$/,CATS[9]],[/ANTAΛΛAK|HΛEKTPOBAΛB|ANTΛIEΣ/,'Ανταλλακτικά'],[/ΓPANITOMHX/,'Γρανιτομηχανές'],[/KAΘAPIΣ/,'Καθαριστικά'],[/KOYΠ|ΦΛITZ|ΦΛYTZ/,'Κούπες / Φλιτζάνια'],[/ΠATHTHP|TAMPER/,'Πατητήρια'],[/ΦIΛTPA NEPOY/,'Φίλτρα νερού'],[/AΞEΣ|ACCESS|BREWING/,'Accessories'],[/MYΛO|GRINDER/,'Μύλοι'],[/^MHXAN/,'Μηχανές']];
function parse(rows,cat){const hi=rows.findIndex(r=>r.some(c=>norm(c)===norm('Κωδικός'))&&r.some(c=>norm(c)===norm('Περιγραφή')));if(hi<0)throw Error('Δεν βρέθηκαν οι στήλες «Κωδικός» και «Περιγραφή».');
  const H=rows[hi].map(norm),col=(...n)=>H.findIndex(x=>n.some(y=>x===norm(y))),C=[col('Κωδικός'),col('Περιγραφή'),col('Κατασκευαστής'),col('Συνήθης θέση αποθ.','Θέση'),col('Κωδ.εργοστασίου','Κωδικός εργοστασίου'),col('Υπολ.1','Υπόλοιπο'),col('Ομάδα'),H.findIndex(x=>/^TEΛ.*AΓOPAΣ$/.test(x)),col('Κόρινθος'),col('Αθήνα'),col('Service'),col('Αυτ. Πωλητές')],v=(r,i)=>C[i]<0?'':String(r[C[i]]??'').trim(),out=[];S.skip=0;
  if(C[5]<0)throw Error('Δεν βρέθηκε η στήλη «Υπολ.1».');
  for(const r of rows.slice(hi+1)){const c=v(r,0),d=v(r,1);if(!d)continue;if(!/^w\d/i.test(c)){if(/\d/.test(c))S.skip++;continue}const old=S.by.get(c);let b=v(r,2);if(!b&&old&&old.b!==NOB)b=old.b;if(!b)b=BR.find(([x])=>x.test(norm(d)))?.[1]||'';
    const g=norm(v(r,6));let k=cat||S.by.get(c)?.k;if(!k)k=/MHXAN/.test(g)&&/MYΛO/.test(g)?mm(d,b):G.find(([x])=>x.test(g))?.[1]||CATS[10];
    const q=Number(r[C[5]])||0,wh=C[8]<0?old?.wh||null:[8,9,10,11].map(j=>C[j]<0?0:Number(r[C[j]])||0);
    out.push([c,d,k,b,C[3]<0?old?.pos||'':v(r,3),C[4]<0?old?.f||'':v(r,4),q,q>0||wh?.some(x=>x>0)?2:q<0||(C[7]<0?old?.rk>0:Number(r[C[7]])>0)?1:0,wh])}
  if(!out.length)throw Error('Δεν βρέθηκαν κωδικοί W στο αρχείο.');return out}
async function readFile(f){toast('Διαβάζω το αρχείο…');try{await xlsx();const wb=XLSX.read(await f.arrayBuffer()),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true}),a=parse(rows,$('ik').value),by={};a.forEach(r=>by[r[2]]=(by[r[2]]||0)+1);S.imp={name:f.name,rows:a,by,nopos:a.filter(r=>!r[4]&&r[6]).length,skip:S.skip};draw()}catch(e){toast(/[Α-ω]/.test(e.message)?e.message:'Το αρχείο δεν διαβάστηκε.')}}
async function doImport(){const a=S.imp.rows;toast('Περνάνε '+a.length+' κωδικοί…');const r=await call('import',{rows:a}).catch(()=>({err:1}));if(r.err)return toast(r.err==='locked'?'Η απογραφή είναι κλειδωμένη.':'Σταμάτησε. Πάτα ξανά, δεν θα διπλασιαστεί τίποτα.');S.imp=null;await sync();draw();toast('Πέρασαν '+a.length+' κωδικοί')}
async function excel(){try{await xlsx()}catch{return toast('Χρειάζεται σύνδεση για το Excel.')}
  const c=counts(),R=live(S.R),wb=XLSX.utils.book_new(),add=(n,H,a)=>{const ws=XLSX.utils.aoa_to_sheet([H,...a]);ws['!cols']=H.map((x,j)=>({wch:Math.min(50,Math.max(x.length+2,...a.slice(0,300).map(r=>String(r[j]??'').length+1)))}));ws['!autofilter']={ref:ws['!ref']};XLSX.utils.book_append_sheet(wb,ws,n)},who=u=>S.names[u]||'';
  const all=S.items.map(i=>({i,o:c.get(i.c)}));
  add('Απογραφή',['Κωδικός','Περιγραφή','Κατηγορία','Κατασκευαστής','Κωδ. εργοστασίου','Μέτρηση','SoftOne: '+WH.find(w=>w[0]===(S.wh||''))[1],'Διαφορά','Θέσεις','Μέτρησε','Serial numbers','Κόρινθος','Αθήνα','Service','Αυτ. πωλητές'],all.filter(x=>x.o).map(({i,o})=>[i.c,i.d,i.k,i.b,i.f,o.q,exp(i),+(o.q-exp(i)).toFixed(3),[...new Set(o.a.map(e=>e.pl).filter(Boolean))].join(', '),[...new Set(o.a.map(e=>who(e.u)))].join(', '),R.filter(r=>r.c===i.c&&r.s).map(r=>r.s).join(', '),...(i.wh||['','','',''])]));
  add('Δεν μετρήθηκαν',['Κωδικός','Περιγραφή','Κατηγορία','Κατασκευαστής','Θέση','SoftOne','Κόρινθος','Αθήνα','Service','Αυτ. πωλητές'],all.filter(x=>!x.o&&exp(x.i)).map(({i})=>[i.c,i.d,i.k,i.b,i.pos,exp(i),...(i.wh||['','','',''])]));
  add('Χωρίς αντιστοίχιση',['Περιγραφή','Τι γράφει η ετικέτα / σχόλιο','Serial','Κατηγορία','Τεμάχια','Θέση','Φωτογραφία','Υπάλληλος','Ώρα'],live(S.E).filter(e=>!e.c).map(e=>[e.d,e.n,serOf(e).map(r=>r.s).filter(Boolean).join(', '),e.k,+e.q,e.pl,serOf(e).some(r=>r.ph)?'Ναι':'Όχι',who(e.u),when(e.t)]));
  add('Serial numbers',['Κωδικός','Περιγραφή','Κατασκευαστής','Serial number','Φωτογραφία','Υπάλληλος','Ώρα'],R.map(r=>[r.c[0]==='#'?'ΧΩΡΙΣ ΚΩΔΙΚΟ':r.c,serName(r.c),S.by.get(r.c)?.b||'',r.s,r.ph?'Ναι':'Όχι',who(r.u),when(r.t)]));
  add('Barcode',['Barcode','Κωδικός','Περιγραφή','Κωδ. εργοστασίου'],[...learned()].map(([b,c])=>[b,c,S.by.get(c)?.d||'',S.by.get(c)?.f||'']));
  add('Αναλυτικά',['Κωδικός','Περιγραφή','Κατηγορία','Τεμάχια','Θέση','Σχόλιο','Υπάλληλος','Ώρα'],live(S.E).sort((x,y)=>x.t<y.t?-1:1).map(e=>[e.c||'ΧΩΡΙΣ ΚΩΔΙΚΟ',e.d,e.k,+e.q,e.pl,e.n,who(e.u),when(e.t)]));
  XLSX.writeFile(wb,'Απογραφή barista '+S.ses.title.replace(/[^\p{L}\p{N} ]+/gu,'-')+'.xlsx')}

/* ---------- Χειρισμός ---------- */
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset,go=()=>{S.max=80;S.find='';draw();scrollTo(0,0)};
  if(d.tab){S.tab=d.tab;go()}else if(d.cat){S.cat=d.cat;S.mode=d.cat==='Ανταλλακτικά'?'box':'brand';S.grp=null;go()}else if(d.m){S.mode=d.m;go()}else if(d.grp){S.grp=d.grp;go()}
  else if(d.o){S.o=d.o;go()}else if(d.f){S.flt=d.f;S.max=80;draw()}
  else if(d.it){sheet({i:S.by.get(d.it)})}else if(d.en){if(D&&$('dlg').open)keep();entSheet(d.en)}
  else if(d.as){const e=D.e,i=S.by.get(d.as);if(await put('entry',{id:e.id,c:i.c,d:i.d,k:i.k,q:e.q,pl:e.pl,n:[e.n,'Γραμμένο ως: '+e.d].filter(Boolean).join(' · ')})){for(const r of live(S.R).filter(r=>r.c==='#'+e.id))await put('serial',{id:r.id,c:i.c,s:r.s});$('dlg').close();draw();toast('Αντιστοιχίστηκε με '+i.c)}}
  else if(d.s){const q=qv($('eq').value||'0')??0;$('eq').value=String(Math.max(0,q+ +d.s)).replace('.',',')}
  else if(d.ex){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Σίγουρα; Πάτα ξανά';return}keep();if(await delEntry(S.E.get(d.ex))){paint();draw();toast('Διαγράφηκε')}}
  else if(d.ph)photo(d.ph);else if(d.sx){const r=S.R.get(d.sx);if(D.i&&!D.e&&!D.fresh.has(r.id)){if(!b.dataset.sure){b.dataset.sure=1;b.style.outline='3px solid';return toast('Πάτα ξανά ✕ για διαγραφή του serial μαζί με 1 τεμάχιο')}keep();if(!await put('serial',{id:r.id,c:r.c,s:r.s,x:true}))return;const ln=S.E.get(r.id),e=ln&&!ln.x&&ln.c===r.c?ln:live(S.E).filter(e=>e.c===r.c&&e.u===r.u&&+e.q>0).sort((x,y)=>x.t<y.t?1:-1)[0];if(e){if(+e.q>1)await put('entry',{id:e.id,c:e.c,d:e.d,k:e.k,q:+e.q-1,pl:e.pl,n:e.n});else await put('entry',{id:e.id,c:e.c,d:e.d,k:e.k,q:e.q,pl:e.pl,n:e.n,x:true})}paint();draw();return}keep();if(await put('serial',{id:r.id,c:r.c,s:r.s,x:true})){D.dups.delete(r.id);if(D.ns>0){if(D.qty===String(D.ns))D.qty=D.ns>1?String(D.ns-1):'';D.ns--}paint()}}
  else if(d.lc){const u=S.users.find(u=>u.id===d.lc);navigator.clipboard.writeText(linkOf(u.token)).then(()=>toast('Αντιγράφηκε το link: '+u.name),()=>toast(linkOf(u.token)))}
  else if(d.ls){const u=S.users.find(u=>u.id===d.ls);navigator.share({text:`${S.ses.title}, barista.gr. ${u.name}, αυτό είναι το προσωπικό σου link:`,url:linkOf(u.token)}).catch(()=>{})}
  else if(d.ua){const u=S.users.find(u=>u.id===d.ua);adm('user_set',{id:u.id,active:!u.active},u.active?'Το link σταμάτησε να ισχύει':'Το link ισχύει ξανά')}
  else switch(d.a){case'more':S.max+=200;S.tab==='count'?list():draw();break;case'back':S.grp?S.grp=null:S.cat=null;go();break;case'x':$('dlg').close();break;case'bigx':$('big').close();break;
    case'free':sheet({d:S.find});break;case'cam':keep();$('cam').value='';$('cam').click();break;case'snt':addSer();break;
    case'del':{const e=D.e;if(b.dataset.sure){if(await delEntry(e)){$('dlg').close();draw();toast('Διαγράφηκε')}}else{b.dataset.sure=1;b.textContent='Σίγουρα; Πάτα ξανά για διαγραφή'}break}
    case'xls':excel();break;case'imp':b.disabled=true;await doImport();b.disabled=false;break;
    case'lock':if(b.dataset.sure)adm('lock',{on:true},'Η απογραφή κλειδώθηκε');else{b.dataset.sure=1;b.textContent='Σίγουρα; Πάτα ξανά για κλείδωμα'}break;case'reset':if(b.dataset.sure)adm('reset',{},'Η απογραφή ξεκινά από την αρχή');else{b.dataset.sure=1;b.textContent='Θα φύγουν όλες οι μετρήσεις. Πάτα ξανά'}break;case'snap':$('lab').value='';$('lab').click();break;case'again':again(b);break;case'unlock':adm('lock',{on:false},'Άνοιξε ξανά')}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='f'){S.find=t.value;S.max=80;list()}else if(t.id==='as'){const a=t.value.trim()?search(t.value,S.items).slice(0,8):[];$('asl').innerHTML=a.length?`<div class="li" style="margin-top:8px">${a.map(i=>`<button type="button" data-as="${h(i.c)}"><span><b>${h(i.d)}</b><span class="mut">${h(i.c)}</span></span></button>`).join('')}</div>`:''}});
document.addEventListener('change',async e=>{const t=e.target;if(t.dataset.sn){const r=S.R.get(t.dataset.sn),x=r&&(t.closest('#dl')?snCheck(t):dup(r.id,t.value));if(x){if(!t.closest('#dl')){toast('Το serial υπάρχει ήδη: '+serName(x.c));t.value=r.s}return}if(r&&t.value.trim()!==r.s)await put('serial',{id:r.id,c:r.c,s:t.value.trim()})}
  else if(t.id==='cam'&&t.files[0]){try{const u=await shrink(t.files[0]);await addSer(u.split(',')[1],u)}catch{toast('Η φωτογραφία δεν διαβάστηκε. Δοκίμασε ξανά.')}}
  else if(t.id==='lab'&&t.files[0])snap(t.files[0]);else if(t.id==='if'&&t.files[0])readFile(t.files[0]);else if(t.dataset.c==='fc'){S.fc=t.value;draw()}else if(t.dataset.c==='wh'){S.wh=t.value;lset('bapo_wh',t.value);draw()}});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='fe')save();else if(e.target.id==='fu')adm('user_add',{name:$('un').value,admin:$('ua').checked},'Έτοιμο το link');else if(e.target.id==='fs')adm('new',{title:$('st').value},'Ξεκίνησε νέα απογραφή')});
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
(async()=>{try{S.q=(await tx('q','readonly',s=>s.getAll()))||[];const c=await tx('kv','readonly',s=>s.get('c'));if(c&&c.k===K){Object.assign(S,{me:c.me,ses:c.ses,names:c.names,show:c.show,bc:c.bc,E:new Map(c.E),R:new Map(c.R)});const it=await tx('kv','readonly',s=>s.get('i'));if(it&&it.k===K){setItems(it.raw);S.iv=it.iv}S.q.filter(o=>o.p.sid===S.ses.id).forEach(o=>apply(o.op,o.p))}}catch{}
  draw();if(K){await sync();setInterval(()=>{if(!document.hidden)sync()},20000)}})();
