{
/* ===== Silver Fox website logic: opening hours, menu display, basket, bookings ===== */
/* ===== Settings: change these in one place ===== */
const PHONE_WA = '27678783063';          // WhatsApp number in international format, no +
// The Silver Fox API (bookings, orders, menu and specials database).
// On your laptop it talks to the API running in Visual Studio. Once the API is online,
// put its address in ONLINE_API, e.g. 'https://silverfox-api.azurewebsites.net'.
// Leave ONLINE_API empty and the live website keeps using WhatsApp, like before.
const ONLINE_API = '';
const API_BASE = ['localhost','127.0.0.1'].includes(location.hostname) ? 'http://localhost:5119' : ONLINE_API;
// Opening hours, Sunday first. close "late" = bar closes between 00:00 and 02:00.
// kitchen = last time food is served; lastBook = latest booking arrival time.
const HOURS = [
  {d:'Sunday',open:'10:00',close:'20:00',kitchen:'20:00',lastBook:'19:00'},
  {d:'Monday',open:'10:00',close:'22:00',kitchen:'21:00',lastBook:'21:00'},
  {d:'Tuesday',open:'10:00',close:'22:00',kitchen:'21:00',lastBook:'21:00'},
  {d:'Wednesday',open:'10:00',close:'22:00',kitchen:'21:00',lastBook:'21:00'},
  {d:'Thursday',open:'10:00',close:'22:00',kitchen:'21:00',lastBook:'21:00'},
  {d:'Friday',open:'10:00',close:'late',kitchen:'21:00',lastBook:'22:00'},
  {d:'Saturday',open:'10:00',close:'late',kitchen:'21:00',lastBook:'22:00'}
];
// Today's specials: staff can update this list each day, e.g. {n:'Rump & chips', p:'R99'}. Leave empty to show the "ask us" message.
const SPECIALS = [];

/* ===== The pub's areas and tables =====
   Each table: [code, seats, shape]. Each area has one or more photos ("views"), and
   "spots" says where each table sits on that photo, as [left %, top %].
   "clip" is the short walk-through video that plays when someone opens that area.
   To move a marker, change its numbers: [0,0] is the top-left corner, [100,100] the bottom-right. */
const ZONES = [
 {id:'out',cls:'zout',name:'Outside',sub:'Under the canopy, with fresh air & sunshine', clip:'vid/canopy.mp4',
  tables:[['O1',4],['O2',4],['O3',4],['O4',6],['O5',6],['O6',6],['O7',8],['O8',8],['O9',10]],
  views:[
   {img:'img/s-outside-canopy.jpg', label:'Under the canopy', spots:{O1:[83,55],O2:[37,49.5],O4:[20,54],O9:[61,57]}},
   {img:'img/s-outside-deck.jpg',   label:'The deck',         spots:{O3:[86,60],O5:[47,54],O6:[73,51],O7:[16,50.5],O8:[25,58]}}
  ]},
 {id:'bar',cls:'zbar',name:'Bar area',sub:'Close to the action and the big screens', clip:'vid/bar.mp4',
  counter:'Bar counter: bar stools are first come, first served',
  tables:[['B1',4,'round'],['B2',4,'round'],['B3',4,'round'],['B4',4,'round']],
  views:[
   {img:'img/s-bar.jpg', label:'By the bar', spots:{B1:[20,59],B2:[44,52],B3:[80,54],B4:[36,80]}}
  ]},
 {id:'ns',cls:'zns',name:'Non-smoking section',sub:'Quieter, great for families', clip:'vid/skylight.mp4',
  tables:[['N1',4],['N2',4],['N3',4],['N4',4],['N5',4]],
  views:[
   {img:'img/s-nonsmoking.jpg', label:'Non-smoking room', spots:{N1:[17,58],N2:[46,51],N3:[75,52],N4:[88,57],N5:[93,70]}}
  ]},
 {id:'vip',cls:'zvip',name:'VIP section',sub:'The long table for celebrations', clip:'vid/wheelroom.mp4',
  tables:[['V1',10,'long'],['V2',4,'round'],['V3',4,'round']],
  views:[
   {img:'img/s-vip.jpg', label:'VIP section', spots:{V1:[55,52],V2:[25,57],V3:[78,54]}}
  ]},
 // The Pool Bar side is booked as a whole, for private functions (venue hire), so it has no tables here
 {id:'pool',cls:'zpool',name:'Pool Bar side',sub:'Pool tables, lounge & its own bar: available for private hire', clip:'vid/games.mp4', hire:true,
  tables:[],
  views:[
   {img:'vid/games.jpg', label:'Pool Bar side', spots:{}}
  ]}
];

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R = n => 'R' + n;
const wa = text => 'https://wa.me/' + PHONE_WA + '?text=' + encodeURIComponent(text);
const toast = msg => { const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove('show'),2200); };
const store = { get(k,d){ try{ return JSON.parse(localStorage.getItem('sf_'+k)) ?? d }catch(e){ return d } }, set(k,v){ try{ localStorage.setItem('sf_'+k,JSON.stringify(v)) }catch(e){} } };
const pad = n => String(n).padStart(2,'0');
const toMin = t => { const [h,m]=t.split(':').map(Number); return h*60+m; };
const fmt = m => pad(Math.floor(m/60)%24)+':'+pad(m%60);
// Talk to the Silver Fox API. Throws an error with .status and .message if something goes wrong.
async function api(path, opts={}){
  const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),opts.method?30000:12000);   // online the API can take a few seconds to wake up
  try{
    const r=await fetch(API_BASE+path,{...opts,signal:ctrl.signal,headers:{'Content-Type':'application/json',...(opts.headers||{})}});
    if(!r.ok){ let m=''; try{ const j=await r.json(); m=j.message||j.title||''; }catch(e){} throw Object.assign(new Error(m||('Error '+r.status)),{status:r.status}); }
    return r.status===204 ? null : r.json();
  }finally{ clearTimeout(timer); }
}

$('#yr').textContent = new Date().getFullYear();
// header turns solid after you scroll a little (checked once per frame, and only touched when it changes)
const hdr=$('#hdr'); let hdrSolid=null, hdrTick=false;
const onScroll=()=>{ if(hdrTick) return; hdrTick=true; requestAnimationFrame(()=>{ hdrTick=false; const s=scrollY>40; if(s!==hdrSolid){ hdrSolid=s; hdr.classList.toggle('solid',s); } }); };
addEventListener('scroll',onScroll,{passive:true}); onScroll();

/* ===== Hours & open now ===== */
const closeMin = h => h.close==='late' ? 24*60 : toMin(h.close);
{
  const now=new Date(), day=now.getDay();
  $('#hours').innerHTML = HOURS.map((h,i)=>`<tr class="${i===day?'today':''}"><td>${h.d}</td><td>${h.open} – ${h.close==='late'?'late':h.close}</td></tr>`).join('');
  const h=HOURS[day], m=now.getHours()*60+now.getMinutes();
  const late = (day===0||day===6) && m<120; // just after midnight following a Friday or Saturday
  const open = (m>=toMin(h.open) && m<closeMin(h)) || late;
  $('#openDot').classList.toggle('closed',!open);
  $('#openText').textContent = open ? `Open now · ${h.close==='late'?'until late':'closes '+h.close}` : `Closed now · opens ${m<toMin(h.open)?'today':'tomorrow'} at ${m<toMin(h.open)?h.open:HOURS[(day+1)%7].open}`;
  $('#kitchenPill').textContent = `Kitchen until ${h.kitchen} today`;
}

/* ===== Specials ===== */
$('#specialsList').innerHTML = SPECIALS.length
  ? SPECIALS.map(s=>`<li><span>${esc(s.n)}</span><span class="price">${esc(s.p)}</span></li>`).join('')
  : `<li><span>Our specials change daily. Ask us what's on today!</span></li>`;
$('#askSpecials').href = wa("Hi Silver Fox! What are today's specials?");

/* ===== Menu ===== */
// Starts with the built-in menu from menu.js; replaced by the database menu when the API answers.
const MENU = { food: FOOD, drinks: DRINKS, live: false };
const foodPane=$('#foodPane'), drinksPane=$('#drinksPane'), chips=$('#chips');
// A photo for each menu category (matched by words in the category name)
const MENU_PICS=[
  [/breakfast/i,'img/s-bar-inside.jpg'], [/platter|starter/i,'img/f-platters.jpg'], [/pizza|nacho|little|kid/i,'img/f-pizza.jpg'],
  [/main|sea|burger|grill/i,'img/f-roast.jpg'], [/sweet|dessert/i,'img/p-cheers.jpg'],
  [/cocktail|fox tails|jug|gin|vodka|rum|shot/i,'img/f-cocktail.jpg'], [/tap|cold|cider|brandy|whisky/i,'img/s-bar.jpg']
];
const picFor = name => (MENU_PICS.find(([re])=>re.test(name))||[0,'img/s-bar-inside.jpg'])[1];
let openFood=-1, openDrink=-1;   // which category is open (-1 = none, so the menu stays short)
const accHead=(name,meta,open)=>`<button type="button" class="acchead" aria-expanded="${open}"><span class="accname">${esc(name)}</span><span class="accmeta">${esc(meta)}</span><i class="chev" aria-hidden="true"></i></button>`;
function renderFood(q=''){
  q=q.trim().toLowerCase();
  foodPane.innerHTML = MENU.food.map((cat,ci)=>{
    const items = cat.items.map((it,ii)=>({it,ii})).filter(({it})=>!q || (it.n+' '+(it.d||'')+' '+cat.name).toLowerCase().includes(q));
    if(!items.length) return '';
    const open = q ? true : openFood===ci;
    const from = Math.min(...cat.items.map(it=>it.v?Math.min(...it.v.map(x=>x[1])):it.p));
    return `<div class="cat acc${open?' open':''}" id="cat-${cat.id}" data-acc="${ci}">${accHead(cat.name,`${cat.items.length} ${cat.items.length===1?'dish':'dishes'} · from ${R(from)}`,open)}
      <div class="accbody"><div class="accinner">${cat.note?`<p class="catnote">${esc(cat.note)}</p>`:''}<div class="items">${items.map(({it,ii})=>{
      const price = it.v ? 'from '+R(Math.min(...it.v.map(x=>x[1]))) : R(it.p);
      const sizes = it.v ? `<p class="sizes">${it.v.map(x=>`${esc(x[0])} ${R(x[1])}`).join(' · ')}</p>` : '';
      const choice = it.c ? `<p class="sizes">Choose: ${it.c.map(esc).join(', ')}</p>` : '';
      return `<div class="item"><div class="top"><span>${esc(it.n)}</span><i class="dots"></i><span class="price">${price}</span></div>${it.d?`<p>${esc(it.d)}</p>`:''}${sizes}${choice}</div>`;
    }).join('')}</div></div></div></div>`;
  }).join('') || '<p class="empty">Nothing matches that search. Try “burger” or “pizza”.</p>';
}
function renderDrinks(q=''){
  q=q.trim().toLowerCase();
  drinksPane.innerHTML = MENU.drinks.map((c,ci)=>{
    const its=c.items.filter(x=>!q||(x[0]+' '+c.name).toLowerCase().includes(q));
    if(!its.length) return '';
    const open = q ? true : openDrink===ci;
    return `<div class="cat acc${open?' open':''}" data-dacc="${ci}">${accHead(c.name,`from ${R(Math.min(...c.items.map(x=>x[1])))}`,open)}
      <div class="accbody"><div class="accinner"><div class="dcat">${its.map(x=>`<div class="dl"><span>${esc(x[0])}</span><i class="dots"></i><span class="price">${R(x[1])}</span></div>`).join('')}</div></div></div></div>`;
  }).join('');
}
// Open or close a category (only one open at a time, so the menu stays short)
function toggleAcc(e){
  const head=e.target.closest('.acchead'); if(!head) return;
  const cat=head.closest('.acc');
  if(cat.dataset.acc!==undefined){ const i=+cat.dataset.acc; openFood = openFood===i ? -1 : i; }
  else { const i=+cat.dataset.dacc; openDrink = openDrink===i ? -1 : i; }
  const q=$('#search').value;
  // update in place for a smooth open/close animation
  e.currentTarget.querySelectorAll('.acc').forEach(el=>{
    const i = el.dataset.acc!==undefined ? +el.dataset.acc : +el.dataset.dacc, cur = el.dataset.acc!==undefined ? openFood : openDrink;
    const open = q.trim() ? true : i===cur;
    el.classList.toggle('open',open); el.querySelector('.acchead').setAttribute('aria-expanded',open);
  });
  if(cat.classList.contains('open')) setTimeout(()=>{ const r=cat.getBoundingClientRect(); if(r.top<60||r.bottom>innerHeight) cat.scrollIntoView({behavior:'smooth',block:'start'}); },350);
}
foodPane.addEventListener('click',toggleAcc); drinksPane.addEventListener('click',toggleAcc);
let tab='food';
function renderChips(){
  const list = tab==='food' ? MENU.food.map(c=>[c.id,c.name]) : [];
  chips.innerHTML = list.map(([id,n])=>`<button class="chip" data-jump="${id}">${esc(n)}</button>`).join('');
  chips.hidden = true;   // the categories are now an accordion, so the jump tags are not needed
}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{
  tab=b.dataset.tab;
  document.querySelectorAll('.tab').forEach(x=>x.setAttribute('aria-selected',x===b));
  foodPane.hidden = tab!=='food'; drinksPane.hidden = tab!=='drinks';
  renderChips(); fadeIn(tab==='food'?foodPane:drinksPane); spy();
}));
chips.addEventListener('click',e=>{ const b=e.target.closest('[data-jump]'); if(b){ $('#search').value=''; renderFood(); spy(); document.getElementById('cat-'+b.dataset.jump)?.scrollIntoView({behavior:'smooth'}); }});
$('#search').addEventListener('input',e=>{ renderFood(e.target.value); renderDrinks(e.target.value); fadeIn(foodPane); fadeIn(drinksPane); spy(); });
renderFood(); renderDrinks(); renderChips(); // draw the menu straight away, before anything else can go wrong
// The menu lives in a pop-up. The strip on the page shows the categories as small buttons.
const menuDlg=$('#menuDlg');
function openMenu(which='food', catIndex=-1){
  const t=document.querySelector(`.tab[data-tab="${which}"]`); t && t.click();
  if(which==='food' && catIndex>-1){ openFood=catIndex; $('#search').value=''; renderFood(); }
  if(menuDlg.showModal){ menuDlg.showModal(); } else menuDlg.setAttribute('open','');
  document.documentElement.classList.add('noscroll');
  const body=menuDlg.querySelector('.mdbody');
  if(catIndex>-1) setTimeout(()=>{ const el=document.querySelector(`[data-acc="${catIndex}"]`); el && body.scrollTo({top:el.offsetTop-12,behavior:'smooth'}); },60);
  else body.scrollTop=0;
}
const closeMenu=()=>{ menuDlg.close ? menuDlg.close() : menuDlg.removeAttribute('open'); };
menuDlg.addEventListener('close',()=>document.documentElement.classList.remove('noscroll'));
$('#menuClose').addEventListener('click',closeMenu);
menuDlg.addEventListener('click',e=>{ if(e.target===menuDlg) closeMenu(); });   // click outside the box
function renderMsCats(){
  $('#msCats').innerHTML = MENU.food.map((c,i)=>`<button type="button" class="mscat" data-mcat="${i}">${esc(c.name)}</button>`).join('');
}
$('#msCats').addEventListener('click',e=>{ const b=e.target.closest('[data-mcat]'); if(b) openMenu('food',+b.dataset.mcat); });
document.querySelectorAll('[data-openmenu]').forEach(b=>b.addEventListener('click',()=>openMenu(b.dataset.openmenu)));
renderMsCats();

// time slots every 15 min from opening (or 30 min from now) up to `last`
function slots(dateObj, fromNow, last){
  const h=HOURS[dateObj.getDay()]; let start=toMin(h.open); const end=toMin(h[last]);
  if(fromNow){ const n=new Date(), m=n.getHours()*60+n.getMinutes()+30; start=Math.max(start,Math.ceil(m/15)*15); }
  const out=[]; for(let m=start;m<=end;m+=15) out.push(fmt(m)); return out;
}
function confirmBox(box,title,msg,extra){
  box.innerHTML = `<h3></h3><p></p><pre></pre><div class="acts"><a class="btn" target="_blank" rel="noopener">Send on WhatsApp</a><button type="button" class="btn ghost" data-copy>Copy message</button></div><p class="hint">Prefer to call? Phone us on 067 878 3063.</p>`;
  box.querySelector('h3').textContent=title; box.querySelector('p').textContent=extra; box.querySelector('pre').textContent=msg; box.querySelector('a').href=wa(msg);
  box.querySelector('[data-copy]').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText(msg); toast('Message copied'); }catch(e){ toast('Copy not available here'); } });
  box.classList.add('show'); box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
// A green "done" box with a few lines of text (used when the API saved a booking or order)
function doneBox(box,title,lines){
  box.innerHTML='<h3></h3>'+lines.map(()=>'<p></p>').join('');
  box.querySelector('h3').textContent=title;
  box.querySelectorAll('p').forEach((p,i)=>p.textContent=lines[i]);
  box.classList.add('show'); box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
/* ===== Pool Bar venue hire ===== */
function openHire(){
  const f=$('#hireForm'); f.hidden=false; $('#hireOpen').setAttribute('aria-expanded','true');
  document.getElementById('poolbar').scrollIntoView({behavior:'smooth',block:'start'});
  setTimeout(()=>$('#hOccasion').focus({preventScroll:true}),600);
}
$('#hireOpen').addEventListener('click',()=>{ const f=$('#hireForm'); if(f.hidden) openHire(); else { f.hidden=true; $('#hireOpen').setAttribute('aria-expanded','false'); } });
{ const d=new Date(); d.setDate(d.getDate()+1); $('#hDate').min=d.toISOString().slice(0,10); }
$('#hName').value=store.get('oName',''); $('#hPhone').value=store.get('oPhone','');
$('#hireForm').addEventListener('submit',e=>{
  e.preventDefault();
  const occ=$('#hOccasion').value, date=$('#hDate').value, guests=$('#hGuests').value.trim(),
        name=$('#hName').value.trim(), phone=$('#hPhone').value.trim(), note=$('#hNote').value.trim();
  if(!name||!phone) return toast('Please add your name and number');
  store.set('oName',name); store.set('oPhone',phone);
  const when = date ? new Date(date+'T12:00').toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : 'Not sure yet';
  const msg=`Hi Silver Fox! I'd like to ask about HIRING THE POOL BAR side.\n\nOccasion: ${occ}\nDate: ${when}\nRoughly how many guests: ${guests||'Not sure yet'}\nName: ${name}\nPhone: ${phone}${note?'\nMore info: '+note:''}`;
  confirmBox($('#hConfirm'),'Almost done!',msg,"Tap “Send on WhatsApp” to send your enquiry. Lee & Duncan will get back to you with availability and options.");
});

/* ===== Booking ===== */
let picked=null, booked=new Set();   // booked = table codes already taken on the chosen date
const bDate=$('#bDate'), bTime=$('#bTime'), bSize=$('#bSize');
{ const t=new Date(); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  bDate.min=iso(t); const max=new Date(t); max.setDate(max.getDate()+60); bDate.max=iso(max); bDate.value=iso(t); }
function dateObj(){ const [y,m,d]=bDate.value.split('-').map(Number); return new Date(y,m-1,d); }
function fillTimes(){
  if(!bDate.value) return;
  const d=dateObj(), isToday=d.toDateString()===new Date().toDateString();
  const s=slots(d,isToday,'lastBook'), h=HOURS[d.getDay()], prev=bTime.value;
  bTime.innerHTML = s.length ? s.map(t=>`<option ${t===prev||(!prev&&t==='18:00')?'selected':''}>${t}</option>`).join('') : '<option value="">No more times today</option>';
  $('#bHours').textContent = `${h.d}: open ${h.open} – ${h.close==='late'?'late':h.close} · kitchen until ${h.kitchen}`;
}
/* ----- Table picker: photos with a marker on every table ----- */
let curZone=0, curView=0;
const ALL_TABLES = ZONES.flatMap(z=>z.tables.map(([id,cap,shape])=>({id,cap,shape,zone:z})));
const tableInfo = id => ALL_TABLES.find(t=>t.id===id);
const niceDate = () => dateObj().toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'short'});
// What state is a table in for the chosen date and group size?
function tableState(t){
  const size=+bSize.value||1;
  if(booked.has(t.id)) return 'taken';
  if(t.cap<size && size<=10) return 'small';
  return picked===t.id ? 'sel' : 'free';
}
function renderPlan(){
  const size=+bSize.value||1;
  $('#bSizeHint').textContent = size>10 ? "Big group? We'll join tables for you. Pick a big table, or call us and we'll sort it out." : '';
  if(picked){ const t=tableInfo(picked); if(!t || tableState(t)==='taken' || tableState(t)==='small') picked=null; }

  // simple list (inside "See all tables as a list")
  $('#plan').innerHTML = ZONES.filter(z=>!z.hire).map(z=>`<div class="zone ${z.cls}"><h4>${esc(z.name)} <small>${esc(z.sub)}</small></h4><div class="tables">${z.counter?`<div class="counter">${esc(z.counter)}</div>`:''}${z.tables.map(([id,cap,shape])=>{
      const st=tableState(tableInfo(id));
      const cls=['t',shape||'',cap>=6&&!shape?'w'+cap:'',st==='sel'?'sel':'',st==='taken'?'taken':''].join(' ');
      return `<button type="button" class="${cls}" data-t="${id}" ${st==='taken'||st==='small'?'disabled':''} aria-pressed="${picked===id}" aria-label="Table ${id}, seats ${cap}${st==='taken'?', already booked':''}">${id}<small>${st==='taken'?'Booked':cap+' seats'}</small></button>`;
    }).join('')}</div></div>`).join('');

  renderTabs(); renderScene(); renderTicket(); renderSum();
}
// The area tabs, each with a little photo and how many tables are free
function renderTabs(){
  $('#zoneTabs').innerHTML = ZONES.map((z,i)=>{
    const free=z.tables.filter(([id])=>{ const st=tableState(tableInfo(id)); return st==='free'||st==='sel'; }).length;
    return `<button type="button" role="tab" class="ztab${i===curZone?' on':''}" data-zone="${i}" aria-selected="${i===curZone}">
      <img src="${z.views[0].img}" alt="" loading="lazy"><span><b>${esc(z.name)}</b><small>${z.hire?'Private hire':`${free} of ${z.tables.length} free`}</small></span></button>`;
  }).join('');
}
// The big photo with its markers
let shownImg='';
function renderScene(){
  const z=ZONES[curZone], v=z.views[curView];
  if(shownImg!==v.img){                      // cross-fade to the new photo
    const a=$('#sceneA'), b=$('#sceneB'), on=a.classList.contains('on')?a:b, off=on===a?b:a;
    off.src=v.img; off.alt=`${z.name}: ${v.label}`;
    const swap=()=>{ off.classList.add('on'); on.classList.remove('on'); };
    off.complete ? swap() : off.addEventListener('load',swap,{once:true});
    const ba=$('#bgA'), bb=$('#bgB'), bon=ba.classList.contains('on')?ba:bb, boff=bon===ba?bb:ba;
    const tdef=(typeof TOURS!=='undefined')&&TOURS[z.id], bgName=tdef?tdef.clip.split('/').pop().replace('.mp4','.jpg'):v.img.split('/').pop();
    boff.style.backgroundImage=`url("img/blur/${bgName}")`;   // a tiny pre-blurred copy: smooth and light boff.classList.add('on'); bon.classList.remove('on');
    shownImg=v.img;
  }
  $('#sceneTitle').textContent=z.name; $('#sceneSub').textContent=z.counter?`${z.sub} · ${z.counter}`:z.sub;
  $('#viewNav').hidden = z.views.length<2;
  $('#hireCard').hidden = !z.hire; $('#frame3d').classList.toggle('hirezone',!!z.hire);
  $('#viewLabel').textContent = `${v.label} (${curView+1}/${z.views.length})`;
  $('#spots').innerHTML = Object.entries(v.spots).map(([id,[x,y]])=>{
    const t=tableInfo(id), st=tableState(t);
    return `<button type="button" class="spot ${st}" data-spot="${id}" style="left:${x}%;top:${y}%" aria-label="Table ${id}, ${t.cap} seats, ${st==='taken'?'already booked':st==='small'?'too small for your group':st==='sel'?'your pick':'free'}">
      <i class="ring"></i><span>${id}</span></button>`;
  }).join('');
  if(tipFor) showTip(tipFor,true);
}
// The ticket stub showing the table you picked
function renderTicket(){
  // small version beside the photo (step 2)
  const m=$('#picked2'), tt=picked&&tableInfo(picked);
  if(m){ m.className='ticket mini'+(tt?'':' empty');
    m.innerHTML = tt ? `<div class="tcode">${tt.id}</div><div><b>Table ${tt.id} · ${tt.cap} seats</b><span>${esc(tt.zone.name)}</span></div>`
                     : `<div class="tcode">?</div><div><b>No table chosen</b><span>Or skip, and we'll choose a great spot for you.</span></div>`; }
  const box=$('#picked'), t=picked&&tableInfo(picked);
  if(!t){ box.className='ticket empty'; box.innerHTML='<div class="tcode">?</div><div><b>Any table</b><span>We\'ll choose a great spot for you. <button type="button" class="linkbtn" data-next-t="2">Pick a table</button></span></div>'; box.querySelector('[data-next-t]').addEventListener('click',()=>goStep(2)); return; }
  box.className='ticket';
  box.innerHTML=`<div class="tcode"></div><div><b></b><span></span></div><button type="button" class="tclear" aria-label="Remove this table">×</button>`;
  box.querySelector('.tcode').textContent=t.id;
  box.querySelector('b').textContent=`Table ${t.id} · ${t.cap} seats`;
  box.querySelector('span').textContent=`${t.zone.name} · ${niceDate()} at ${bTime.value||'–'}`;
  box.querySelector('.tclear').addEventListener('click',()=>{ picked=null; renderPlan(); });
  box.querySelector('.tclear').setAttribute('aria-label','Remove this table (any table is fine)');
}
// Choose a table (from the photo or the list), and show it on its photo
function pickTable(id, focusForm){
  const t=tableInfo(id); if(!t) return;
  const st=tableState(t);
  if(st==='taken'){ toast(`Table ${id} is already booked on ${niceDate()}`); return; }
  if(st==='small'){ toast(`Table ${id} seats ${t.cap}. Please pick a bigger table.`); return; }
  picked=id; goToTable(id); renderPlan(); hideTip(true);
  toast(`Table ${id} picked`);
  if(focusForm) $('#toDetails').focus({preventScroll:true});
}
function goToTable(id){
  ZONES.forEach((z,zi)=>z.views.forEach((v,vi)=>{ if(v.spots[id]){ curZone=zi; curView=vi; } }));
}

/* ----- The pop-up card when you hover over or tap a table ----- */
let tipFor=null, tipTimer=0;
function showTip(id, keep){
  const t=tableInfo(id), spot=$(`[data-spot="${id}"]`), tip=$('#tableTip'); if(!t||!spot) return;
  clearTimeout(tipTimer); tipFor=id;
  const st=tableState(t), size=+bSize.value||1;
  const status = st==='taken' ? `Already booked on ${niceDate()}` : st==='small' ? `Seats ${t.cap}, too small for ${size}` : st==='sel' ? 'Your pick' : `Free on ${niceDate()}`;
  tip.className='tip '+st;
  tip.innerHTML=`<div class="tiphead"><span class="tipcode"></span><div><b></b><small></small></div></div><p class="tipstatus"></p>
    <button type="button" class="btn small tipbtn" ${st==='taken'||st==='small'?'disabled':''}></button>`;
  tip.querySelector('.tipcode').textContent=t.id;
  tip.querySelector('b').textContent=`Table ${t.id}`;
  tip.querySelector('small').textContent=`${t.cap} seats · ${t.zone.name}`;
  tip.querySelector('.tipstatus').textContent=status;
  tip.querySelector('.tipbtn').textContent = st==='sel' ? 'Continue with this table →' : st==='free' ? `Choose table ${t.id}` : 'Not available';
  tip.querySelector('.tipbtn').addEventListener('click',()=>{ if(st==='sel'){ hideTip(true); goStep(3); } else pickTable(t.id,true); });
  tip.hidden=false;
  // place the card next to the marker, inside the photo
  const fr=$('#frame3d').getBoundingClientRect(), r=spot.getBoundingClientRect();
  const x=r.left+r.width/2-fr.left, y=r.top-fr.top;
  const w=tip.offsetWidth, h=tip.offsetHeight;
  let left=Math.min(Math.max(8,x-w/2),fr.width-w-8), top=y-h-14;
  if(top<8) top=y+r.height+14;
  tip.style.left=left+'px'; tip.style.top=top+'px';
  if(!keep) tip.classList.add('pop');
}
function hideTip(now){
  clearTimeout(tipTimer);
  const go=()=>{ $('#tableTip').hidden=true; tipFor=null; };
  now ? go() : (tipTimer=setTimeout(go,280));
}
const spots=$('#spots');
spots.addEventListener('pointerover',e=>{ const s=e.target.closest('[data-spot]'); if(s && e.pointerType==='mouse') showTip(s.dataset.spot); });
spots.addEventListener('pointerout',e=>{ const s=e.target.closest('[data-spot]'); if(s && e.pointerType==='mouse' && !s.contains(e.relatedTarget)) hideTip(); });
spots.addEventListener('focusin',e=>{ const s=e.target.closest('[data-spot]'); if(s) showTip(s.dataset.spot); });
spots.addEventListener('click',e=>{
  const s=e.target.closest('[data-spot]'); if(!s) return;
  // mouse: one click books it; touch: first tap shows the card, the card's button books it
  if(e.pointerType==='mouse' || (e.detail && matchMedia('(pointer:fine)').matches)) pickTable(s.dataset.spot,true);
  else showTip(s.dataset.spot);
});
$('#tableTip').addEventListener('pointerenter',()=>clearTimeout(tipTimer));
$('#tableTip').addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse') hideTip(); });
document.addEventListener('click',e=>{ if(tipFor && !e.target.closest('#tableTip,[data-spot]')) hideTip(true); });
addEventListener('keydown',e=>{ if(e.key==='Escape' && tipFor) hideTip(true); });

// switching areas and photos
$('#zoneTabs').addEventListener('click',e=>{ const b=e.target.closest('[data-zone]'); if(!b) return; curZone=+b.dataset.zone; curView=0; hideTip(true); renderPlan(); playZoneVid(); });

/* ----- VIDEO TOUR: each area has a walk-through video that stops at every table.
   At each stop you can book that table, or keep walking to the next one.
   "t" is the second in the video where it stops; each table is [left %, top %] on that frame.
   To fix a table number or move a marker, change it here. ----- */
const TOURS = {
  out: { clip:'vid/canopy.mp4', stops:[
    {t:3.5,  tables:{O1:[68,58], O2:[36,44]}},
    {t:6.5,  tables:{O3:[60,53]}},
    {t:11.5, tables:{O4:[35,52]}},          // the table by the grass (it shows up 3 times in the video, so it's one stop)
    {t:15.5, tables:{O5:[48,50], O6:[75,57]}},
    {t:23.5, tables:{O7:[28,60]}} ]},       // O8 and O9 aren't clearly in the video: they can be booked from the list
  bar: { clip:'vid/bar.mp4', stops:[
    {t:3.8,  tables:{B1:[45,62]}},
    {t:6.8,  tables:{B2:[52,53], B3:[85,51]}},
    {t:10.5, tables:{B4:[50,57]}} ]},
  ns:  { clip:'vid/skylight.mp4', stops:[
    {t:1.3,  tables:{N1:[55,53]}},
    {t:4.3,  tables:{N2:[42,52]}},
    {t:5.7,  tables:{N3:[70,55]}},
    {t:7.3,  tables:{N4:[30,57], N5:[75,57]}} ]},
  vip: { clip:'vid/wheelroom.mp4', stops:[
    {t:1.2,  tables:{V2:[35,55]}},
    {t:3.0,  tables:{V3:[45,52]}},
    {t:6.0,  tables:{V1:[55,66]}} ]},
  // The Pool Bar side is hired as a whole, so its stops show the highlights instead of tables
  pool:{ clip:'vid/games.mp4', hire:true, stops:[
    {t:1.0,  spot:'Its own entrance', at:[50,45], note:'The Pool Bar side has a separate entrance, so your party has the space to itself.'},
    {t:6.2,  spot:'The lounge corner', at:[48,72], note:'Couches and wicker chairs: a chilled corner for your guests.'},
    {t:12.5, spot:'Pool on the covered patio', at:[62,64], note:'Rack them up. Great for a friendly tournament.'},
    {t:17.5, spot:'Patio seating', at:[58,60], note:'Tables and chairs under cover, with its own bar close by.'} ]}
};
const tVid=$('#tourVid'), tMarks=$('#tourMarks'), tCard=$('#tourCard'), tBar=$('#tourBar');
const lessMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
let tour=null;   // {zone, def, next (index of the next stop), at (index of the stop we're paused on)}

function startTour(fromStart){
  const z=ZONES[curZone], def=TOURS[z.id];
  if(!def) return;
  if(tour && tour.zone===z.id && !fromStart) return;   // already showing this area
  tour={zone:z.id, def, next:0, at:-1, ended:false};
  tMarks.innerHTML=''; tCard.hidden=true;
  $('#tourCap').textContent = z.hire ? `Walking through: ${z.name}` : `Walking through: ${z.name}`;
  tVid.poster=def.clip.replace('.mp4','.jpg'); tVid.src=def.clip; tVid.currentTime=0;
  // little ticks on the progress bar, one per stop (tap to jump)
  tBar.querySelectorAll('.tick').forEach(x=>x.remove());
  tVid.addEventListener('loadedmetadata',()=>{
    def.stops.forEach((st,i)=>{ const b=document.createElement('button'); b.type='button'; b.className='tick'; b.dataset.stop=i;
      b.style.left=(st.t/tVid.duration*100)+'%'; b.setAttribute('aria-label',`Jump to stop ${i+1}`); tBar.appendChild(b); });
  },{once:true});
  if(lessMotion){ tVid.addEventListener('loadeddata',()=>jumpToStop(0),{once:true}); tVid.load(); }
  else playTour();
}
function playTour(){
  tCard.hidden=true; tMarks.innerHTML=''; tour.at=-1;
  const p=tVid.play(); if(p) p.catch(()=>{ $('#tourPlay').textContent='▶'; });
  $('#tourPlay').textContent='❚❚'; $('#tourPlay').setAttribute('aria-label','Pause');
  requestAnimationFrame(watchTour);
}
// Watch the video and stop exactly at the next table
function watchTour(){
  if(!tour || tVid.paused) return;
  const st=tour.def.stops[tour.next];
  $('#tourProg').style.transform=`scaleX(${tVid.duration?tVid.currentTime/tVid.duration:0})`;
  if(st && tVid.currentTime >= st.t-0.04){ tVid.pause(); tVid.currentTime=st.t; showStop(tour.next); return; }
  requestAnimationFrame(watchTour);
}
function jumpToStop(i){
  if(!tour) return; tVid.pause();
  const st=tour.def.stops[i]; tVid.currentTime=st.t;
  $('#tourProg').style.transform=`scaleX(${tVid.duration?st.t/tVid.duration:0})`;
  showStop(i);
}
const stateWord = st => st==='taken'?'Already booked':st==='small'?'Too small for your group':st==='sel'?'Your table':'Free';
function showStop(i){
  tour.at=i; tour.next=i+1;
  const st=tour.def.stops[i], n=tour.def.stops.length;
  $('#tourPlay').textContent='▶'; $('#tourPlay').setAttribute('aria-label','Keep walking');
  tBar.querySelectorAll('.tick').forEach((t,k)=>t.classList.toggle('done',k<=i));
  if(st.spot){   // Pool Bar highlight
    tMarks.innerHTML=`<span class="tmark spot" style="left:${st.at[0]}%;top:${st.at[1]}%"><i></i></span>`;
    tCard.innerHTML=`<small>${i+1} of ${n}</small><b>${esc(st.spot)}</b><p>${esc(st.note)}</p>
      <div class="tcbtns"><button type="button" class="btn" data-hire>Ask about hiring it</button><button type="button" class="btn ghost" data-walk>${i+1<n?'Keep walking →':'Finish the tour'}</button></div>`;
  } else {
    const ids=Object.keys(st.tables);
    tMarks.innerHTML=ids.map(id=>{ const t=tableInfo(id), s=tableState(t), [x,y]=st.tables[id];
      return `<button type="button" class="tmark ${s}" data-book="${id}" style="left:${x}%;top:${y}%" aria-label="Table ${id}, ${t.cap} seats, ${stateWord(s)}"><i></i><span>${id}</span></button>`; }).join('');
    const rows=ids.map(id=>{ const t=tableInfo(id), s=tableState(t);
      const btn = s==='sel' ? `<span class="ok">✓ Your table</span>`
                : s==='free' ? `<button type="button" class="btn small" data-book="${id}">Book ${ids.length>1?id:'this table'}</button>`
                : `<span class="no">${stateWord(s)}</span>`;
      return `<div class="tcrow"><span class="tcode2">${id}</span><span class="tcinfo"><b>Table ${id}</b><small>${t.cap} seats</small></span>${btn}</div>`; }).join('');
    const mine = picked && ids.includes(picked);
    tCard.innerHTML=`<small>Stop ${i+1} of ${n} · ${esc(ZONES[curZone].name)}</small>${rows}
      <div class="tcbtns">${mine?`<button type="button" class="btn" data-go3>Continue with table ${picked} →</button>`:''}
      <button type="button" class="btn ghost" data-walk>${i+1<n?'Keep walking →':'Finish this area'}</button></div>`;
  }
  // if a table sits low in the picture, put the card at the top so it doesn't cover it
  const ys = st.spot ? [st.at[1]] : Object.values(st.tables).map(v=>v[1]);
  tCard.classList.toggle('cardtop', Math.max(...ys) > 56);
  tCard.hidden=false;
}
function endTour(){
  const zi=curZone, nextZi=(zi+1)%ZONES.length, nz=ZONES[nextZi];
  tMarks.innerHTML='';
  tCard.innerHTML=`<small>That's the ${esc(ZONES[zi].name)}</small><b>${picked?`Table ${picked} is waiting for you`:'Seen something you like?'}</b>
    <div class="tcbtns col">${picked?`<button type="button" class="btn" data-go3>Continue with table ${picked} →</button>`:''}
    <button type="button" class="btn ${picked?'ghost':''}" data-zone-next="${nextZi}">Walk through the ${esc(nz.name)} →</button>
    <button type="button" class="btn ghost" data-again>Watch again</button></div>`;
  tCard.classList.remove('cardtop'); tCard.hidden=false; $('#tourPlay').textContent='↺';
}
tVid.addEventListener('ended',()=>{ if(tour){ tour.ended=true; endTour(); } });
tCard.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.book){ pickTable(b.dataset.book); showStop(tour.at); }
  else if(b.hasAttribute('data-walk')){ if(tour.next>=tour.def.stops.length && tVid.duration-tVid.currentTime<.3) endTour(); else playTour(); }
  else if(b.hasAttribute('data-go3')) goStep(3);
  else if(b.hasAttribute('data-hire')) openHire();
  else if(b.hasAttribute('data-again')) { tVid.currentTime=0; tour.next=0; playTour(); }
  else if(b.dataset.zoneNext){ curZone=+b.dataset.zoneNext; curView=0; renderPlan(); startTour(); }
});
tMarks.addEventListener('click',e=>{ const b=e.target.closest('[data-book]'); if(!b) return; const s=tableState(tableInfo(b.dataset.book)); if(s==='free'){ pickTable(b.dataset.book); showStop(tour.at); } else toast(`Table ${b.dataset.book}: ${stateWord(s).toLowerCase()}`); });
tBar.addEventListener('click',e=>{ const b=e.target.closest('.tick'); if(b) jumpToStop(+b.dataset.stop); });
$('#tourPlay').addEventListener('click',()=>{
  if(!tour) return startTour();
  if(tour.ended){ tour.ended=false; tVid.currentTime=0; tour.next=0; return playTour(); }
  if(tVid.paused) playTour(); else { tVid.pause(); $('#tourPlay').textContent='▶'; }
});
// Photo view (the old photo with markers) as an option
// (photo view removed: the tour is the way to pick a table)
$('#toTour').addEventListener('click',()=>{ $('.bk2grid').classList.remove('photomode'); startTour(true); });
// the old names, used elsewhere: opening an area starts its tour
function playZoneVid(){ if(!$('.bk2grid').classList.contains('photomode')) startTour(); }
function endZoneVid(){ tVid.pause(); }
$('#hireGo').addEventListener('click',()=>openHire());
$('#viewPrev').addEventListener('click',()=>{ const n=ZONES[curZone].views.length; curView=(curView-1+n)%n; hideTip(true); renderScene(); });
$('#viewNext').addEventListener('click',()=>{ const n=ZONES[curZone].views.length; curView=(curView+1)%n; hideTip(true); renderScene(); });
// the list of tables works too
$('#plan').addEventListener('click',e=>{ const b=e.target.closest('[data-t]'); if(!b||b.disabled) return; if(picked===b.dataset.t){ picked=null; renderPlan(); } else pickTable(b.dataset.t,false); });
// guests + / − buttons
$('#sizeDown').addEventListener('click',()=>{ bSize.value=Math.max(1,(+bSize.value||1)-1); renderPlan(); });
$('#sizeUp').addEventListener('click',()=>{ bSize.value=Math.min(40,(+bSize.value||1)+1); renderPlan(); });
bTime.addEventListener('change',renderTicket);
// the photo leans gently towards the mouse
if(matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
  const f=$('#frame3d');
  $('#scene').addEventListener('pointermove',e=>{ const r=f.getBoundingClientRect(); const px=(e.clientX-r.left)/r.width-.5, py=(e.clientY-r.top)/r.height-.5;
    f.style.transform=`perspective(1400px) rotateY(${px*4}deg) rotateX(${-py*4}deg)`; });
  $('#scene').addEventListener('pointerleave',()=>{ f.style.transform=''; });
}
bDate.addEventListener('change',()=>{ fillTimes(); loadAvailability(); });
// Ask the API which tables are already booked on the chosen date
async function loadAvailability(){
  if(!API_BASE || !bDate.value) return;
  try{
    const res=await api('/api/tables/availability?date='+encodeURIComponent(bDate.value));
    booked=new Set(res.bookedTables||[]);
  }catch(e){ booked=new Set(); }
  renderPlan();
} bSize.addEventListener('input',renderPlan);
$('#bName').value=store.get('oName',''); $('#bPhone').value=store.get('oPhone','');
$('#bookForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(bkStep<3) return goStep(bkStep+1);
  const name=$('#bName').value.trim(), phone=$('#bPhone').value.trim(), size=+bSize.value;
  if(!bDate.value||!bTime.value) return toast('Please choose a date and time');
  if(!size||size<1) return toast('How many guests are coming?');
  if(!name||!phone) return toast('Please add your name and number');
  store.set('oName',name); store.set('oPhone',phone);
  sendBooking(name,phone,size);
});
async function sendBooking(name,phone,size){
  const note=$('#bNote').value.trim();
  // 1. Save the booking in the database (if the API is running)
  if(API_BASE){
    const btn=$('#bookForm button[type=submit]'); btn.disabled=true; btn.textContent='Booking your table…';
    try{
      const res=await api('/api/bookings',{method:'POST',body:JSON.stringify({
        date:bDate.value, time:bTime.value, guests:size, tableCode:picked, name, phone, note
      })});
      const when=dateObj().toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long'});
      doneBox($('#bConfirm'),`Booking ${res.reference} received!`,[
        `Thanks ${name}! We've got you down for ${res.guests} on ${when} at ${res.time}${res.tableCode?`, table ${res.tableCode}`:''}.`,
        "We'll confirm on WhatsApp or by phone. We hold your table for 45 minutes after your arrival time.",
        'Need to change it? Call or WhatsApp us on 067 878 3063.'
      ]);
      $('#bNote').value=''; picked=null; loadAvailability(); bkDone=true;
      return;
    }catch(err){
      if(err.status===409){ toast(err.message||'That table is already booked'); loadAvailability(); return; }
      if(err.status && err.status<500){ toast(err.message||'Please check your booking details'); return; }
      // The API is down: carry on with WhatsApp below
    }finally{ btn.disabled=false; btn.textContent='Request booking'; }
  }
  // 2. Fallback: send the booking on WhatsApp
  const d=dateObj().toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long'});
  const z=picked && ZONES.find(z=>z.tables.some(t=>t[0]===picked));
  const msg=`Hi Silver Fox! I'd like to book a table.\n\nDate: ${d}\nArriving: ${bTime.value}\nGuests: ${size}\nTable: ${picked?picked+' ('+z.name+')':'No preference'}\nName: ${name}\nPhone: ${phone}${note?'\nNote: '+note:''}`;
  confirmBox($('#bConfirm'),'Nearly there!',msg,"Tap “Send on WhatsApp” to send your booking to us. We'll confirm your table and hold it for 45 minutes after your arrival time.");
}

/* ----- The 3 booking steps: 1 When, 2 Table, 3 Details ----- */
let bkStep=1, bkDone=false;
const longDate = () => dateObj().toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'short'});
function goStep(n, quiet){
  // check step 1 before moving on
  if(n>1){
    if(!bDate.value) { toast('Please choose a day'); n=1; }
    else if(!bTime.value) { toast('Sorry, no more booking times on that day. Please pick another day.'); n=1; }
    else if(!(+bSize.value>=1)) { toast('How many people are coming?'); n=1; }
  }
  if(bkDone && n<3){ bkDone=false; $('#bConfirm').innerHTML=''; }
  bkStep=n; hideTip(true);
  document.querySelectorAll('.bkstep').forEach(el=>el.hidden = +el.dataset.step!==n);
  document.querySelectorAll('#bkProg li').forEach((li,i)=>{
    li.className = i+1<n ? 'done' : i+1===n ? 'on' : '';
    li.querySelector('button').disabled = i+1>n;   // you can only go back, not skip ahead
  });
  if(n===2){ renderPlan(); setTimeout(()=>playZoneVid(),350); } else endZoneVid(true);
  if(n===3){ renderTicket(); setTimeout(()=>{ const f=!$('#bName').value?$('#bName'):!$('#bPhone').value?$('#bPhone'):null; f&&f.focus({preventScroll:true}); },50); }
  renderSum();
  const top=$('#bkProg').getBoundingClientRect().top;
  if(!quiet && (top<60 || top>innerHeight*.6)) $('#bkProg').scrollIntoView({behavior:'smooth',block:'start'});
}
// The little summary bar: Mon 7 Dec · 18:00 · 4 people · Table O2
function renderSum(){
  const size=+bSize.value||1, t=picked&&tableInfo(picked);
  const chip=(label,val,step)=>`<button type="button" class="sumchip" data-go="${step}" ${bkStep<step?'disabled':''}><small>${label}</small>${esc(val)}</button>`;
  $('#bkSum').innerHTML = bkStep===1 ? '' :
    chip('Day', bDate.value?longDate():'–',1) + chip('Time', bTime.value||'–',1) +
    chip('Guests', size+(size===1?' person':' people'),1) +
    (bkStep>=3 ? chip('Table', t?`${t.id} · ${t.zone.name}`:'Any table',2) : '');
  $('#bkSum').hidden = bkStep===1;
  const btn=$('#toDetails');
  if(btn) btn.textContent = t ? `Continue with table ${t.id} →` : 'Any table is fine →';
}
// Quick day buttons for the next 7 days
function renderDays(){
  const box=$('#dayChips'), today=new Date(); today.setHours(0,0,0,0);
  const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  let html='';
  for(let i=0;i<7;i++){
    const d=new Date(today); d.setDate(d.getDate()+i);
    const name = i===0?'Today':i===1?'Tomorrow':d.toLocaleDateString('en-ZA',{weekday:'short'});
    const on = bDate.value===iso(d);
    html+=`<button type="button" class="daychip${on?' on':''}" role="radio" aria-checked="${on}" data-day="${iso(d)}"><b>${name}</b><small>${d.getDate()} ${d.toLocaleDateString('en-ZA',{month:'short'})}</small></button>`;
  }
  box.innerHTML=html;
}
$('#dayChips').addEventListener('click',e=>{
  const b=e.target.closest('[data-day]'); if(!b) return;
  bDate.value=b.dataset.day; renderDays(); fillTimes(); loadAvailability(); renderPlan();
});
bDate.addEventListener('change',renderDays);
document.querySelectorAll('[data-next]').forEach(b=>b.addEventListener('click',()=>goStep(+b.dataset.next)));
$('#bkProg').addEventListener('click',e=>{ const b=e.target.closest('[data-go]'); if(b && !b.disabled) goStep(+b.dataset.go); });
$('#bkSum').addEventListener('click',e=>{ const b=e.target.closest('[data-go]'); if(b) goStep(+b.dataset.go); });
renderDays(); goStep(1,true);

/* ===== Bar theme features ===== */

// 1. Greeting that changes with the time of day
function greeting(){
  const now=new Date(), h=now.getHours(), day=now.getDay();
  let g = h<12 ? 'Good morning' : h<17 ? 'Good afternoon' : 'Good evening';
  if(day===5 && h>=12) g='Happy Friday';
  if(day===6) g='Happy Saturday';
  $('#greet').textContent = g + '! Welcome to';
}

// 2. Scrolling "what's on" ticker (edit the lines in TICKER to change it)
const TICKER = [
  () => `Kitchen open until ${HOURS[new Date().getDay()].kitchen} today`,
  () => 'Ice-cold draught on tap',
  () => 'Brandy specials every day',
  () => 'Big games on the big screens',
  () => 'Live music & theme nights',
  () => 'Book your table online, no deposit needed',
  () => 'Little Foxes eat for R55'
];
function buildTicker(){
  const once = TICKER.map(f=>`<span>${esc(f())}</span>`).join('');
  $('#ticker').innerHTML = once + once; // doubled so the loop is seamless
}

// 3. Lights: big festoon bulbs (class "lights") or tiny fairy lights (class "lights fairy")
// The string lights are plain SVG with a soft gradient glow (no heavy filters),
// and they only twinkle while they're on screen, so scrolling stays smooth.
let lightsIO=null;
function drawLights(){
  if(!lightsIO && 'IntersectionObserver' in window)
    lightsIO=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('on',e.isIntersecting)));
  document.querySelectorAll('.lights').forEach((box,bi)=>{
    const fairy=box.classList.contains('fairy');
    const W=box.clientWidth||1200, H=70, swags=Math.max(2,Math.round(W/(fairy?260:420))), sw=W/swags, dip=fairy?40:62;
    let path='M0 8', bulbs='';
    for(let i=0;i<swags;i++){
      const x0=i*sw, x1=x0+sw;
      path+=` Q ${x0+sw/2} ${dip} ${x1} 8`;
      const n = fairy ? Math.round(sw/22) : 6;
      for(let k=1;k<n;k++){
        const t=k/n, x=x0+sw*t, y=(1-t)*(1-t)*8+2*(1-t)*t*dip+t*t*8;
        const delay=((i*7+k*3)%11)*0.37, dur=fairy?(1.6+((k*5+i)%5)*0.5):3.2;
        if(fairy) bulbs+=`<g class="fbulb" style="animation-delay:${delay}s;animation-duration:${dur}s"><circle cx="${x}" cy="${y+3}" r="8" fill="url(#lg${bi})"/><circle cx="${x}" cy="${y+3}" r="2.2" fill="#fff1c4"/></g>`;
        else bulbs+=`<line x1="${x}" y1="${y}" x2="${x}" y2="${y+7}" stroke="#2a2420" stroke-width="2"/><g class="bulb" style="animation-delay:${delay}s"><circle cx="${x}" cy="${y+12}" r="16" fill="url(#lg${bi})"/><circle cx="${x}" cy="${y+12}" r="4.5" fill="#ffd48a"/></g>`;
      }
    }
    box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><radialGradient id="lg${bi}"><stop offset="0" stop-color="#ffbe64" stop-opacity=".75"/><stop offset=".45" stop-color="#ff9a3c" stop-opacity=".28"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs><path d="${path}" fill="none" stroke="${fairy?'#6b5a45':'#2a2420'}" stroke-width="${fairy?1:2}"/>${bulbs}</svg>`;
    if(lightsIO) lightsIO.observe(box); else box.classList.add('on');
  });
}

// 4. "Let the Fox pick": a random dish from the menu
function foxPick(){
  const cats=MENU.food.filter(c=>!/extra/i.test(c.name));
  const cat=cats[Math.floor(Math.random()*cats.length)];
  const it=cat.items[Math.floor(Math.random()*cat.items.length)];
  const price = it.v ? it.v[0][1] : it.p;
  const label = it.n + (it.v ? ' ('+it.v[0][0]+')' : '');
  const out=$('#pickOut');
  out.innerHTML = `<span>The Fox says…</span><b></b><span class="desc"></span><span class="price">${R(price)}</span>`;
  out.querySelector('b').textContent = label;
  out.querySelector('.desc').textContent = it.d || cat.name;
}
$('#foxPick').addEventListener('click',foxPick);

// 5. Tap a gallery photo to see it big
const figs=[...document.querySelectorAll('.bento figure')]; let lbI=0;
function showLb(i){
  lbI=(i+figs.length)%figs.length; const f=figs[lbI], img=f.querySelector('img');
  $('#lbImg').src=img.src; $('#lbImg').alt=img.alt; $('#lbCap').textContent=f.querySelector('figcaption')?.textContent||'';
  $('#lb').hidden=false; $('#lbClose').focus();
}
const hideLb=()=>{ $('#lb').hidden=true; };
figs.forEach((f,i)=>{ f.tabIndex=0; f.addEventListener('click',()=>showLb(i)); f.addEventListener('keydown',e=>{ if(e.key==='Enter') showLb(i); }); });
$('#lbClose').addEventListener('click',hideLb);
$('#lbPrev').addEventListener('click',()=>showLb(lbI-1));
$('#lbNext').addEventListener('click',()=>showLb(lbI+1));
$('#lb').addEventListener('click',e=>{ if(e.target.id==='lb') hideLb(); });
addEventListener('keydown',e=>{ if($('#lb').hidden) return; if(e.key==='Escape') hideLb(); if(e.key==='ArrowLeft') showLb(lbI-1); if(e.key==='ArrowRight') showLb(lbI+1); });

// 7. Sections fade up as they scroll into view
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }),{threshold:0,rootMargin:'0px 0px -8% 0px'});
  document.querySelectorAll('section:not(.hero) > .wrap').forEach(w=>{ w.classList.add('reveal'); io.observe(w); });
}

// 8. Smooth fade when the menu changes (tabs and search)
function fadeIn(el){ el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade'); }

// 9. Menu "you are here": highlights the category tag for the part of the menu you're looking at
let spyIO;
function spy(){
  if(!('IntersectionObserver' in window)) return;
  spyIO && spyIO.disconnect();
  spyIO=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting) return;
    const id=e.target.id.replace('cat-','');
    chips.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c.dataset.jump===id));
    const on=chips.querySelector('.chip.on'); if(on) chips.scrollTo({left:on.offsetLeft-chips.clientWidth/2+on.clientWidth/2,behavior:'smooth'});
  }),{rootMargin:'-140px 0px -60% 0px'});
  document.querySelectorAll('#foodPane .cat').forEach(c=>spyIO.observe(c));
}

// 10. Light / dark mode ("Lights on" / "Lights off"), remembered for next time
function setMode(m){
  document.documentElement.dataset.mode=m;
  try{ localStorage.setItem('sf_mode',m); }catch(e){}
  $('#modeTxt').textContent = m==='dark' ? 'Lights on' : 'Lights off';
  $('#modeBtn').setAttribute('aria-label', m==='dark' ? 'Switch to light mode' : 'Switch to dark mode');
}
$('#modeBtn').addEventListener('click',()=>setMode(document.documentElement.dataset.mode==='dark'?'light':'dark'));
setMode(document.documentElement.dataset.mode||'dark');

// 11. Warm yellow glow that follows the mouse, and cards that tilt and light up under it
if(matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
  const glow=$('#cursorGlow'); let gx=-500, gy=-500, raf=0;
  document.body.classList.add('has-glow');
  addEventListener('pointermove',e=>{
    gx=e.clientX; gy=e.clientY;
    if(!raf) raf=requestAnimationFrame(()=>{ glow.style.transform=`translate(${gx}px,${gy}px)`; raf=0; });
  },{passive:true});
  document.addEventListener('pointerleave',()=>{ glow.style.transform='translate(-500px,-500px)'; });

  document.querySelectorAll('.feat,.zone,.panel:not(.bookpanel),.bento figure,.review,.dcat,.visit .wrap').forEach(el=>el.classList.add('tilt'));
  let cur=null;
  const reset=el=>{ el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  document.addEventListener('pointermove',e=>{
    const el=e.target.closest('.tilt');
    if(cur && cur!==el) reset(cur);
    cur=el; if(!el) return;
    const r=el.getBoundingClientRect(), px=(e.clientX-r.left)/r.width, py=(e.clientY-r.top)/r.height;
    const big = r.width>500 ? 0.35 : 1;  // big boxes tilt less
    el.style.setProperty('--mx',(px*100)+'%'); el.style.setProperty('--my',(py*100)+'%');
    el.style.setProperty('--rx',((0.5-py)*6*big)+'deg'); el.style.setProperty('--ry',((px-0.5)*6*big)+'deg');
  },{passive:true});
}

// 12. Load the menu and today's specials from the database (if the API is running)
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
async function loadFromApi(){
  if(!API_BASE) return;
  try{
    const cats=await api('/api/menu');
    const food=[], drinks=[];
    cats.forEach(c=>{
      if(c.menuType==='Food'){
        food.push({id:slug(c.name), name:c.name, note:c.description||'', items:c.items.map(i=>{
          const sizes=i.options.filter(o=>o.type==='Size'), choices=i.options.filter(o=>o.type==='Choice');
          const it={id:i.id, n:i.name, d:i.description||''};
          if(sizes.length) it.v=sizes.map(o=>[o.label,o.price,o.id]); else it.p=i.price;
          if(choices.length) it.c=choices.map(o=>o.label);
          return it;
        })});
      } else {
        drinks.push({name:c.name, items:c.items.map(i=>[i.name,i.price])});
      }
    });
    if(food.length){
      MENU.food=food; MENU.drinks=drinks; MENU.live=true; renderMsCats();
      renderFood($('#search').value); renderDrinks($('#search').value); renderChips(); spy();
    }
  }catch(e){ console.info('Silver Fox API not reachable, using the built-in menu.'); return; }

  try{
    const specials=await api('/api/specials/today');
    if(specials.length){
      $('#specialsList').innerHTML = specials.map(s=>`<li><span>${esc(s.title)}${s.description?`<br><small>${esc(s.description)}</small>`:''}</span><span class="price">${esc(s.priceText||'')}</span></li>`).join('');
    }
  }catch(e){}
  loadAvailability();
}

// 13. The entrance: real video of walking in the front door, played as you scroll
{
  const entry=$('#entry'), win=$('#walkWin'), cv=$('#walkCv'), bg=$('#walkBg'), tag=$('#walkTag'),
        shade=$('#shade'), outcopy=$('#outcopy'), incopy=$('#incopy'), skip=$('#skipIntro');
  const ctx=cv.getContext('2d'), bctx=bg.getContext('2d');
  // Sharp 720p frames on bigger screens, a lighter 540p set on phones
  const FRAMES=110, DIR=(innerWidth>=900 ? 'img/walk' : 'img/walk-m');
  const SRC=i=>`${DIR}/w${String(i).padStart(3,'0')}.webp`;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const ease=t=>t*t*(3-2*t);
  const between=(p,a,b)=>ease(clamp((p-a)/(b-a)));
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wide=matchMedia('(min-width:900px) and (min-aspect-ratio:1/1)');

  // Load the frames: a rough pass first (every 8th), then fill in the gaps.
  // Each frame is kept as its small compressed file (blob); frames near the current one are
  // decoded in the background into ready-to-draw bitmaps, so scrolling never waits for a decode.
  const blobs=new Array(FRAMES), ready=new Array(FRAMES).fill(false);
  const order=[]; [8,4,2,1].forEach(step=>{ for(let i=0;i<FRAMES;i+=step) if(!order.includes(i)) order.push(i); });
  if(!order.includes(FRAMES-1)) order.splice(1,0,FRAMES-1);
  let next=0, loading=0;
  const canBitmap = 'createImageBitmap' in window;
  function loadMore(){
    while(loading<6 && next<order.length){
      const i=order[next++]; loading++;
      fetch(SRC(i)).then(r=>r.ok?r.blob():Promise.reject()).then(bl=>{
        blobs[i]=bl; ready[i]=true; loading--;
        if(Math.abs(i-want)<=NEAR || shown<0) warm();
        loadMore();
      }).catch(()=>{ loading--; loadMore(); });
    }
  }
  loadMore();   // start downloading the frames
  // Size the canvas to the screen (sharp on retina, but not more than 2x)
  function size(){
    const dpr=Math.min(devicePixelRatio||1,2), r=cv.getBoundingClientRect();
    cv.width=Math.round(r.width*dpr); cv.height=Math.round(r.height*dpr); shown=-1; draw();
  }
  // Decoded copies (ImageBitmaps) of the frames near the current one. Drawing a decoded frame is
  // instant; drawing a not-yet-decoded image makes the browser stop and decode it mid-scroll (= lag).
  const bmp=new Map(), NEAR=14;
  // fallback for old browsers without createImageBitmap: decode with an <img>
  const toBitmap = bl => canBitmap ? createImageBitmap(bl) : new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=URL.createObjectURL(bl); });
  function warm(){
    for(let d=0; d<=NEAR; d++) for(const i of [want+d, want-d]){
      if(i<0||i>=FRAMES||!ready[i]||bmp.has(i)) continue;
      bmp.set(i,null);   // reserved while decoding
      toBitmap(blobs[i]).then(b=>{ bmp.set(i,b); if(shown<0 || Math.abs(i-want)<Math.abs(shown-want)) draw(); }).catch(()=>bmp.delete(i));
    }
    // free the ones far away, to keep memory low on phones
    for(const [i,b] of bmp) if(Math.abs(i-want)>NEAR*2){ if(b&&b.close) b.close(); bmp.delete(i); }
  }
  // Draw the nearest frame that is ready, cropped to fill like object-fit:cover
  let want=0, shown=-1, bgTick=0;
  function draw(){
    // the nearest frame that's already decoded (never waits)
    let i=-1;
    for(let d=0; d<=NEAR*2 && i<0; d++){ for(const j of [want-d, want+d]) if(bmp.get(j)){ i=j; break; } }
    const src = i>-1 ? bmp.get(i) : null;
    if(!src || i===shown) return;
    shown=i; const sw=src.width||src.naturalWidth, sh=src.height||src.naturalHeight, W=cv.width, H=cv.height, k=Math.max(W/sw,H/sh);
    ctx.drawImage(src,(W-sw*k)/2,(H-sh*k)/2,sw*k,sh*k);
    if(++bgTick%4===0) bctx.drawImage(src,0,0,bg.width,bg.height);   // the soft background only needs the odd update
  }

  let ticking=false, lastP=-1;
  function frame(){
    ticking=false;
    const r=entry.getBoundingClientRect(), total=r.height-innerHeight;
    const p=still?1:clamp(-r.top/total), big=wide.matches;
    if(p===lastP) return;          // nothing changed (e.g. you're further down the page): skip all the work
    lastP=p;
    const nw=Math.round(between(p,0,.72)*(FRAMES-1));
    if(nw!==want){ want=nw; warm(); draw(); }
    const label = want<36 ? 'Outside, 6 Pine Road' : want<70 ? 'Through the front door' : 'Inside, at the bar';
    if(tag.textContent!==label) tag.textContent=label;   // only touch the text when it changes
    // the little rail: Street, Front door, The bar
    const walkP=between(p,0,.72);
    rail.style.setProperty('--fill',walkP.toFixed(3));
    railBtns.forEach((b,i)=>b.classList.toggle('on', walkP >= +b.dataset.at - .02));
    rail.style.opacity = 1-between(p,.64,.72); rail.style.pointerEvents = p>.7?'none':'auto';
    // text: on a phone the opening line leaves quickly so you can see the walk-in
    const outEnd = big ? .62 : .2;
    outcopy.style.opacity=1-between(p,outEnd-.18,outEnd);
    outcopy.style.transform=`translateY(${-40*between(p,outEnd-.18,outEnd)}px)`;
    shade.style.opacity = big ? 0 : between(p,.68,.86)*.62;
    const t=between(p,.72,.9);
    incopy.style.opacity=t; incopy.style.transform=`translateY(${(1-t)*30}px)`;
    incopy.classList.toggle('live',t>.5);
    tag.style.opacity=1-between(p,.7,.8);
    skip.style.opacity=p>.6?0:1; skip.style.pointerEvents=p>.6?'none':'auto';
  }
  const onScroll=()=>{ if(!ticking){ ticking=true; requestAnimationFrame(frame); } };
  addEventListener('scroll',onScroll,{passive:true});
  let rt; addEventListener('resize',()=>{ clearTimeout(rt); rt=setTimeout(()=>{ size(); lastP=-1; frame(); },120); });
  skip.addEventListener('click',()=>{ const r=entry.getBoundingClientRect(); scrollTo({top:scrollY+r.top+r.height-innerHeight,behavior:'smooth'}); });
  // tap a point on the rail to jump there in the walk-in
  const rail=$('#walkRail'), railBtns=[...rail.querySelectorAll('button')];
  rail.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    const r=entry.getBoundingClientRect(), total=r.height-innerHeight;
    // invert the easing roughly: walk progress `at` happens at scroll p = at*.72
    scrollTo({top:scrollY+r.top+total*(+b.dataset.at*.72)+2,behavior:'smooth'});
  });
  size(); frame();
}

// 14. Video clips (tour reel and Pool Bar): load only when nearly on screen,
//     play while visible, pause when scrolled away. Keeps the page light and smooth.
{
  const vids=[...document.querySelectorAll('.pbvids video[data-src]')];   // the Pool Bar clips play when on screen
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if('IntersectionObserver' in window && !still){
    const io=new IntersectionObserver(es=>es.forEach(e=>{
      const v=e.target;
      if(e.isIntersecting){ if(!v.src) v.src=v.dataset.src; const p=v.play(); p&&p.catch(()=>{}); }
      else if(!v.paused) v.pause();
    }),{rootMargin:'120px 0px',threshold:.25});
    vids.forEach(v=>io.observe(v));
  }
}

// 15. "Take a look around": hover to play (computers), tap for the full-screen viewer
{
  const cards=[...document.querySelectorAll('.reelcard')];
  const load=v=>{ if(!v.src) v.src=v.dataset.src; };
  if(matchMedia('(hover:hover)').matches) cards.forEach(c=>{
    const v=c.querySelector('video');
    c.addEventListener('mouseenter',()=>{ load(v); const p=v.play(); p&&p.catch(()=>{}); });
    c.addEventListener('mouseleave',()=>v.pause());
  });
  // the viewer
  const box=$('#viewer'), vv=$('#viewerVid'); let vi=0;
  function showClip(i){
    vi=(i+cards.length)%cards.length; const c=cards[vi], v=c.querySelector('video');
    vv.poster=v.poster; vv.src=v.dataset.src; const p=vv.play(); p&&p.catch(()=>{});
    $('#viewerTitle').textContent=c.querySelector('b').textContent;
    $('#viewerSub').textContent=c.querySelector('figcaption span').textContent;
    $('#viewerDots').innerHTML=cards.map((_,k)=>`<i class="${k===vi?'on':''}"></i>`).join('');
    $('#viewerHire').hidden=!c.classList.contains('more');
  }
  function openViewer(i){ box.hidden=false; document.documentElement.classList.add('noscroll'); showClip(i); $('#viewerClose').focus(); }
  function closeViewer(){ box.hidden=true; vv.pause(); vv.removeAttribute('src'); vv.load(); document.documentElement.classList.remove('noscroll'); }
  cards.forEach((c,i)=>c.addEventListener('click',e=>{ e.preventDefault(); cards.forEach(x=>x.querySelector('video').pause()); openViewer(i); }));
  $('#viewerClose').addEventListener('click',closeViewer);
  $('#viewerPrev').addEventListener('click',()=>showClip(vi-1));
  $('#viewerNext').addEventListener('click',()=>showClip(vi+1));
  $('#viewerHire').addEventListener('click',()=>{ closeViewer(); openHire(); });
  box.addEventListener('click',e=>{ if(e.target===box) closeViewer(); });
  addEventListener('keydown',e=>{ if(box.hidden) return; if(e.key==='Escape') closeViewer(); if(e.key==='ArrowLeft') showClip(vi-1); if(e.key==='ArrowRight') showClip(vi+1); });
  // swipe left / right on phones
  let sx=null; box.addEventListener('touchstart',e=>{ sx=e.touches[0].clientX; },{passive:true});
  box.addEventListener('touchend',e=>{ if(sx===null) return; const dx=e.changedTouches[0].clientX-sx; if(Math.abs(dx)>50) showClip(vi+(dx<0?1:-1)); sx=null; });
  vv.addEventListener('ended',()=>showClip(vi+1));   // plays through them all, like stories
}
// 16. The walk-in window leans gently towards the mouse (computers only)
if(matchMedia('(hover:hover) and (min-width:900px)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
  const win=$('#walkWin'); let raf=0, mx=0, my=0;
  $('#entry').addEventListener('pointermove',e=>{ mx=e.clientX/innerWidth-.5; my=e.clientY/innerHeight-.5;
    if(!raf) raf=requestAnimationFrame(()=>{ raf=0; win.style.transform=`translateY(-50%) perspective(1200px) rotateY(${mx*-6}deg) rotateX(${my*4}deg)`; }); });
  $('#entry').addEventListener('pointerleave',()=>{ win.style.transform=''; });
}

// 17. Butter-smooth scrolling with a mouse wheel (computers only).
//     A normal wheel jumps ~100px per click; this glides there instead. Phones and
//     trackpads already scroll smoothly, so they're left alone.
if(matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
  let target=scrollY, current=scrollY, running=false;
  const maxY=()=>document.documentElement.scrollHeight-innerHeight;
  const canScrollInside=el=>{   // let pop-ups, the menu and side-scrolling rows scroll themselves
    for(; el && el!==document.body; el=el.parentElement){
      if(el.matches && el.matches('dialog,.viewer,.menudlg')) return true;
      const oy=getComputedStyle(el).overflowY;
      if((oy==='auto'||oy==='scroll') && el.scrollHeight>el.clientHeight+2) return true;
    }
    return false;
  };
  function tick(){
    current += (target-current)*0.14;
    if(Math.abs(target-current)<0.6){ current=target; running=false; }
    scrollTo({top:current,behavior:'instant'});
    if(running) requestAnimationFrame(tick);
  }
  addEventListener('wheel',e=>{
    if(e.ctrlKey || document.documentElement.classList.contains('noscroll')) return;
    if(Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;          // sideways swipes
    if(e.deltaMode===0 && Math.abs(e.deltaY)<40 && !running) return;   // trackpads send tiny smooth steps: leave them native
    if(canScrollInside(e.target)) return;
    e.preventDefault();
    const dy = e.deltaMode===1 ? e.deltaY*40 : e.deltaMode===2 ? e.deltaY*innerHeight : e.deltaY;
    if(!running){ target=current=scrollY; }
    target=Math.max(0,Math.min(maxY(), target+dy*1.05));
    if(!running){ running=true; requestAnimationFrame(tick); }
  },{passive:false});
  // anything else that scrolls (keys, scrollbar, links) takes over straight away
  const stop=()=>{ running=false; };
  addEventListener('keydown',stop); addEventListener('mousedown',stop); addEventListener('touchstart',stop,{passive:true});
}

greeting(); buildTicker(); drawLights();
let lightsT; addEventListener('resize',()=>{ clearTimeout(lightsT); lightsT=setTimeout(drawLights,200); });

fillTimes(); renderPlan(); renderFood(); renderDrinks(); renderChips(); spy(); loadFromApi();
}
