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

/* ===== Floor plan ===== */
const ZONES = [
 {id:'out',cls:'zout',name:'Outside',sub:'Fresh air & sunshine',tables:[['O1',4],['O2',4],['O3',4],['O4',6],['O5',6],['O6',6],['O7',8],['O8',8],['O9',10]]},
 {id:'ns',cls:'zns',name:'Non-smoking section',sub:'Quieter, great for families',tables:[['N1',4],['N2',4],['N3',4],['N4',4],['N5',4]]},
 {id:'bar',cls:'zbar',name:'Bar area',sub:'Close to the action',counter:'Bar counter: bar stools are first come, first served',tables:[['B1',4,'round'],['B2',4,'round'],['B3',4,'round'],['B4',4,'round']]},
 {id:'vip',cls:'zvip',name:'VIP section',sub:'For celebrations',tables:[['V1',10,'long'],['V2',4,'round'],['V3',4,'round']]}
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
const hdr=$('#hdr'); const onScroll=()=>hdr.classList.toggle('solid',scrollY>40); addEventListener('scroll',onScroll,{passive:true}); onScroll();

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
let cart = store.get('cart', []);
const foodPane=$('#foodPane'), drinksPane=$('#drinksPane'), chips=$('#chips');
function renderFood(q=''){
  q=q.trim().toLowerCase();
  foodPane.innerHTML = MENU.food.map((cat,ci)=>{
    const items = cat.items.map((it,ii)=>({it,ii})).filter(({it})=>!q || (it.n+' '+(it.d||'')+' '+cat.name).toLowerCase().includes(q));
    if(!items.length) return '';
    return `<div class="cat" id="cat-${cat.id}"><h3>${esc(cat.name)}</h3>${cat.note?`<p class="catnote">${esc(cat.note)}</p>`:''}<div class="items">${items.map(({it,ii})=>{
      const price = it.v ? 'from '+R(Math.min(...it.v.map(x=>x[1]))) : R(it.p);
      const vSel = it.v ? `<select aria-label="Size or type for ${esc(it.n)}" data-v>${it.v.map((x,k)=>`<option value="${k}">${esc(x[0])} · ${R(x[1])}</option>`).join('')}</select>` : '';
      const cSel = it.c ? `<select aria-label="Choice for ${esc(it.n)}" data-c>${it.c.map(x=>`<option>${esc(x)}</option>`).join('')}</select>` : '';
      return `<div class="item tilt"><div class="top"><span>${esc(it.n)}</span><i class="dots"></i><span class="price">${price}</span></div>${it.d?`<p>${esc(it.d)}</p>`:'<p></p>'}<div class="row">${vSel}${cSel}<button class="btn small" data-add="${ci}-${ii}">Add</button></div></div>`;
    }).join('')}</div></div>`;
  }).join('') || '<p class="empty">Nothing matches that search. Try “burger” or “pizza”.</p>';
}
function renderDrinks(q=''){
  q=q.trim().toLowerCase();
  drinksPane.innerHTML = '<div class="drinknote">Drinks are ordered at the bar, so they can\'t be added to a collection order.</div><div class="drinks">'+MENU.drinks.map(c=>{
    const its=c.items.filter(x=>!q||(x[0]+' '+c.name).toLowerCase().includes(q));
    return its.length?`<div class="dcat tilt"><h3>${esc(c.name)}</h3>${its.map(x=>`<div class="dl"><span>${esc(x[0])}</span><i class="dots"></i><span class="price">${R(x[1])}</span></div>`).join('')}</div>`:'';
  }).join('')+'</div>';
}
let tab='food';
function renderChips(){
  const list = tab==='food' ? MENU.food.map(c=>[c.id,c.name]) : [];
  chips.innerHTML = list.map(([id,n])=>`<button class="chip" data-jump="${id}">${esc(n)}</button>`).join('');
  chips.hidden = !list.length;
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
foodPane.addEventListener('click',e=>{
  const b=e.target.closest('[data-add]'); if(!b) return;
  const [ci,ii]=b.dataset.add.split('-').map(Number), it=MENU.food[ci].items[ii], card=b.closest('.item');
  let name=it.n, price=it.p;
  const meta={itemId:it.id};   // database id (only when the menu came from the API)
  const vs=card.querySelector('[data-v]'), cs=card.querySelector('[data-c]');
  if(vs){ const v=it.v[+vs.value]; name+=' ('+v[0]+')'; price=v[1]; meta.optionId=v[2]; }
  if(cs){ name+=' – '+cs.value; meta.choice=cs.value; }
  addToCart(name,price,meta);
});

/* ===== Cart & order ===== */
function saveCart(){ store.set('cart',cart); renderCart(); }
// One basket line (used in the order form and in the slide-out drawer)
const lineHTML=(x,i)=>`<div class="cartline${i===justAdded?' just':''}"><span>${esc(x.name)}</span><span class="price">${R(x.price*x.qty)}</span><span class="q"><button type="button" class="qb" data-q="${i}" data-d="-1" aria-label="One less">−</button>${x.qty}<button type="button" class="qb" data-q="${i}" data-d="1" aria-label="One more">+</button></span><button type="button" class="del" data-del="${i}" aria-label="Remove ${esc(x.name)}">×</button></div>`;
let justAdded=-1;
function renderCart(){
  const n=cart.reduce((a,x)=>a+x.qty,0), tot=cart.reduce((a,x)=>a+x.qty*x.price,0);
  const empty='<p class="empty">Your order is empty. Add something tasty from the menu.</p>';
  const lines = cart.length ? cart.map(lineHTML).join('') : empty;
  $('#cartCount').textContent=n; $('#cartTotal').textContent=R(tot); $('#dTotal').textContent=R(tot);
  $('#cart').innerHTML = lines; $('#dlist').innerHTML = lines;
  $('#oSubmit').disabled = !cart.length; $('#checkout').hidden = !cart.length;
  updateFab(n,tot);
}
// + / − / × buttons work in both places
function cartClick(e){
  const q=e.target.closest('[data-q]'), d=e.target.closest('[data-del]');
  justAdded=-1;
  if(q){ const i=+q.dataset.q; cart[i].qty+=+q.dataset.d; if(cart[i].qty<1) cart.splice(i,1); saveCart(); }
  if(d){ cart.splice(+d.dataset.del,1); saveCart(); }
}
$('#cart').addEventListener('click',cartClick);
$('#dlist').addEventListener('click',cartClick);

// Add a dish to the basket, then slide the basket open so you can see it
function addToCart(name,price,meta={}){
  let i=cart.findIndex(x=>x.name===name);
  if(i>-1) cart[i].qty++; else { cart.push({name,price,qty:1,...meta}); i=cart.length-1; }
  justAdded=i; saveCart(); openDrawer();
  const fab=$('#cartFab'); fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump');
}
function openDrawer(){ $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden','false'); $('#scrim').hidden=false; $('#drawerClose').focus({preventScroll:true}); }
function closeDrawer(){ $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden','true'); $('#scrim').hidden=true; justAdded=-1; }
$('#drawerClose').addEventListener('click',closeDrawer);
$('#scrim').addEventListener('click',closeDrawer);
$('#keepBrowsing').addEventListener('click',closeDrawer);
$('#checkout').addEventListener('click',closeDrawer);
$('#cartFab').addEventListener('click',openDrawer);
document.querySelector('.cartbtn').addEventListener('click',e=>{ e.preventDefault(); openDrawer(); });
addEventListener('keydown',e=>{ if(e.key==='Escape' && $('#drawer').classList.contains('open')) closeDrawer(); });

// time slots every 15 min from opening (or 30 min from now) up to `last`
function slots(dateObj, fromNow, last){
  const h=HOURS[dateObj.getDay()]; let start=toMin(h.open); const end=toMin(h[last]);
  if(fromNow){ const n=new Date(), m=n.getHours()*60+n.getMinutes()+30; start=Math.max(start,Math.ceil(m/15)*15); }
  const out=[]; for(let m=start;m<=end;m+=15) out.push(fmt(m)); return out;
}
{
  const s=slots(new Date(),true,'kitchen');
  $('#oTime').innerHTML = s.length ? s.map(t=>`<option>${t}</option>`).join('') : '<option value="">Kitchen closed for today</option>';
}
['oName','oPhone'].forEach(id=>{ const el=$('#'+id); el.value=store.get(id,''); el.addEventListener('change',()=>store.set(id,el.value)); });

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
$('#orderForm').addEventListener('submit',e=>{
  e.preventDefault();
  const name=$('#oName').value.trim(), phone=$('#oPhone').value.trim(), time=$('#oTime').value;
  if(!cart.length) return toast('Add some food first');
  if(!name||!phone) return toast('Please add your name and number');
  if(!time) return toast("Sorry, the kitchen is closed for today");
  const platCat=MENU.food.find(c=>/platter/i.test(c.name)), plat=platCat?platCat.items.map(i=>i.n):[];
  const platCount=cart.filter(x=>plat.includes(x.name)).reduce((a,x)=>a+x.qty,0);
  if(platCount===1) return toast('Platters need at least 2 items');
  sendOrder(name,phone,time);
});
async function sendOrder(name,phone,time){
  const note=$('#oNote').value.trim();
  // 1. Save the order in the database (if the API is running and every dish has a database id)
  if(API_BASE && MENU.live && cart.every(x=>x.itemId)){
    const btn=$('#oSubmit'); btn.disabled=true; btn.textContent='Sending your order…';
    try{
      const res=await api('/api/orders',{method:'POST',body:JSON.stringify({
        name, phone, collectionTime:time, note,
        items:cart.map(x=>({itemId:x.itemId, optionId:x.optionId??null, choice:x.choice??null, quantity:x.qty}))
      })});
      cart=[]; saveCart(); $('#oNote').value='';
      doneBox($('#oConfirm'),`Order ${res.reference} received!`,[
        `Thanks ${name}! Your food will be ready to collect at ${res.collectionTime}.`,
        `Total: ${R(res.total)}. You pay when you collect.`,
        'Questions? Call or WhatsApp us on 067 878 3063.'
      ]);
      return;
    }catch(err){
      if(err.status && err.status<500){ toast(err.message||'Please check your order'); return; }
      // The API is down: carry on with WhatsApp below
    }finally{ btn.disabled=!cart.length; btn.textContent='Review & send order'; }
  }
  // 2. Fallback: send the order on WhatsApp
  const tot=cart.reduce((a,x)=>a+x.qty*x.price,0);
  const msg=`Hi Silver Fox! I'd like to place an order for COLLECTION.\n\n${cart.map(x=>`${x.qty} × ${x.name} – ${R(x.price*x.qty)}`).join('\n')}\n\nTotal: ${R(tot)}\nCollection time: today at ${time}\nName: ${name}\nPhone: ${phone}${note?'\nNotes: '+note:''}`;
  confirmBox($('#oConfirm'),'Almost done!',msg,"Tap “Send on WhatsApp” to send this order to us. We'll reply to confirm, and you pay when you collect.");
}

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
function renderPlan(){
  const size=+bSize.value||1;
  $('#bSizeHint').textContent = size>10 ? "Big group? We can join tables outside. Pick a large table, or call us and we'll sort it out." : '';
  if(picked){ const t=ZONES.flatMap(z=>z.tables).find(t=>t[0]===picked); if((t && t[1]<size && size<=10) || booked.has(picked)) picked=null; }
  $('#plan').innerHTML = ZONES.map(z=>`<div class="zone ${z.cls}"><h4>${esc(z.name)} <small>${esc(z.sub)}</small></h4><div class="tables">${z.counter?`<div class="counter">${esc(z.counter)}</div>`:''}${z.tables.map(([id,cap,shape])=>{
      const fits = cap>=size || size>10, taken=booked.has(id);
      const cls=['t',shape||'',cap>=6&&!shape?'w'+cap:'',picked===id?'sel':'',taken?'taken':''].join(' ');
      return `<button type="button" class="${cls}" data-t="${id}" ${fits&&!taken?'':'disabled'} aria-pressed="${picked===id}" aria-label="Table ${id}, seats ${cap}${taken?', already booked':''}">${id}<small>${taken?'Booked':cap+' seats'}</small></button>`;
    }).join('')}</div></div>`).join('');
  const z=picked && ZONES.find(z=>z.tables.some(t=>t[0]===picked));
  $('#picked').textContent = picked ? `You picked table ${picked} in the ${z.name.toLowerCase()}. Tap it again to unselect.` : "No table picked yet: we'll choose the best one for you.";
}
$('#plan').addEventListener('click',e=>{ const b=e.target.closest('[data-t]'); if(!b||b.disabled) return; picked = picked===b.dataset.t ? null : b.dataset.t; renderPlan(); });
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
      $('#bNote').value=''; picked=null; loadAvailability();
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
function drawLights(){
  document.querySelectorAll('.lights').forEach(box=>{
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
        if(fairy) bulbs+=`<circle class="fbulb" cx="${x}" cy="${y+3}" r="2.4" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`;
        else bulbs+=`<line x1="${x}" y1="${y}" x2="${x}" y2="${y+7}" stroke="#2a2420" stroke-width="2"/><circle class="bulb" cx="${x}" cy="${y+12}" r="4.5" style="animation-delay:${delay}s"/>`;
      }
    }
    box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="${fairy?'#6b5a45':'#2a2420'}" stroke-width="${fairy?1:2}"/>${bulbs}</svg>`;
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
  out.innerHTML = `<span>The Fox says…</span><b></b><span class="desc"></span><br><button class="btn small" type="button">Add to my order · ${R(price)}</button>`;
  out.querySelector('b').textContent = label;
  out.querySelector('.desc').textContent = it.d || cat.name;
  out.querySelector('button').addEventListener('click',()=>{
    const name = label + (it.c ? ' – '+it.c[0] : '');
    addToCart(name,price,{itemId:it.id, optionId:it.v?it.v[0][2]:undefined, choice:it.c?it.c[0]:undefined});
  });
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

// 6. Floating basket button (shows once something is in the basket)
function updateFab(n,tot){
  $('#cartFab').hidden = !n;
  $('#fabCount').textContent = n;
  $('#fabTotal').textContent = R(tot);
}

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

  document.querySelectorAll('.feat,.zone,.panel,.bento figure,.review,.dcat,.visit .wrap').forEach(el=>el.classList.add('tilt'));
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
      MENU.food=food; MENU.drinks=drinks; MENU.live=true;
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

greeting(); buildTicker(); drawLights();
let lightsT; addEventListener('resize',()=>{ clearTimeout(lightsT); lightsT=setTimeout(drawLights,200); });

fillTimes(); renderPlan(); renderFood(); renderDrinks(); renderChips(); renderCart(); spy(); loadFromApi();
}
