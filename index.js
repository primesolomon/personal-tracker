const $ = id => document.getElementById(id);
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};

let tasks = store.get('tasks', [
  {id:1,t:'Morning exercise',time:'7:00 AM',done:true},
  {id:2,t:'Read 20 pages',time:'6:30 PM',done:false},
  {id:3,t:'Data structures practice',time:'10:00 AM',done:true},
  {id:4,t:'Review landing page copy',time:'2:30 PM',done:false},
  {id:5,t:'Build dashboard components',time:'4:00 PM',done:false}
]);
let water = store.get('water', 5);
let mins = store.get('mins', 165);
let showAll = false, query = '';

const CHECK = '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>';

function esc(s){ return s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

function render(){
  const list = tasks.filter(x => x.t.toLowerCase().includes(query));
  const shown = showAll ? list : list.slice(0, 5);
  $('list').innerHTML = shown.length ? shown.map(x =>
    `<li class="${x.done ? 'done' : ''}" data-id="${x.id}">
      <button class="chk" data-act="toggle" aria-label="Toggle ${esc(x.t)}">${CHECK}</button>
      <div class="tx"><b>${esc(x.t)}</b><span>${x.time}</span></div>
      <button class="del" data-act="del" aria-label="Delete ${esc(x.t)}">${TRASH}</button>
    </li>`).join('') : '<li class="empty">No tasks found. Add one with the + button.</li>';

  const d = tasks.filter(x => x.done).length, n = tasks.length;
  const p = n ? Math.round(d / n * 100) : 0;
  $('done').textContent = d; $('total').textContent = n;
  $('tbar').style.width = p + '%';
  $('pct').textContent = p + '%';
  $('arc').style.strokeDashoffset = 144.5 * (1 - p / 100);
  $('viewAll').textContent = showAll ? 'Show less' : 'View all';

  $('wv').textContent = water;
  $('dots').innerHTML = Array.from({length:8}, (_, i) => `<i class="${i < water ? 'on' : ''}"></i>`).join('');
  $('tv').innerHTML = `${Math.floor(mins / 60)}h<small>${mins % 60}m</small>`;
  $('navCount').textContent = tasks.filter(x => !x.done).length;
  store.set('tasks', tasks); store.set('water', water); store.set('mins', mins);
}

$('list').addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  const id = +b.closest('li').dataset.id;
  if(b.dataset.act === 'toggle') tasks = tasks.map(x => x.id === id ? {...x, done: !x.done} : x);
  if(b.dataset.act === 'del') tasks = tasks.filter(x => x.id !== id);
  render();
});

$('q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); render(); });
$('viewAll').onclick = () => { showAll = !showAll; render(); };
const modal = $('modal');
const openModal = () => { $('mform').reset(); modal.showModal(); $('nt').focus(); };
$('addBtn').onclick = openModal;
$('addLink').onclick = openModal;
$('mclose').onclick = $('mcancel').onclick = () => modal.close();
modal.addEventListener('click', e => { if(e.target === modal) modal.close(); });
$('mform').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('nt').value.trim(); if(!t) return;
  let time = 'Anytime';
  if($('ntime').value){
    const [hh, mm] = $('ntime').value.split(':').map(Number);
    time = `${hh % 12 || 12}:${String(mm).padStart(2,'0')} ${hh < 12 ? 'AM' : 'PM'}`;
  }
  tasks.push({id: Date.now(), t, c: $('nc').value, time, done:false});
  showAll = true; modal.close(); render();
});

/* Side menu */
const side = $('side'), scrim = $('scrim');
function openSide(o){
  side.classList.toggle('open', o); scrim.classList.toggle('open', o);
  side.setAttribute('aria-hidden', !o); $('menuBtn').setAttribute('aria-expanded', o);
}
$('menuBtn').onclick = () => openSide(true);
scrim.onclick = () => openSide(false);
document.addEventListener('keydown', e => { if(e.key === 'Escape') openSide(false); });
side.addEventListener('click', e => {
  const a = e.target.closest('[data-go]'); if(!a) return;
  side.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n === a));
  openSide(false);
  const t = a.dataset.go === 'top' ? document.body : document.querySelector(a.dataset.go);
  t.scrollIntoView({behavior:'smooth', block:'start'});
});

$('water').onclick = () => { water = water >= 8 ? 0 : water + 1; render(); };

let tick = null;
$('timer').onclick = () => {
  if(tick){ clearInterval(tick); tick = null; $('tn').textContent = 'Paused. Tap to resume'; return; }
  $('tn').textContent = 'Running. Tap to pause';
  tick = setInterval(() => { mins++; render(); }, 60000);
};

$('theme').onclick = () => {
  const r = document.documentElement;
  const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = dark ? 'light' : 'dark';
};

const h = new Date().getHours();
$('greet').textContent = h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.';
$('date').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
render();

/* Habit rhythm */
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
let week = store.get('week', [1,1,1,1,1,0,0]);
function renderWeek(){
  $('week').innerHTML = days.map((d,i) =>
    `<div class="day ${week[i] ? 'on' : ''}"><button class="box" data-i="${i}" aria-pressed="${!!week[i]}" aria-label="${d}">${CHECK}</button>${d}</div>`).join('');
  $('hcount').textContent = `${week.reduce((a,b) => a + b, 0)} of 7 days`;
  store.set('week', week);
}
$('week').addEventListener('click', e => {
  const b = e.target.closest('.box'); if(!b) return;
  week[+b.dataset.i] ^= 1; renderWeek();
});
renderWeek();

/* Focus timer */
const TOTAL = 25 * 60, C = 326.7;
let left = TOTAL, ft = null;
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
function drawFocus(){
  $('ftime').textContent = fmt(left);
  $('farc').style.strokeDashoffset = C * (1 - left / TOTAL);
}
function stopFocus(label){
  clearInterval(ft); ft = null;
  $('fstate').textContent = label;
  $('fstart').querySelector('span').textContent = left === TOTAL ? 'Start focus' : 'Resume';
}
$('fstart').onclick = () => {
  if(ft){ stopFocus('Paused'); return; }
  if(left <= 0) left = TOTAL;
  $('fstate').textContent = 'Stay focused';
  $('fstart').querySelector('span').textContent = 'Pause';
  ft = setInterval(() => {
    left--; drawFocus();
    if(left <= 0){ left = 0; drawFocus(); stopFocus('Session complete'); $('fstart').querySelector('span').textContent = 'Start again'; mins += 25; render(); }
  }, 1000);
};
$('freset').onclick = () => { left = TOTAL; drawFocus(); stopFocus('Ready to focus?'); };
drawFocus();

/* Goals */
const ICONS = {
  code:'<svg viewBox="0 0 24 24"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>',
  rocket:'<svg viewBox="0 0 24 24"><path d="M5 19c0-3 1-4 3-5M14 4c4 0 6 2 6 6-2 4-5 6-9 7l-4-4c1-4 3-7 7-9zM9 15l-4 4"/></svg>',
  book:'<svg viewBox="0 0 24 24"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/></svg>'
};
let goals = store.get('goals2', [
  {n:'Ship portfolio v2',u:'milestones',t:5,p:60,i:'code',c:'#6d4aea'},
  {n:'MVP launch',u:'tasks',t:10,p:70,i:'rocket',c:'#e0702b'},
  {n:'JavaScript course',u:'lessons',t:24,p:75,i:'book',c:'#1f9d62'}
]);
function renderGoals(){
  $('goals').innerHTML = goals.map((g, i) => `<li class="goal"><button data-i="${i}" aria-label="Add progress to ${esc(g.n)}">
      <span class="gi" style="background:${g.c}22;color:${g.c}">${ICONS[g.i]}</span>
      <span class="tx"><b>${esc(g.n)}</b><span>${Math.round(g.p / 100 * g.t)} of ${g.t} ${g.u}</span></span>
      <span class="gp" style="color:${g.c}">${g.p}%</span></button>
      <div class="track"><i style="width:${g.p}%;background:${g.c}"></i></div></li>`).join('');
  store.set('goals2', goals);
}
$('goals').addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  const g = goals[+b.dataset.i];
  g.p = g.p >= 100 ? 0 : Math.min(100, g.p + 10); renderGoals();
});
renderGoals();