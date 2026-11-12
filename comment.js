// Shortcut: get an element by its id
const $ = id => document.getElementById(id);
// Wrapper around localStorage so data survives page reloads
const store = {
  // Read a saved value; return default d if missing or storage fails
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  // Save a value as JSON; ignore errors (e.g. storage blocked)
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};

// Task list: load saved tasks or start with these sample ones
// Today's date
// Today's date
const today = new Date().toDateString();

// Check when tasks were last reset
const lastReset = localStorage.getItem('lastResetDate');

/* STREAK TRACKER */
let streak = store.get('streak', 1);
let bestStreak = store.get('bestStreak', 1);
const lastVisit = store.get('lastVisit', null);

if (lastVisit) {
  const diffDays = Math.floor(
    (new Date(today) - new Date(lastVisit)) /
    (1000 * 60 * 60 * 24)
  );

  if (diffDays === 1) {
    streak++;
  } else if (diffDays > 1) {
    if (streak > bestStreak) {
      bestStreak = streak;
    }
    streak = 1;
  }
}

if (streak > bestStreak) {
  bestStreak = streak;
}
// Update streak display
store.set('streak', streak);
store.set('bestStreak', bestStreak);
store.set('lastVisit', today);
let tasks = store.get('tasks', [
  { id: 1, t: 'Morning exercise', time: '7:00 AM', done: false },
  { id: 2, t: 'Read 20 pages', time: '6:30 PM', done: false },
  { id: 3, t: 'Coding and developement pratice', time: '10:00 AM', done: false },
  { id: 4, t: 'Accounting classes & revision', time: '5:30 PM', done: false },
  { id: 5, t: 'Improve on techstach', time: '4:00 PM', done: false }
]);

// If it's a new day, reset all tasks
if (lastReset !== today) {
  tasks = tasks.map(task => ({
    ...task,
    done: false
  }));

  store.set('tasks', tasks);
  localStorage.setItem('lastResetDate', today);
}
// Glasses of water drunk (default -1)
let water = store.get('water', 0);
// Minutes of focus time logged (default 120 = 2 hrs)
let mins = store.get('mins', 120);
// UI state: whether to show all tasks, and the current search text
let showAll = false, query = '';

// SVG icon markup for the checkmark button
const CHECK = '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>';
// SVG icon markup for the delete (trash) button
const TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>';

// Escape special HTML characters so user text can't inject HTML
function esc(s){ return s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

// Redraw the whole UI from the current state
function render(){
  // Keep only tasks whose title matches the search query
  const list = tasks.filter(x => x.t.toLowerCase().includes(query));
  // Show everything if expanded, otherwise only the first 5
  const shown = showAll ? list : list.slice(0, 5);
  // Build the task list HTML, or an "empty" message if nothing matches
  $('list').innerHTML = shown.length ? shown.map(x =>
    // One list item per task; "done" class styles completed ones
    `<li class="${x.done ? 'done' : ''}" data-id="${x.id}">
      <!-- Button to toggle done/undone -->
      <button class="chk" data-act="toggle" aria-label="Toggle ${esc(x.t)}">${CHECK}</button>
      <!-- Task title and time -->
      <div class="tx"><b>${esc(x.t)}</b><span>${x.time}</span></div>
      <!-- Button to delete the task -->
      <button class="del" data-act="del" aria-label="Delete ${esc(x.t)}">${TRASH}</button>
    </li>`).join('') : '<li class="empty">No tasks found. Add one with the + button.</li>';

  // d = completed count, n = total count
  const d = tasks.filter(x => x.done).length, n = tasks.length;
  // Completion percentage (0 if there are no tasks)
  const p = n ? Math.round(d / n * 100) : 0;
  // Show the done and total counts
  $('done').textContent = d; $('total').textContent = n;
  // Fill the progress bar to p%
  $('tbar').style.width = p + '%';
  // Show the percentage as text
  $('pct').textContent = p + '%';
  // Move the circular progress arc (144.5 = full circle length)
  $('arc').style.strokeDashoffset = 144.5 * (1 - p / 100);
  // Toggle the button label between "Show less" and "View all"
  $('viewAll').textContent = showAll ? 'Show less' : 'View all';

  // Show the water glass count
  $('wv').textContent = water;
  // Draw 8 dots; the first `water` dots are marked "on"
  $('dots').innerHTML = Array.from({length:8}, (_, i) => `<i class="${i < water ? 'on' : ''}"></i>`).join('');
  // Show time as hours and minutes
  $('tv').innerHTML = `${Math.floor(mins / 60)}h<small>${mins % 60}m</small>`;
  // Show the number of unfinished tasks in the nav badge
  $('navCount').textContent = tasks.filter(x => !x.done).length;
  // Save all state to localStorage
  store.set('tasks', tasks); store.set('water', water); store.set('mins', mins);
}

// One click listener on the list (event delegation) for toggle/delete buttons
$('list').addEventListener('click', e => {
  // Find the clicked button; do nothing if the click wasn't on one
  const b = e.target.closest('button'); if(!b) return;
  // Get the task id from the parent <li>
  const id = +b.closest('li').dataset.id;
  // Toggle: flip the done flag of the matching task
  if(b.dataset.act === 'toggle') tasks = tasks.map(x => x.id === id ? {...x, done: !x.done} : x);
  // Delete: remove the matching task
  if(b.dataset.act === 'del') tasks = tasks.filter(x => x.id !== id);
  // Redraw the UI
  render();
});

// Search box: update the query (trimmed, lowercase) and redraw
$('q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); render(); });
// "View all" button: flip between showing all or 5 tasks
$('viewAll').onclick = () => { showAll = !showAll; render(); };
// Reference to the add-task dialog
const modal = $('modal');
// Open the dialog: clear the form, show it, focus the title input
const openModal = () => { $('mform').reset(); modal.showModal(); $('nt').focus(); };
// Both add buttons open the dialog
$('addBtn').onclick = openModal;
$('addLink').onclick = openModal;
// Close and cancel buttons close the dialog
$('mclose').onclick = $('mcancel').onclick = () => modal.close();
// Clicking the dark backdrop (outside the dialog box) closes it
modal.addEventListener('click', e => { if(e.target === modal) modal.close(); });
// When the add-task form is submitted
$('mform').addEventListener('submit', e => {
  // Stop the page from reloading
  e.preventDefault();
  // Get the trimmed title; ignore empty titles
  const t = $('nt').value.trim(); if(!t) return;
  // Default time label if none is chosen
  let time = 'Anytime';
  // If a time was picked, convert it from 24h to 12h format
  if($('ntime').value){
    // Split "HH:MM" into hour and minute numbers
    const [hh, mm] = $('ntime').value.split(':').map(Number);
    // Build e.g. "2:30 PM" (hh % 12 || 12 turns 0 into 12)
    time = `${hh % 12 || 12}:${String(mm).padStart(2,'0')} ${hh < 12 ? 'AM' : 'PM'}`;
  }
  // Add the new task (unique id from timestamp, category from the form)
  tasks.push({id: Date.now(), t, c: $('nc').value, time, done:false});
  // Show all tasks so the new one is visible, close the dialog, redraw
  showAll = true; modal.close(); render();
});

/* Side menu */
// References to the side panel and the dark overlay behind it
const side = $('side'), scrim = $('scrim');
// Open (true) or close (false) the side menu
function openSide(o){
  // Add/remove the "open" class on panel and overlay
  side.classList.toggle('open', o); scrim.classList.toggle('open', o);
  // Update accessibility attributes
  side.setAttribute('aria-hidden', !o); $('menuBtn').setAttribute('aria-expanded', o);
}
// Menu button opens the side panel
$('menuBtn').onclick = () => openSide(true);
// Clicking the overlay closes it
scrim.onclick = () => openSide(false);
// Pressing Escape closes it
document.addEventListener('keydown', e => { if(e.key === 'Escape') openSide(false); });
// Handle clicks on menu links
side.addEventListener('click', e => {
  // Find the clicked item that has a data-go target; ignore others
  const a = e.target.closest('[data-go]'); if(!a) return;
  // Mark only the clicked item as the active nav link
  side.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n === a));
  // Close the menu
  openSide(false);
  // Target is the page top, or the section matching the selector
  const t = a.dataset.go === 'top' ? document.body : document.querySelector(a.dataset.go);
  // Smoothly scroll to that target
  t.scrollIntoView({behavior:'smooth', block:'start'});
});

// Water card: add one glass per click, reset to 0 after reaching 8
$('water').onclick = () => { water = water >= 8 ? 0 : water + 1; render(); };

// Holds the interval id of the tracking timer (null = not running)
let tick = null;
// Time-tracking card click handler
$('timer').onclick = () => {
  // If running: stop it and show the paused message
  if(tick){ clearInterval(tick); tick = null; $('tn').textContent = 'Paused. Tap to resume'; return; }
  // Otherwise start: update the status message
  $('tn').textContent = 'Running. Tap to pause';
  // Add 1 minute every 60 seconds and redraw
  tick = setInterval(() => { mins++; render(); }, 60000);
};

// Theme button: switch between light and dark mode
$('theme').onclick = () => {
  // The <html> element stores the theme in data-theme
  const r = document.documentElement;
  // Work out if currently dark: use saved theme, else the system preference
  const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  // Switch to the opposite theme
  r.dataset.theme = dark ? 'light' : 'dark';
};

// Current hour (0-23)
const h = new Date().getHours();
// Greeting based on time of day
$('greet').textContent = h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.';
// Show today's date, e.g. "Thursday, November 12"
$('date').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
// First draw of the UI
render();

/* Habit rhythm */
// Day labels for the weekly habit tracker
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
// Load saved week (1 = habit done, 0 = not done)
let week = store.get('week', [1,1,1,1,1,0,0]);
// Draw the weekly habit row
function renderWeek(){
  // One checkbox button per day, styled "on" if done
  $('week').innerHTML = days.map((d,i) =>
    `<div class="day ${week[i] ? 'on' : ''}"><button class="box" data-i="${i}" aria-pressed="${!!week[i]}" aria-label="${d}">${CHECK}</button>${d}</div>`).join('');
  // Show how many days are done
  $('hcount').textContent = `${week.reduce((a,b) => a + b, 0)} of 7 days`;
  // Save the week
  store.set('week', week);
}
// Clicking a day box
$('week').addEventListener('click', e => {
  // Find the clicked box; ignore other clicks
  const b = e.target.closest('.box'); if(!b) return;
  // Flip that day between 0 and 1 (XOR), then redraw
  week[+b.dataset.i] ^= 1; renderWeek();
});
// First draw of the week
renderWeek();

/* Focus timer */
// TOTAL = 25 minutes in seconds; C = circumference of the progress ring
const TOTAL = 25 * 60, C = 326.7;
// left = seconds remaining; ft = interval id (null = not running)
let left = TOTAL, ft = null;
// Format seconds as MM:SS
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
// Update the timer display and ring
function drawFocus(){
  // Show remaining time
  $('ftime').textContent = fmt(left);
  // Ring empties as time runs down
  $('farc').style.strokeDashoffset = C * (1 - left / TOTAL);
}
// Stop the timer and set the status label
function stopFocus(label){
  // Stop the interval
  clearInterval(ft); ft = null;
  // Show the status text
  $('fstate').textContent = label;
  // Button says "Start focus" if untouched, otherwise "Resume"
  $('fstart').querySelector('span').textContent = left === TOTAL ? 'Start focus' : 'Resume';
}
// Start/Pause button
$('fstart').onclick = () => {
  // If running, pause it
  if(ft){ stopFocus('Paused'); return; }
  // If finished, reset to a full session
  if(left <= 0) left = TOTAL;
  // Update status and button text
  $('fstate').textContent = 'Stay focused';
  $('fstart').querySelector('span').textContent = 'Pause';
  // Tick every second
  ft = setInterval(() => {
    // Count down one second and redraw
    left--; drawFocus();
    // When done: stop, update labels, add 25 minutes to tracked time
    if(left <= 0){ left = 0; drawFocus(); stopFocus('Session complete'); $('fstart').querySelector('span').textContent = 'Start again'; mins += 25; render(); }
  }, 1000);
};
// Reset button: back to 25:00 and stop
$('freset').onclick = () => { left = TOTAL; drawFocus(); stopFocus('Ready to focus?'); };
// First draw of the timer
drawFocus();

/* Goals */
// SVG icons available for goals
const ICONS = {
  code:'<svg viewBox="0 0 24 24"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>',
  rocket:'<svg viewBox="0 0 24 24"><path d="M5 19c0-3 1-4 3-5M14 4c4 0 6 2 6 6-2 4-5 6-9 7l-4-4c1-4 3-7 7-9zM9 15l-4 4"/></svg>',
  book:'<svg viewBox="0 0 24 24"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/></svg>'
};
// Goals: n=name, u=unit, t=total, p=percent done, i=icon, c=color
let goals = store.get('goals2', [
  {n:'Ship portfolio v2',u:'milestones',t:5,p:60,i:'code',c:'#6d4aea'},
  {n:'MVP launch',u:'tasks',t:10,p:70,i:'rocket',c:'#e0702b'},
  {n:'JavaScript course',u:'lessons',t:24,p:75,i:'book',c:'#1f9d62'}
]);
// Draw the goals list
function renderGoals(){
  // One item per goal: icon, name, "x of y" progress, percent, and a progress bar
  $('goals').innerHTML = goals.map((g, i) => `<li class="goal"><button data-i="${i}" aria-label="Add progress to ${esc(g.n)}">
      <span class="gi" style="background:${g.c}22;color:${g.c}">${ICONS[g.i]}</span>
      <span class="tx"><b>${esc(g.n)}</b><span>${Math.round(g.p / 100 * g.t)} of ${g.t} ${g.u}</span></span>
      <span class="gp" style="color:${g.c}">${g.p}%</span></button>
      <div class="track"><i style="width:${g.p}%;background:${g.c}"></i></div></li>`).join('');
  // Save goals
  store.set('goals2', goals);
}
// Clicking a goal adds progress
$('goals').addEventListener('click', e => {
  // Find the clicked button; ignore other clicks
  const b = e.target.closest('button'); if(!b) return;
  // Get the goal at the clicked index
  const g = goals[+b.dataset.i];
  // Add 10% (max 100); wrap back to 0 once it's complete
  g.p = g.p >= 100 ? 0 : Math.min(100, g.p + 10); renderGoals();
});
// First draw of the goals
renderGoals();