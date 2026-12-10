/* =====================================================================
   THE FOX: a little guide with tips and a happy-hour clock
   Loaded after app.js. Everything here is optional fun: if this file
   is missing, the rest of the website still works.
   ===================================================================== */
(() => {
  const $ = s => document.querySelector(s);

  /* ---------- 1. Build the fox guide (bottom-left corner) ---------- */
  const guide = document.createElement('div');
  guide.className = 'foxguide';
  guide.innerHTML = `
    <div class="foxbubble" id="foxBubble" role="status" aria-live="polite">
      <button class="foxx" type="button" aria-label="Close">×</button>
      <p id="foxSay"></p>
      <div class="foxclock" id="foxClock"></div>
    </div>
    <button class="foxbtn" id="foxBtn" type="button" aria-label="Talk to the Silver Fox">
      <img src="img/fox-head.png" alt="">
    </button>`;
  document.body.appendChild(guide);

  const bubble = $('#foxBubble'), say = $('#foxSay');
  let hideT;
  const speak = (text, ms = 6500) => {
    say.innerHTML = text;
    bubble.classList.add('show');
    guide.classList.add('talk');
    clearTimeout(hideT);
    setTimeout(() => guide.classList.remove('talk'), 900);
    if (ms) hideT = setTimeout(() => bubble.classList.remove('show'), ms);
  };
  guide.querySelector('.foxx').addEventListener('click', () => bubble.classList.remove('show'));

  /* ---------- 2. Section-by-section tips (said once per visit) ---------- */
  const LINES = {
    about:   "Psst. I'm the Silver Fox. Lee &amp; Duncan opened my den in December 2024. Stick with me, I'll show you around.",
    company: "These are our regulars. Good food, good company — that's the whole secret.",
    food:    "Hungry yet? Wait till you see the menu.",
    specials:"Can't decide? Ask me to pick for you. I'm very wise. And a bit greedy.",
    menu:    "Hungry? Tap a category to open the menu. It pops up, so you won't lose your place.",
    tour:    "Have a little look around before you visit. Those are real clips from this week.",
    poolbar: "Got a party coming up? The Pool Bar side can be all yours. Ask Lee & Duncan.",
    book:    "Pick a day, watch the walk-through of each area, then tap the table you like.",
    visit:   "6 Pine Road. Look for the silver fox on the sign. That's me. Handsome, right?"
  };
  const said = new Set();
  const small = () => innerWidth < 760;   // on phones the fox only talks when you tap it
  const talkIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const id = en.target.id;
      if (en.isIntersecting && LINES[id] && !said.has(id) && !small()) {
        said.add(id);
        speak(LINES[id]);
      }
    });
  }, { threshold: .35 });
  Object.keys(LINES).forEach(id => { const el = document.getElementById(id); if (el) talkIO.observe(el); });

  /* ---------- 3. Click the fox: it repeats the tip for where you are ---------- */
  let current = 'about';
  const whereIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) current = en.target.id; }), { rootMargin: '-45% 0px -45% 0px' });
  Object.keys(LINES).forEach(id => { const el = document.getElementById(id); if (el) whereIO.observe(el); });
  $('#foxBtn').addEventListener('click', () => {
    if (bubble.classList.contains('show')) { bubble.classList.remove('show'); return; }
    speak(LINES[current] || LINES.about, 8000);
  });

  /* ---------- 4. Happy-hour clock (in the fox's bubble) ---------- */
  const clock = $('#foxClock');
  const tick = () => {
    const d = new Date();
    const t = d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
    clock.innerHTML = `<span class="hh">${t}</span> Is it happy hour? <b>Yes.</b> It always is.`;
  };
  tick(); setInterval(tick, 20000);

  /* ---------- On phones, step aside while you book (the booking buttons sit at the bottom) ---------- */
  const bookSec=document.getElementById('book');
  if(bookSec) new IntersectionObserver(es=>es.forEach(en=>guide.classList.toggle('away', en.isIntersecting && small())),{threshold:.15}).observe(bookSec);

  /* ---------- 5. First hello ---------- */
  setTimeout(() => { if (!said.size && !small()) speak("Hello! I'm the Silver Fox. Click me any time for a tip.", 6000); }, 2500);
})();
