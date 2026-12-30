'use strict';
/* ---------- Barcode: από κωδικό σε είδος ----------
   Το SoftOne δεν έχει barcode. Όταν ένα barcode διαβαστεί πρώτη φορά, ο υπάλληλος δείχνει το είδος και γράφεται στο σχόλιο
   της μέτρησης («Barcode: …»). Από εκεί το μαθαίνουν όλοι. Στην αλλαγή απογραφής όσα έχουν μαθευτεί περνούν στο meta/bc. */
const BC=/Barcode: ([^·]+)/;
// Ίδια μορφή για EAN-13, UPC-A και GTIN-14 του ίδιου προϊόντος
function bkey(x){x=String(x??'').replace(/[\u0000-\u001f]/g,'').trim();const g=x.match(/^(?:\](?:C1|d2|Q3))?(?:\(01\)|01)(\d{14})/);if(g)x=g[1];if(/^\d{12}$/.test(x))x='0'+x;if(/^0\d{13}$/.test(x))x=x.slice(1);return x.toUpperCase().slice(0,100)}
const retail=(c,f)=>f?/^(EAN|UPC)/.test(f):/^\d{12,13}$/.test(c)&&[...c.padStart(13,'0')].reduce((a,n,i)=>a+n*(i%2?3:1),0)%10===0;
function learned(){const m=new Map(Object.entries(S.bc||{}));live(S.E).sort((a,b)=>a.t<b.t?-1:1).forEach(e=>{const k=e.c&&e.n?.match(BC)?.[1];if(k)m.set(bkey(k),e.c)});return m}
let cx=null,cxFor=null;
function codes(){if(cxFor===S.items)return cx;cx={w:new Map(),f:new Map()};cxFor=S.items;for(const i of S.items){cx.w.set(i.c.toUpperCase(),i);if(i.sq.length>=4)for(const k of new Set([i.sq,sq(bkey(i.f))]))cx.f.has(k)?cx.f.get(k).push(i):cx.f.set(k,[i])}return cx}
function lookup(raw){const k=bkey(raw),L=S.by.get(learned().get(k));if(L)return {a:[L],by:'learned'};const w=codes().w.get(k);if(w)return {a:[w],by:'w'};
  const s=sq(k),f=s.length>=4&&codes().f.get(s);if(f)return {a:f,by:'f'};const r=s.length>=5&&live(S.R).find(r=>snk(r.s)===s);return r?{a:[],serial:r}:{a:[]}}
function onCode(raw,fmt){const k=bkey(raw);if(!k)return;const r=lookup(k);
  if(r.serial)return toast(`Αυτό το serial έχει ήδη μετρηθεί: ${serName(r.serial.c)}, ${S.names[r.serial.u]||''}, ${when(r.serial.t)}.`);
  if(r.a.length===1)return openScanned(r.a[0],{code:k,fmt,by:r.by});
  const fr=live(S.E).filter(e=>!e.c&&bkey(e.n?.match(BC)?.[1])===k).pop();
  pick(k,fmt,r.a,fr)}
function openScanned(i,o){sheet({i,scan:o,...(o.learn?{bc:o.code}:{})});if(!SER.includes(i.k))$('eq').focus()}

/* Πρώτη φορά αυτό το barcode: ποιο είδος είναι; */
let P=null;
function pick(code,fmt,a=[],fr=null){P={code,fmt,a,fr,q:''};D=null;
  $('dl').innerHTML=`<div class="st"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1"><h2>${a.length?'Ποιο από αυτά είναι;':'Πρώτη φορά αυτό το barcode'}</h2><p class="mut" style="overflow-wrap:anywhere">${h(code)}</p></div><button type="button" data-a="x" aria-label="Κλείσιμο">✕</button></div>
  <p>${a.length?'Ο ίδιος κωδικός υπάρχει σε περισσότερα είδη.':'Δείξε μία φορά ποιο είδος είναι. Την επόμενη θα το βρίσκει μόνο του, σε όλα τα κινητά.'}</p>
  <input id="pq" type="search" placeholder="Κωδικός, εργοστασιακός ή περιγραφή" aria-label="Αναζήτηση είδους" autocomplete="off"><div id="pl"></div>
  <button type="button" data-a="pfree" style="width:100%">Δεν το βρίσκω στη λίστα</button></div>`;
  pickList();if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
function pickList(){const box=S.cat&&S.mode==='box'?S.grp:null;let a,t='';
  if(P.q.trim())a=search(P.q,S.items);else if(P.a.length)a=P.a;else if((a=near(P.code,S.items)).length)t='Μοιάζουν με αυτόν τον κωδικό';
  else if(box){a=boxItems(box);t='Στο κουτί '+box}else if(S.cat&&S.grp){a=S.items.filter(i=>i.k===S.cat&&i.b===S.grp);t=S.grp}
  $('pl').innerHTML=a.length?(t?`<h3>${h(t)}</h3>`:'')+`<div class="li">${a.slice(0,40).map(i=>`<button type="button" data-pk="${h(i.c)}"><span><b>${h(i.d)}</b><span class="mut">${h([i.c,i.f,i.pos&&'θέση '+i.pos].filter(Boolean).join(' · '))}</span></span></button>`).join('')}</div>${a.length>40?'<p class="mut" style="margin-top:8px">Γράψε κι άλλο για να μικρύνει η λίστα.</p>':''}`:P.q.trim()?'<p class="mut">Δεν βρέθηκε.</p>':''}
async function picked(i){const {code,fmt,a}=P;
  // Σε μηχανή ή μύλο, barcode που δεν είναι προϊόντος είναι σχεδόν πάντα το serial της
  if(SER.includes(i.k)&&!retail(code,fmt)&&!a.length){sheet({i});await addSer(null,null,code);return}
  openScanned(i,{code,by:'new',learn:!a.length})}

/* ---------- Κάμερα ---------- */
let ZX=null;
const reader=()=>ZX||(ZX=new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/zxing.js';s.onload=ok;s.onerror=no;document.head.append(s)}).then(()=>{ZXingWASM.setZXingModuleOverrides({locateFile:p=>new URL('lib/'+p,document.baseURI).href});return ZXingWASM.getZXingModule()}).catch(e=>{ZX=null;throw e}));
const FM=['EAN-13','EAN-8','UPC-A','UPC-E','Code128','Code39','Code93','ITF','Codabar','DataBar','DataBarExpanded','QRCode','DataMatrix'];
// Αν φαίνονται πολλά barcode μαζί, κρατάει αυτό που είναι πιο κοντά στο κέντρο
async function decode(im,hard){await reader();const r=(await ZXingWASM.readBarcodesFromImageData(im,{formats:FM,tryHarder:hard,tryRotate:true,tryInvert:hard,tryDownscale:hard,maxNumberOfSymbols:8})).filter(x=>x.isValid!==false&&x.text&&x.text.trim().length>2);
  const m=x=>{const p=x.position,c=[p.topLeft,p.topRight,p.bottomLeft,p.bottomRight];return Math.hypot(c.reduce((a,q)=>a+q.x,0)/4-im.width/2,c.reduce((a,q)=>a+q.y,0)/4-im.height/2)};return r.sort((a,b)=>m(a)-m(b))[0]||null}
let V=null;
function stopScan(){if(!V)return;V.off=true;V.st?.getTracks().forEach(t=>t.stop());$('vid').srcObject=null;V=null;if($('scan').open)$('scan').close()}
async function scan(cb,title){stopScan();const v=V={cb};$('sct').textContent=title;$('scm').textContent='Ανοίγει η κάμερα…';$('trc').hidden=true;$('scan').showModal();reader().catch(()=>{if(V===v)$('scm').textContent='Χρειάζεται σήμα την πρώτη φορά, για να φορτώσει ο σαρωτής.'});
  try{v.st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})}
  catch(e){if(V===v)$('scm').textContent=e.name==='NotAllowedError'?'Η κάμερα δεν έχει άδεια. Δώσε άδεια στις ρυθμίσεις του κινητού ή πάτα «Από φωτογραφία».':'Η κάμερα δεν άνοιξε εδώ. Πάτα «Από φωτογραφία».';return}
  if(v.off){v.st.getTracks().forEach(t=>t.stop());return}
  const el=$('vid'),tr=v.st.getVideoTracks()[0];el.srcObject=v.st;await el.play().catch(()=>{});tr.applyConstraints?.({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
  $('trc').hidden=!tr.getCapabilities?.().torch;$('scm').textContent='Φέρε το barcode μέσα στο πλαίσιο.';
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let last='',n=0;
  while(!v.off){try{const w=el.videoWidth,q=el.videoHeight;if(w&&el.readyState>1){const sw=w*.9,sh=q*.6,z=Math.min(1,1280/sw);c.width=sw*z;c.height=sh*z;x.drawImage(el,(w-sw)/2,(q-sh)/2,sw,sh,0,0,c.width,c.height);
      const r=await decode(x.getImageData(0,0,c.width,c.height),n++%4===3);if(v.off)return;
      // Δύο ίδιες αναγνώσεις στη σειρά, για να μην περάσει λάθος
      if(r){if(r.text===last)return found(r);last=r.text}}}catch{}
    await new Promise(r=>setTimeout(r,60))}}
function found(r){const cb=V?.cb;stopScan();try{navigator.vibrate?.(60)}catch{}cb?.(r.text,r.format)}
async function scanPhoto(f){$('scm').textContent='Διαβάζω τη φωτογραφία…';const u=URL.createObjectURL(f);try{const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=u});
    for(const m of [2000,1100]){const z=Math.min(1,m/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*z;c.height=im.naturalHeight*z;const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);const r=await decode(x.getImageData(0,0,c.width,c.height),true);if(r)return found(r)}
    $('scm').textContent='Δεν διαβάστηκε barcode. Τράβα πιο κοντά και ίσια.'}catch{$('scm').textContent='Η φωτογραφία δεν διαβάστηκε. Δοκίμασε ξανά.'}finally{URL.revokeObjectURL(u)}}
$('scan').addEventListener('close',stopScan);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopScan()});

/* ---------- Ετικέτες με barcode ---------- */
const LS=[['a4','A4, 24 ετικέτες (70×37 χιλ.)'],['50','Εκτυπωτής ετικετών 50×30 χιλ.'],['62','Εκτυπωτής ετικετών 62×29 χιλ.']];
const LMAX=1200;
function labelItems(){const f=norm(S.lf||''),c=counts();if(!f)return [];const box=S.items.filter(i=>i.bx.some(b=>S.lx?b===f:b.startsWith(f))),a=box.length?box:search(S.lf,S.items);
  return a.filter(i=>S.la||i.rk===2||c.has(i.c)).sort((x,y)=>(x.bx[0]||'').localeCompare(y.bx[0]||'','el',{numeric:true})||x.d.localeCompare(y.d,'el'))}
function oLab(){return `<div class="card st"><h2>Ετικέτες για τα κουτιά</h2><p class="mut">Μία ετικέτα για κάθε είδος, με barcode τον κωδικό SoftOne. Κόλλησέ την στο κουτί και το σκανάρισμα βρίσκει αμέσως το είδος.</p>
  <div><label for="lf">Κουτί, κωδικός ή περιγραφή</label><input id="lf" value="${h(S.lf||'')}" placeholder="π.χ. B232, ή B για όλα από B" autocomplete="off" autocapitalize="characters"></div>
  <label class="row" style="font-weight:400"><input type="checkbox" data-c="lx" ${S.lx?'checked':''}> Μόνο αυτό το κουτί ακριβώς</label>
  <label class="row" style="font-weight:400"><input type="checkbox" data-c="la" ${S.la?'checked':''}> Και όσα δεν έχουν απόθεμα</label>
  <div><label for="lz">Χαρτί</label><select id="lz" data-c="lz">${LS.map(([v,l])=>`<option value="${v}" ${v===(S.lz||'a4')?'selected':''}>${l}</option>`).join('')}</select></div>
  <button class="p" data-a="pdf" style="width:100%">Δημιουργία PDF</button></div><div id="ll" style="margin-top:14px"></div>`}
function labList(){const el=$('ll');if(!el)return;const a=labelItems();el.innerHTML=!S.lf?'':a.length?`<h3>${num(a.length)} ετικέτες${a.length>LMAX?`. Βγαίνουν ως ${num(LMAX)} σε κάθε PDF, δώσε μικρότερη ομάδα κουτιών`:''}</h3><div class="li">${a.slice(0,30).map(i=>`<div class="r"><span><b>${h(i.d)}</b><span class="mut">${h([i.c,i.f,i.pos&&'θέση '+i.pos].filter(Boolean).join(' · '))}</span></span></div>`).join('')}</div>`:'<p class="mut">Δεν βρέθηκε είδος.</p>'}
const js_=u=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${u}"]`))return ok();const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
async function pdf(b){const a=labelItems();if(!a.length)return toast('Γράψε πρώτα ένα κουτί ή κωδικό.');if(a.length>LMAX)return toast('Πολλές ετικέτες μαζί. Δώσε μικρότερη ομάδα κουτιών.');b.disabled=true;
  try{await js_('https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/barcodes/JsBarcode.code128.min.js');await js_('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
    const z=S.lz||'a4',[W,H]={a4:[70,37],50:[50,30],62:[62,29]}[z],doc=new jspdf.jsPDF({unit:'mm',compress:true,format:z==='a4'?'a4':[W,H],orientation:z==='a4'?'p':'l'}),px=11.8,p=z==='a4'?5:2.5;
    for(let n=0;n<a.length;n++){const i=a[n],k=z==='a4'?n%24:0;if(n&&!k){doc.addPage();b.textContent=`Ετικέτα ${n} από ${a.length}…`;await new Promise(r=>setTimeout(r))}
      const X=z==='a4'?(k%3)*70:0,Y=z==='a4'?Math.floor(k/3)*37+.5:0,iw=W-2*p,o={};JsBarcode(o,i.c.toUpperCase(),{format:'CODE128'});
      // Οι γραμμές είναι διανυσματικές και το κείμενο εικόνα, γιατί το PDF δεν έχει ελληνικά γράμματα
      const bits=o.encodings.map(e=>e.data).join(''),m=Math.min(.42,(iw-5)/bits.length),bw=m*bits.length,bh=H*.32,by=Y+H-p-bh,bx=X+(W-bw)/2;doc.setFillColor(0,0,0);for(let j=0;j<bits.length;){let e=j;while(bits[e]==='1')e++;if(e>j)doc.rect(bx+j*m,by,(e-j)*m,bh,'F');j=e>j?e:j+1}
      const th_=by-Y-p-.8,c=document.createElement('canvas');c.width=iw*px;c.height=th_*px;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';
      const F=(s,w)=>`${w} ${s*px}px Arial,sans-serif`,big=th_*.32,sm=th_*.2;x.textBaseline='top';x.font=F(big,'bold');x.fillText(i.c.toUpperCase(),0,0);if(i.pos){x.textAlign='right';x.fillText(i.pos.slice(0,14),c.width,0);x.textAlign='left'}
      x.font=F(sm,'normal');let y=(big+.5)*px,ln='',L=[];for(const w of i.d.split(/\s+/)){if(ln&&x.measureText(ln+' '+w).width>c.width){L.push(ln);ln=w}else ln=ln?ln+' '+w:w}L.push(ln);for(const l of L.slice(0,i.f?2:3)){x.fillText(l,0,y,c.width);y+=sm*1.12*px}if(i.f)x.fillText(i.f,0,y,c.width);
      doc.addImage(c.toDataURL('image/png'),'PNG',X+p,Y+p,iw,th_,undefined,'FAST')}
    doc.save('Ετικέτες '+(S.lf||'').replace(/[^\p{L}\p{N}]+/gu,'-')+'.pdf');toast('Έτοιμο. Τύπωσε σε πραγματικό μέγεθος, 100%.')}
  catch{toast('Το PDF δεν έγινε. Έλεγξε το σήμα και δοκίμασε ξανά.')}b.disabled=false;b.textContent='Δημιουργία PDF'}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.pk)picked(S.by.get(d.pk));else switch(d.a){case'scan':scan(onCode,'Σκανάρισμα');break;case'scx':stopScan();break;case'scp':$('sf').value='';$('sf').click();break;
    case'trc':{const t=V?.st?.getVideoTracks()[0];if(t){V.lit=!V.lit;t.applyConstraints({advanced:[{torch:V.lit}]}).catch(()=>{})}break}
    case'sns':keep();scan(t=>{if(D)addSer(null,null,String(t).trim())},'Σκανάρισμα serial');break;
    case'pfree':{const {code,fr}=P;sheet({bc:code,d:fr?fr.d.replace(pre(),''):'',cat:S.cat||fr?.k||''});break}
    case'notit':{const o=D.scan;pick(o.code,o.fmt);break}case'pdf':pdf(b)}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='pq'){P.q=t.value;pickList()}else if(t.id==='lf'){S.lf=t.value;labList()}});
document.addEventListener('change',e=>{const t=e.target,c=t.dataset.c;if(t.id==='sf'&&t.files[0])scanPhoto(t.files[0]);else if(c==='la'||c==='lx'){S[c]=t.checked;labList()}else if(c==='lz')S.lz=t.value});
// Σαρωτής χειρός: γράφει τον κωδικό στην αναζήτηση και πατάει Enter
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.id!=='f'||S.tab!=='count')return;const v=e.target.value,r=v.trim()&&lookup(v);if(r&&(r.a.length||r.serial||/^\d{8,14}$/.test(v.trim()))){e.preventDefault();S.find='';e.target.value='';list();onCode(v)}});
