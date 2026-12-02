{
/* ===== Silver Fox staff dashboard =====
   Talks to the Silver Fox API. Staff log in, then see bookings and orders,
   and can edit the menu, specials and staff accounts. */

// Same API address rules as the website (see the top of js/app.js)
const ONLINE_API = '';
const API_BASE = ['localhost','127.0.0.1'].includes(location.hostname) ? 'http://localhost:5119' : ONLINE_API;

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R = n => 'R' + Number(n).toFixed(2).replace(/\.00$/,'');
const pad = n => String(n).padStart(2,'0');
const iso = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const toast = msg => { const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove('show'),2600); };
const session = {
  get(){ try{ return JSON.parse(sessionStorage.getItem('sf_staff')); }catch(e){ return null; } },
  set(v){ try{ v ? sessionStorage.setItem('sf_staff',JSON.stringify(v)) : sessionStorage.removeItem('sf_staff'); }catch(e){} }
};

// ---------- talking to the API ----------
async function api(path, opts={}){
  const s=session.get();
  const headers={'Content-Type':'application/json', ...(s?{Authorization:'Bearer '+s.token}:{})};
  let r;
  try{ r=await fetch(API_BASE+path,{...opts,headers}); }
  catch(e){ throw Object.assign(new Error("Can't reach the Silver Fox API. Is it running?"),{status:0}); }
  if(r.status===401 && s){ session.set(null); showLogin(); throw Object.assign(new Error('Please log in again.'),{status:401}); }
  if(!r.ok){ let m=''; try{ const j=await r.json(); m=j.message||j.title||''; }catch(e){} throw Object.assign(new Error(m||('Error '+r.status)),{status:r.status}); }
  if(r.status===204) return null;
  const text=await r.text(); return text ? JSON.parse(text) : null;
}

// ---------- login and first-time setup ----------
let setupMode=false;
async function showLogin(){
  $('#appView').hidden=true; $('#loginView').hidden=false; $('#loginError').textContent='';
  if(!API_BASE){ $('#loginError').textContent='The API address isn\'t set yet. Add it to ONLINE_API at the top of js/admin.js.'; return; }
  try{
    const st=await api('/api/auth/status');
    setupMode=!st.hasStaff;
  }catch(e){ $('#loginError').textContent=e.message; }
  $('#loginTitle').textContent = setupMode ? 'Create the first staff account' : 'Staff login';
  $('#loginHint').textContent = setupMode ? 'No staff accounts exist yet. Create yours now: you can add more later.' : "Log in to see today's bookings and orders.";
  $('#displayField').hidden=!setupMode;
  $('#lPass').autocomplete = setupMode ? 'new-password' : 'current-password';
  $('#loginBtn').textContent = setupMode ? 'Create account' : 'Log in';
  $('#lUser').focus();
}
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const username=$('#lUser').value.trim(), password=$('#lPass').value, displayName=$('#lDisplay').value.trim();
  $('#loginError').textContent=''; $('#loginBtn').disabled=true;
  try{
    if(setupMode){
      await api('/api/auth/setup',{method:'POST',body:JSON.stringify({username,password,displayName})});
      setupMode=false;
    }
    const tok=await api('/api/auth/login',{method:'POST',body:JSON.stringify({username,password})});
    session.set({token:tok.accessToken});
    $('#lPass').value='';
    await startApp();
  }catch(err){ $('#loginError').textContent=err.message; }
  finally{ $('#loginBtn').disabled=false; }
});
$('#logoutBtn').addEventListener('click',()=>{ session.set(null); showLogin(); });

async function startApp(){
  try{
    const me=await api('/api/auth/me');
    $('#whoName').textContent='Hi, '+me.displayName;
  }catch(e){ if(e.status!==401) showLogin(); return; }
  $('#loginView').hidden=true; $('#appView').hidden=false;
  showTab(location.hash.replace('#','') || 'bookings');
}

// ---------- tabs ----------
let current='bookings';
const loaders={ bookings:loadBookings, orders:loadOrders, menu:loadMenu, specials:loadSpecials, staff:()=>{} };
function showTab(name){
  if(!loaders[name]) name='bookings';
  current=name;
  $$('.tab').forEach(t=>t.setAttribute('aria-selected',t.dataset.tab===name));
  $$('.panel').forEach(p=>p.hidden = p.id!=='tab-'+name);
  history.replaceState(null,'','#'+name);
  loaders[name]();
}
$$('.tab').forEach(t=>t.addEventListener('click',()=>showTab(t.dataset.tab)));

// day pickers
const today=()=>iso(new Date());
$('#bookingsDate').value=today(); $('#ordersDate').value=today();
$('#bookingsDate').addEventListener('change',loadBookings);
$('#ordersDate').addEventListener('change',loadOrders);
$$('[data-shift]').forEach(b=>b.addEventListener('click',()=>{
  const input=$('#'+b.dataset.shift+'Date'), [y,m,d]=input.value.split('-').map(Number), dt=new Date(y,m-1,d);
  dt.setDate(dt.getDate()+(+b.dataset.days)); input.value=iso(dt); loaders[b.dataset.shift]();
}));
$$('[data-today]').forEach(b=>b.addEventListener('click',()=>{ $('#'+b.dataset.today+'Date').value=today(); loaders[b.dataset.today](); }));

// ---------- bookings ----------
const BOOKING_NEXT={ Pending:['Confirmed','Cancelled'], Confirmed:['Seated','NoShow','Cancelled'], Seated:[], Cancelled:['Pending'], NoShow:['Pending'] };
const BOOKING_LABEL={ Confirmed:'Confirm', Seated:'Seated', NoShow:'No-show', Cancelled:'Cancel', Pending:'Re-open' };
let seenBookings=new Set();
async function loadBookings(){
  const list=$('#bookingsList');
  try{
    const rows=await api('/api/admin/bookings?date='+$('#bookingsDate').value);
    const active=rows.filter(b=>b.status!=='Cancelled'&&b.status!=='NoShow');
    $('#bookingStats').innerHTML=[
      [active.length,'bookings'],[active.reduce((a,b)=>a+b.guests,0),'guests'],[rows.filter(b=>b.status==='Pending').length,'to confirm']
    ].map(([n,l])=>`<div class="stat"><b>${n}</b>${l}</div>`).join('');
    if($('#bookingsDate').value===today()) $('#cntBookings').textContent=rows.filter(b=>b.status==='Pending').length||'';
    list.innerHTML = rows.length ? rows.map(b=>`
      <article class="row s-${esc(b.status)}${seenBookings.size&&!seenBookings.has(b.id)?' fresh':''}">
        <div class="time">${esc(b.time)}<small>${esc(b.reference)}</small></div>
        <div>
          <div class="who2">${esc(b.name)} · ${b.guests} ${b.guests===1?'guest':'guests'}</div>
          <div class="meta">${b.tableCode?`Table <b>${esc(b.tableCode)}</b> (${esc(b.zone)})`:'No table preference'} · <a href="tel:${esc(b.phone)}">${esc(b.phone)}</a> · <a href="https://wa.me/${esc(waNumber(b.phone))}" target="_blank" rel="noopener">WhatsApp</a></div>
          ${b.note?`<div class="note">${esc(b.note)}</div>`:''}
          <div class="meta small">Status: <span class="badge">${esc(b.status==='NoShow'?'No-show':b.status)}</span></div>
        </div>
        <div class="acts">${(BOOKING_NEXT[b.status]||[]).map(s=>`<button class="btn small ${s==='Cancelled'||s==='NoShow'?'danger':s==='Pending'?'ghost':''}" data-booking="${b.id}" data-status="${s}">${BOOKING_LABEL[s]}</button>`).join('')}</div>
      </article>`).join('') : '<div class="empty">No bookings for this day yet.</div>';
    seenBookings=new Set(rows.map(b=>b.id));
  }catch(e){ list.innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
}
$('#bookingsList').addEventListener('click',async e=>{
  const b=e.target.closest('[data-booking]'); if(!b) return;
  b.disabled=true;
  try{ await api(`/api/admin/bookings/${b.dataset.booking}/status`,{method:'PATCH',body:JSON.stringify({status:b.dataset.status})}); toast('Booking updated'); }
  catch(err){ toast(err.message); }
  loadBookings();
});
// South African number to WhatsApp format: 082 123 4567 -> 27821234567
function waNumber(phone){ let d=String(phone).replace(/\D/g,''); if(d.startsWith('0')) d='27'+d.slice(1); return d; }

// ---------- orders ----------
const ORDER_NEXT={ New:['Preparing','Cancelled'], Preparing:['Ready','Cancelled'], Ready:['Collected'], Collected:[], Cancelled:['New'] };
const ORDER_LABEL={ Preparing:'Start preparing', Ready:'Ready', Collected:'Collected', Cancelled:'Cancel', New:'Re-open' };
let seenOrders=new Set();
async function loadOrders(){
  const list=$('#ordersList');
  try{
    const rows=await api('/api/admin/orders?date='+$('#ordersDate').value);
    const live=rows.filter(o=>o.status!=='Cancelled');
    $('#orderStats').innerHTML=[
      [live.length,'orders'],[rows.filter(o=>o.status==='New').length,'new'],[R(live.reduce((a,o)=>a+o.total,0)),'total']
    ].map(([n,l])=>`<div class="stat"><b>${n}</b>${l}</div>`).join('');
    if($('#ordersDate').value===today()) $('#cntOrders').textContent=rows.filter(o=>o.status==='New').length||'';
    list.innerHTML = rows.length ? rows.map(o=>`
      <article class="row s-${esc(o.status)}${seenOrders.size&&!seenOrders.has(o.id)?' fresh':''}">
        <div class="time">${esc(o.collectionTime)}<small>${esc(o.reference)}</small></div>
        <div>
          <div class="who2">${esc(o.name)}</div>
          <div class="meta"><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · <a href="https://wa.me/${esc(waNumber(o.phone))}" target="_blank" rel="noopener">WhatsApp</a></div>
          <ul class="items">${o.items.map(i=>`<li><span>${i.quantity} × ${esc(i.name)}</span><span>${R(i.unitPrice*i.quantity)}</span></li>`).join('')}</ul>
          <div class="total">Total ${R(o.total)}</div>
          ${o.note?`<div class="note">${esc(o.note)}</div>`:''}
          <div class="meta small">Status: <span class="badge">${esc(o.status)}</span></div>
        </div>
        <div class="acts">${(ORDER_NEXT[o.status]||[]).map(s=>`<button class="btn small ${s==='Cancelled'?'danger':s==='New'?'ghost':''}" data-order="${o.id}" data-status="${s}">${ORDER_LABEL[s]}</button>`).join('')}</div>
      </article>`).join('') : '<div class="empty">No orders for this day yet.</div>';
    if(seenOrders.size && rows.some(o=>!seenOrders.has(o.id))) toast('New order received!');
    seenOrders=new Set(rows.map(o=>o.id));
  }catch(e){ list.innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
}
$('#ordersList').addEventListener('click',async e=>{
  const b=e.target.closest('[data-order]'); if(!b) return;
  b.disabled=true;
  try{ await api(`/api/admin/orders/${b.dataset.order}/status`,{method:'PATCH',body:JSON.stringify({status:b.dataset.status})}); toast('Order updated'); }
  catch(err){ toast(err.message); }
  loadOrders();
});

// Check for new bookings and orders every 30 seconds while the tab is open
setInterval(()=>{ if(!$('#appView').hidden && !document.hidden && (current==='bookings'||current==='orders')) loaders[current](); },30000);

// ---------- menu ----------
let menuData=[];
async function loadMenu(){
  try{ menuData=await api('/api/admin/menu'); renderMenu(); }
  catch(e){ $('#menuList').innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
}
function renderMenu(){
  const q=$('#menuSearch').value.trim().toLowerCase();
  $('#menuList').innerHTML = menuData.map(c=>{
    const items=c.items.filter(i=>!q||(i.name+' '+(i.description||'')).toLowerCase().includes(q));
    if(q && !items.length) return '';
    return `<div class="cat">
      <h3>${esc(c.name)} <span class="drinkTag">${esc(c.menuType)}</span></h3>
      ${items.map(i=>{
        const sizes=i.options.filter(o=>o.type==='Size'), choices=i.options.filter(o=>o.type==='Choice');
        return `<div class="dish${i.isAvailable?'':' off'}" data-item="${i.id}">
          <input class="name" value="${esc(i.name)}" aria-label="Dish name">
          <input class="desc" value="${esc(i.description||'')}" placeholder="Description" aria-label="Description">
          <input class="price" type="number" min="0" step="0.5" value="${i.price}" ${sizes.length?'disabled title="Set the prices on the sizes below"':''} aria-label="Price in Rand">
          <label class="check"><input type="checkbox" class="avail" ${i.isAvailable?'checked':''}> Available</label>
          <div class="acts"><button class="btn small" data-save>Save</button><button class="btn small danger" data-del>Delete</button></div>
          ${sizes.length||choices.length?`<div class="opts">
            ${sizes.map(o=>`<span class="opt" data-opt="${o.id}"><input class="label" value="${esc(o.label)}" aria-label="Size name"> R<input class="price" type="number" min="0" step="0.5" value="${o.price??''}" aria-label="Size price"></span>`).join('')}
            ${choices.map(o=>`<span class="opt" data-opt="${o.id}"><input class="label" value="${esc(o.label)}" aria-label="Choice name"></span>`).join('')}
          </div>`:''}
        </div>`;}).join('')}
      ${q?'':`<form class="addDish" data-cat="${c.id}">
        <input class="name" placeholder="New dish name" aria-label="New dish name">
        <input class="desc" placeholder="Description (optional)" aria-label="New dish description">
        <input class="price" type="number" min="0" step="0.5" placeholder="Price" aria-label="New dish price">
        <button class="btn small ghost" type="submit">+ Add dish</button>
      </form>`}
    </div>`;
  }).join('') || '<div class="empty">No dishes found.</div>';
}
$('#menuSearch').addEventListener('input',renderMenu);
$('#menuList').addEventListener('click',async e=>{
  const row=e.target.closest('[data-item]'); if(!row) return;
  const id=row.dataset.item;
  if(e.target.closest('[data-save]')){
    const body={
      name:row.querySelector('.name').value.trim(),
      description:row.querySelector('.desc').value.trim(),
      price:parseFloat(row.querySelector('.price').value)||0,
      isAvailable:row.querySelector('.avail').checked,
      options:[...row.querySelectorAll('[data-opt]')].map(o=>({ id:+o.dataset.opt, label:o.querySelector('.label').value.trim(),
        price:o.querySelector('.price') ? (o.querySelector('.price').value===''?null:parseFloat(o.querySelector('.price').value)) : null }))
    };
    try{ await api('/api/admin/menu/items/'+id,{method:'PUT',body:JSON.stringify(body)}); toast('Saved: '+body.name); loadMenu(); }
    catch(err){ toast(err.message); }
  }
  const del=e.target.closest('[data-del]');
  if(del){
    // Two taps to delete, so nothing is removed by accident
    if(!del.dataset.sure){ del.dataset.sure='1'; del.textContent='Sure? Tap again'; setTimeout(()=>{ if(del.isConnected){ delete del.dataset.sure; del.textContent='Delete'; } },4000); return; }
    try{ await api('/api/admin/menu/items/'+id,{method:'DELETE'}); toast('Dish deleted'); loadMenu(); }
    catch(err){ toast(err.message); }
  }
});
$('#menuList').addEventListener('change',e=>{ if(e.target.classList.contains('avail')) e.target.closest('.dish').classList.toggle('off',!e.target.checked); });
$('#menuList').addEventListener('submit',async e=>{
  const f=e.target.closest('.addDish'); if(!f) return;
  e.preventDefault();
  const body={ categoryId:+f.dataset.cat, name:f.querySelector('.name').value.trim(), description:f.querySelector('.desc').value.trim(), price:parseFloat(f.querySelector('.price').value) };
  if(!body.name || isNaN(body.price)) return toast('Please add a name and a price');
  try{ await api('/api/admin/menu/items',{method:'POST',body:JSON.stringify(body)}); toast('Added: '+body.name); loadMenu(); }
  catch(err){ toast(err.message); }
});

// ---------- specials ----------
let editingSpecial=null, specialsData=[];
function resetSpecialForm(){
  editingSpecial=null;
  $('#spTitle').value=''; $('#spPrice').value=''; $('#spDesc').value='';
  $('#spStart').value=today(); $('#spEnd').value=today(); $('#spActive').checked=true;
  $('#specialFormTitle').textContent='Add a special'; $('#spSave').textContent='Add special'; $('#spCancel').hidden=true;
}
async function loadSpecials(){
  if(!editingSpecial) resetSpecialForm();
  try{
    specialsData=await api('/api/admin/specials');
    const t=today();
    $('#specialsList').innerHTML = specialsData.length ? specialsData.map(s=>{
      const on = s.isActive && s.startDate<=t && s.endDate>=t;
      return `<article class="row s-${on?'Ready':s.endDate<t?'Collected':'Pending'}">
        <div class="time">${esc(s.priceText||'–')}<small>${on?'Showing now':s.endDate<t?'Finished':s.isActive?'Coming up':'Hidden'}</small></div>
        <div><div class="who2">${esc(s.title)}</div>${s.description?`<div class="meta">${esc(s.description)}</div>`:''}
          <div class="meta small">${esc(s.startDate)}${s.endDate!==s.startDate?' to '+esc(s.endDate):''}</div></div>
        <div class="acts"><button class="btn small ghost" data-edit="${s.id}">Edit</button><button class="btn small danger" data-sdel="${s.id}">Delete</button></div>
      </article>`;}).join('') : '<div class="empty">No specials yet. Add today\'s specials above and they appear on the website\'s chalkboard.</div>';
  }catch(e){ $('#specialsList').innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
}
$('#specialForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const body={ title:$('#spTitle').value.trim(), priceText:$('#spPrice').value.trim(), description:$('#spDesc').value.trim(),
    startDate:$('#spStart').value, endDate:$('#spEnd').value, isActive:$('#spActive').checked };
  try{
    if(editingSpecial) await api('/api/admin/specials/'+editingSpecial,{method:'PUT',body:JSON.stringify(body)});
    else await api('/api/admin/specials',{method:'POST',body:JSON.stringify(body)});
    toast(editingSpecial?'Special updated':'Special added'); editingSpecial=null; loadSpecials();
  }catch(err){ toast(err.message); }
});
$('#spCancel').addEventListener('click',()=>{ resetSpecialForm(); });
$('#specialsList').addEventListener('click',async e=>{
  const ed=e.target.closest('[data-edit]'), del=e.target.closest('[data-sdel]');
  if(ed){
    const s=specialsData.find(x=>x.id===+ed.dataset.edit); if(!s) return;
    editingSpecial=s.id;
    $('#spTitle').value=s.title; $('#spPrice').value=s.priceText||''; $('#spDesc').value=s.description||'';
    $('#spStart').value=s.startDate; $('#spEnd').value=s.endDate; $('#spActive').checked=s.isActive;
    $('#specialFormTitle').textContent='Edit special'; $('#spSave').textContent='Save changes'; $('#spCancel').hidden=false;
    $('#specialForm').scrollIntoView({behavior:'smooth'});
  }
  if(del){
    if(!del.dataset.sure){ del.dataset.sure='1'; del.textContent='Sure?'; setTimeout(()=>{ if(del.isConnected){ delete del.dataset.sure; del.textContent='Delete'; } },4000); return; }
    try{ await api('/api/admin/specials/'+del.dataset.sdel,{method:'DELETE'}); toast('Special deleted'); loadSpecials(); }
    catch(err){ toast(err.message); }
  }
});

// ---------- staff ----------
$('#staffForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const body={ displayName:$('#stName').value.trim(), username:$('#stUser').value.trim(), password:$('#stPass').value };
  try{ const r=await api('/api/auth/staff',{method:'POST',body:JSON.stringify(body)}); toast(r.message); e.target.reset(); }
  catch(err){ toast(err.message); }
});

// ---------- start ----------
session.get() ? startApp() : showLogin();
}
