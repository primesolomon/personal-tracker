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

/* Movement streak */
const keyForDate = date =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const todayKey = keyForDate(new Date());
const savedMovementDays = store.get('movementDays', []);
const movementDays = new Set(Array.isArray(savedMovementDays)
  ? savedMovementDays.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day))
  : []);
const previousDayKey = key => {
  const [year, month, day] = key.split('-').map(Number);
  return keyForDate(new Date(year, month - 1, day - 1));
};
let streak = 0;
let bestStreak = 0;

function updateMovementStreak(){
  const startKey = movementDays.has(todayKey) ? todayKey : previousDayKey(todayKey);
  let cursorKey = startKey;
  streak = 0;
  while(movementDays.has(cursorKey)){
    streak++;
    cursorKey = previousDayKey(cursorKey);
  }

  let run = 0;
  let lastKey = null;
  bestStreak = 0;
  [...movementDays].sort().forEach(key => {
    run = lastKey && previousDayKey(key) === lastKey ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    lastKey = key;
  });

  store.set('movementDays', [...movementDays]);
  store.set('streak', streak);
  store.set('bestStreak', bestStreak);
}
updateMovementStreak();
let tasks = store.get('tasks', [
  { id: 1, t: 'Daily activation & music', time: '7:00 AM', done: false },
  { id: 2, t: 'Read 20 pages', time: '7:30 PM', done: false },
  { id: 3, t: 'Coding and developement pratice', time: '8:00 AM', done: false },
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
  $('streakCount').textContent = streak;
  $('bestStreak').textContent = bestStreak;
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
  $('studyLogged').textContent = `Logged: ${Math.floor(mins / 60)}h ${mins % 60}m`;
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
const adminDialog = $('adminDialog');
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
  const admin = e.target.closest('[data-admin]');
  const a = e.target.closest('[data-go]');
  if(!admin && !a) return;
  // Mark only the clicked item as the active nav link
  const selected = admin || a;
  side.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n === selected));
  // Close the menu
  openSide(false);
  if(admin){
    adminDialog.showModal();
    $('goalName').focus();
    return;
  }
  // Target is the page top, or the section matching the selector
  const t = a.dataset.go === 'top' ? document.body : document.querySelector(a.dataset.go);
  // Smoothly scroll to that target
  t.scrollIntoView({behavior:'smooth', block:'start'});
});
$('adminClose').onclick = () => adminDialog.close();
adminDialog.addEventListener('click', e => { if(e.target === adminDialog) adminDialog.close(); });

// Water card: add one glass per click, reset to 0 after reaching 8
$('water').onclick = () => { water = water >= 8 ? 0 : water + 1; render(); };

// Customizable countdown for the Study time card
const savedStudyDuration = store.get('studyDurationMinutes', 30);
let studyDurationMinutes = Number.isSafeInteger(savedStudyDuration) && savedStudyDuration > 0 &&
  Number.isSafeInteger(savedStudyDuration * 60) ? savedStudyDuration : 30;
let studyTotalSeconds = studyDurationMinutes * 60;
let studyRemainingSeconds = studyTotalSeconds;
let studyTick = null;
$('studyMinutes').value = studyDurationMinutes;

function drawStudyTimer(){
  $('studyTimerValue').textContent = `${String(Math.floor(studyRemainingSeconds / 60)).padStart(2, '0')}:${String(studyRemainingSeconds % 60).padStart(2, '0')}`;
}

function applyStudyDuration(){
  const minutes = Number($('studyMinutes').value);
  if(!Number.isSafeInteger(minutes) || minutes < 1 || !Number.isSafeInteger(minutes * 60)){
    $('tn').textContent = 'Enter a positive whole number of minutes.';
    return false;
  }
  studyDurationMinutes = minutes;
  studyTotalSeconds = minutes * 60;
  studyRemainingSeconds = studyTotalSeconds;
  store.set('studyDurationMinutes', studyDurationMinutes);
  drawStudyTimer();
  $('tn').textContent = `Set for ${minutes} minute${minutes === 1 ? '' : 's'}`;
  return true;
}

$('studySet').onclick = applyStudyDuration;
$('studyStart').onclick = () => {
  if(studyTick){
    clearInterval(studyTick);
    studyTick = null;
    $('studyMinutes').disabled = false;
    $('studySet').disabled = false;
    $('studyStart').textContent = 'Resume';
    $('tn').textContent = 'Paused. Tap to resume';
    return;
  }
  if(Number($('studyMinutes').value) !== studyDurationMinutes && !applyStudyDuration()) return;
  if(studyRemainingSeconds <= 0){
    studyRemainingSeconds = studyTotalSeconds;
    drawStudyTimer();
  }
  $('studyMinutes').disabled = true;
  $('studySet').disabled = true;
  $('studyStart').textContent = 'Pause';
  $('tn').textContent = 'Studying...';
  studyTick = setInterval(() => {
    studyRemainingSeconds--;
    drawStudyTimer();
    if(studyRemainingSeconds <= 0){
      studyRemainingSeconds = 0;
      drawStudyTimer();
      clearInterval(studyTick);
      studyTick = null;
      $('studyMinutes').disabled = false;
      $('studySet').disabled = false;
      $('studyStart').textContent = 'Start again';
      $('tn').textContent = 'Session complete';
      mins += studyDurationMinutes;
      render();
    }
  }, 1000);
};
$('studyReset').onclick = () => {
  clearInterval(studyTick);
  studyTick = null;
  studyRemainingSeconds = studyTotalSeconds;
  drawStudyTimer();
  $('studyMinutes').disabled = false;
  $('studySet').disabled = false;
  $('studyStart').textContent = 'Start';
  $('tn').textContent = 'Ready to study';
};
drawStudyTimer();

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
// Draw the weekly habit row
function renderWeek(){
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const weekDates = days.map((_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + i);
    return keyForDate(date);
  });

  $('week').innerHTML = days.map((day, i) => {
    const dateKey = weekDates[i];
    const completed = movementDays.has(dateKey);
    const isToday = dateKey === todayKey;
    return `<div class="day ${completed ? 'on' : ''}"><button class="box" data-date="${dateKey}" aria-pressed="${completed}" aria-label="${day}, ${dateKey}"${isToday ? '' : ' disabled'}>${CHECK}</button>${day}</div>`;
  }).join('');
  $('hcount').textContent = `${weekDates.filter(date => movementDays.has(date)).length} of 7 days`;
}
// Clicking a day box
$('week').addEventListener('click', e => {
  const b = e.target.closest('.box'); if(!b) return;
  if(b.disabled || b.dataset.date !== todayKey) return;
  if(movementDays.has(todayKey)) movementDays.delete(todayKey);
  else movementDays.add(todayKey);
  updateMovementStreak();
  renderWeek();
  $('streakCount').textContent = streak;
  $('bestStreak').textContent = bestStreak;
});
// First draw of the week
renderWeek();

/* Focus timer */
// C = circumference of the progress ring
const C = 326.7;
const savedFocusDuration = store.get('focusDurationMinutes', 30);
let durationMinutes = Number.isSafeInteger(savedFocusDuration) && savedFocusDuration > 0 &&
  Number.isSafeInteger(savedFocusDuration * 60) ? savedFocusDuration : 30;
let totalSeconds = durationMinutes * 60;
// left = seconds remaining; ft = interval id (null = not running)
let left = totalSeconds, ft = null;
$('focusMinutes').value = durationMinutes;
// Format seconds as MM:SS
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
// Update the timer display and ring
function drawFocus(){
  // Show remaining time
  $('ftime').textContent = fmt(left);
  // Ring empties as time runs down
  $('farc').style.strokeDashoffset = C * (1 - left / totalSeconds);
}
// Stop the timer and set the status label
function stopFocus(label){
  // Stop the interval
  clearInterval(ft); ft = null;
  // Show the status text
  $('fstate').textContent = label;
  // Button says "Start focus" if untouched, otherwise "Resume"
  $('fstart').querySelector('span').textContent = left === totalSeconds ? 'Start focus' : 'Resume';
  $('focusMinutes').disabled = false;
  $('fapply').disabled = false;
}
function applyFocusDuration(){
  const minutes = Number($('focusMinutes').value);
  if(!Number.isSafeInteger(minutes) || minutes < 1 || !Number.isSafeInteger(minutes * 60)){
    $('focusDurationStatus').textContent = 'Enter a positive whole number of minutes.';
    return false;
  }
  durationMinutes = minutes;
  totalSeconds = minutes * 60;
  left = totalSeconds;
  store.set('focusDurationMinutes', durationMinutes);
  drawFocus();
  $('fstate').textContent = 'Ready to focus?';
  $('fstart').querySelector('span').textContent = 'Start focus';
  $('focusDurationStatus').textContent = `Session set to ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  return true;
}
$('fapply').onclick = applyFocusDuration;
$('focusMinutes').addEventListener('input', () => { $('focusDurationStatus').textContent = ''; });
// Start/Pause button
$('fstart').onclick = () => {
  // If running, pause it
  if(ft){ stopFocus('Paused'); return; }
  if(Number($('focusMinutes').value) !== durationMinutes && !applyFocusDuration()) return;
  // If finished, reset to a full session
  if(left <= 0){ left = totalSeconds; drawFocus(); }
  // Update status and button text
  $('fstate').textContent = 'Stay focused';
  $('fstart').querySelector('span').textContent = 'Pause';
  $('focusMinutes').disabled = true;
  $('fapply').disabled = true;
  // Tick every second
  ft = setInterval(() => {
    // Count down one second and redraw
    left--; drawFocus();
    // When done: stop, update labels, and add the completed duration to tracked time
    if(left <= 0){ left = 0; drawFocus(); stopFocus('Session complete'); $('fstart').querySelector('span').textContent = 'Start again'; mins += durationMinutes; render(); }
  }, 1000);
};
// Reset button: back to the selected duration and stop
$('freset').onclick = () => { left = totalSeconds; drawFocus(); stopFocus('Ready to focus?'); };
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
  {n:'Software engineering practice',u:'days',t:5,p:0,i:'code',c:'#6d4aea'},
  {n:'Tech knowledge +',u:'tasks',t:10,p:0,i:'rocket',c:'#e0702b'},
  {n:'Current short course',u:'lessons',t:24,p:0,i:'book',c:'#1f9d62'},
  {n:'Personal project work',u:'days',t:5,p:0,i:'code',c:'#e11b77'},
]);
// Draw the goals list
function renderGoals(){
  // One item per goal: icon, name, "x of y" progress, percent, and a progress bar
  $('goals').innerHTML = goals.map((g, i) => `<li class="goal"><div class="goal-controls">
      <button class="goal-progress" data-act="progress" data-i="${i}" aria-label="Add progress to ${esc(g.n)}">
        <span class="gi" style="background:${g.c}22;color:${g.c}">${ICONS[g.i]}</span>
        <span class="tx"><b>${esc(g.n)}</b><span class="goal-kind">${g.kind === 'project' ? 'Project' : 'Goal'}</span><span>${Math.round(g.p / 100 * g.t)} of ${g.t} ${g.u}</span></span>
        <span class="gp" style="color:${g.c}">${Math.round(g.p)}%</span>
      </button>
      <button class="goal-delete" data-act="delete" data-i="${i}" aria-label="Delete ${esc(g.n)}">${TRASH}</button>
    </div>
      <div class="track"><i style="width:${g.p}%;background:${g.c}"></i></div></li>`).join('');
  // Save goals
  store.set('goals2', goals);
}
// Clicking a goal adds progress
$('goals').addEventListener('click', e => {
  // Find the clicked button; ignore other clicks
  const b = e.target.closest('button'); if(!b) return;
  const index = +b.dataset.i;
  if(b.dataset.act === 'delete'){
    goals.splice(index, 1);
    renderGoals();
    return;
  }
  if(b.dataset.act !== 'progress') return;
  const g = goals[index];
  if(!g) return;
  // Add one unit of progress; wrap back to 0 once it's complete
  g.p = g.p >= 100 ? 0 : Math.min(100, (Math.round(g.p / 100 * g.t) + 1) / g.t * 100);
  renderGoals();
});
// First draw of the goals
renderGoals();

$('goalForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('goalName').value.trim();
  const days = Number($('goalDays').value);
  const kind = $('goalType').value;
  if(!name) return;
  if(!Number.isSafeInteger(days) || days < 1){
    $('goalFormStatus').textContent = 'Target days must be a positive whole number.';
    $('goalDays').focus();
    return;
  }

  const isProject = kind === 'project';
  goals.push({
    n:name,
    u:'days',
    t:days,
    p:0,
    i:isProject ? 'rocket' : 'code',
    c:isProject ? '#e0702b' : '#6d4aea',
    kind:isProject ? 'project' : 'goal'
  });
  renderGoals();
  $('goalForm').reset();
  $('goalFormStatus').textContent = `Added "${name}" as a ${isProject ? 'project' : 'goal'} with a ${days}-day target.`;
});
/* ==========================
   CALENDAR
========================== */
/* ==========================
   MINI CALENDAR
========================== */
/* ==========================
   MINI CALENDAR
========================== */

const monthNames = [
    "JAN","FEB","MAR","APR","MAY","JUN",
    "JUL","AUG","SEP","OCT","NOV","DEC"
];

const weekdayNames = [
    "MON",
    "TUE",
    "WED",
    "THU",
    "FRI",
    "SAT",
    "SUN"
];

// Current date
let currentDate = new Date();

let currentMonth = currentDate.getMonth();
let currentYear = currentDate.getFullYear();

// Today's date selected by default
const savedSelectedCalendarDay = store.get(
    'selectedCalendarDay',
    currentDate.getDate()
);
const currentMonthDays = new Date(currentYear, currentMonth + 1, 0).getDate();
let selectedCalendarDay = Number.isInteger(savedSelectedCalendarDay) &&
    savedSelectedCalendarDay >= 1 &&
    savedSelectedCalendarDay <= currentMonthDays
    ? savedSelectedCalendarDay
    : currentDate.getDate();

// Saved notes
let calendarNotes = store.get(
    'calendarNotes',
    {}
);
const savedCalendarEvents = store.get('calendarEvents', []);
let calendarEvents = Array.isArray(savedCalendarEvents)
    ? savedCalendarEvents.filter(event =>
        event &&
        typeof event.id === 'string' &&
        typeof event.date === 'string' &&
        typeof event.title === 'string' &&
        typeof event.time === 'string'
    )
    : [];

function calendarDateKey(day){
    return keyForDate(new Date(currentYear, currentMonth, day));
}

/* Draw calendar */
function renderMiniCalendar(){

    const calendar = $('miniCalendar');

    if(!calendar) return;

    const daysInMonth = new Date(
        currentYear,
        currentMonth + 1,
        0
    ).getDate();

    let firstDayOffset =
        new Date(currentYear,currentMonth,1)
        .getDay();

    // Convert Sunday-first to Monday-first
    firstDayOffset =
        firstDayOffset === 0
            ? 6
            : firstDayOffset - 1;

    let html = '';

    // Empty spaces before day 1
    for(let i = 0; i < firstDayOffset; i++){
        html += `
            <div class="calendar-empty"></div>
        `;
    }

    // Month days
    for(let day = 1; day <= daysInMonth; day++){
        const dateKey = calendarDateKey(day);
        const hasEvent = calendarEvents.some(event => event.date === dateKey);

        html += `
            <div
                class="cal-cell ${
                    day === selectedCalendarDay
                    ? 'cal-active'
                    : ''
                } ${hasEvent ? 'has-event' : ''}"
                data-day="${day}"
            >
                ${day}
            </div>
        `;
    }

    calendar.innerHTML = html;

    updateCalendarInfo();
}

/* Update card information */
function updateCalendarInfo(){

    if($('selectedDate')){
        $('selectedDate').textContent =
            selectedCalendarDay;
    }

    if($('calMonth')){
        $('calMonth').textContent =
            monthNames[currentMonth];
    }

    const dateObj = new Date(
        currentYear,
        currentMonth,
        selectedCalendarDay
    );

    let dayIndex = dateObj.getDay();

    dayIndex =
        dayIndex === 0
            ? 6
            : dayIndex - 1;

    if($('dayName')){
        $('dayName').textContent =
            weekdayNames[dayIndex];
    }

    if($('eventText')){
        const dayEvents = calendarEvents.filter(event => event.date === calendarDateKey(selectedCalendarDay));
        $('eventText').textContent =
            dayEvents[0]?.title ||
            calendarNotes[selectedCalendarDay] ||
            'No events';
    }

    $('calendarEventsHeading').textContent =
        `Events for ${weekdayNames[dayIndex]}, ${monthNames[currentMonth]} ${selectedCalendarDay}`;
    const dayEvents = calendarEvents.filter(event => event.date === calendarDateKey(selectedCalendarDay));
    $('calendarEventList').innerHTML = dayEvents.map(event => `
        <li class="calendar-event-item">
            <div class="calendar-event-info"><b>${esc(event.title)}</b><span>Reminder at ${esc(event.time)}</span></div>
            <button class="calendar-event-delete" type="button" data-event-id="${esc(event.id)}" aria-label="Delete event ${esc(event.title)}">Remove</button>
        </li>
    `).join('');
}

function getCalendarEventDueAt(event){
    const [year, month, day] = event.date.split('-').map(Number);
    const [hour, minute] = event.time.split(':').map(Number);
    return new Date(year, month - 1, day, hour, minute).getTime();
}

function checkCalendarReminders(){
    const dueEvents = calendarEvents.filter(event =>
        !event.reminded && getCalendarEventDueAt(event) <= Date.now()
    );
    if(!dueEvents.length) return;

    dueEvents.forEach(event => { event.reminded = true; });
    store.set('calendarEvents', calendarEvents);
    const message = dueEvents.map(event => `${event.title} (${event.time})`).join(', ');
    $('reminderMessage').textContent = `Due now: ${message}`;
    $('reminderToast').hidden = false;

    if(typeof Notification !== 'undefined' && Notification.permission === 'granted'){
        try{
            new Notification(dueEvents.length === 1 ? 'Calendar event due' : 'Calendar events due', {body:message});
        }catch(error){
            console.error('Could not show browser reminder notification', error);
            $('calendarReminderStatus').textContent = 'Desktop alert failed; the in-page reminder is shown.';
        }
    }
}

/* Click a date */
document.addEventListener('click', e => {
    const cell =
        e.target.closest('.cal-cell');
    if(!cell) return;
    selectedCalendarDay =
        Number(cell.dataset.day);
    store.set(
        'selectedCalendarDay',
        selectedCalendarDay
    );
    $('calendarEventStatus').textContent = '';
    renderMiniCalendar();
});

$('calendarEventForm').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('calendarEventTitle').value.trim();
    const time = $('calendarEventTime').value;
    if(!title || !time){
        $('calendarEventStatus').textContent = 'Enter an event name and reminder time.';
        return;
    }

    calendarEvents.push({
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        date: calendarDateKey(selectedCalendarDay),
        title,
        time,
        reminded:false
    });
    store.set('calendarEvents', calendarEvents);
    $('calendarEventForm').reset();
    renderMiniCalendar();
    $('calendarEventStatus').textContent = 'Event added with a reminder.';
    checkCalendarReminders();
});

$('calendarEventList').addEventListener('click', e => {
    const button = e.target.closest('[data-event-id]');
    if(!button) return;
    calendarEvents = calendarEvents.filter(event => event.id !== button.dataset.eventId);
    store.set('calendarEvents', calendarEvents);
    renderMiniCalendar();
});

$('enableReminders').onclick = async () => {
    if(typeof Notification === 'undefined'){
        $('calendarReminderStatus').textContent = 'Browser notifications are unavailable; in-page reminders still work.';
        return;
    }
    if(Notification.permission === 'granted'){
        $('calendarReminderStatus').textContent = 'Browser notifications are enabled.';
        return;
    }
    try{
        const permission = await Notification.requestPermission();
        $('calendarReminderStatus').textContent = permission === 'granted'
            ? 'Browser notifications are enabled.'
            : 'Permission was not granted; in-page reminders still work.';
    }catch(error){
        console.error('Could not request browser notification permission', error);
        $('calendarReminderStatus').textContent = 'Could not enable browser notifications; in-page reminders still work.';
    }
};

$('dismissReminder').onclick = () => { $('reminderToast').hidden = true; };

/* Draw calendar */
renderMiniCalendar();
checkCalendarReminders();
setInterval(checkCalendarReminders, 15000);
document.addEventListener('visibilitychange', checkCalendarReminders);
window.addEventListener('focus', checkCalendarReminders);

/* chatbox */
const gptMessage = document.getElementById("gptMessage");
const gptSend = document.getElementById("gptSend");

if(gptMessage){

    gptMessage.addEventListener("input",()=>{

        gptMessage.style.height = "auto";

        gptMessage.style.height =
            gptMessage.scrollHeight + "px";

        gptSend.style.display =
            gptMessage.value.trim()
            ? "flex"
            : "none";
    });

}

/* mood tracker */
const moodBtns = document.querySelectorAll(".mood-btn");
const currentMood = document.getElementById("currentMood");

const savedMood = localStorage.getItem("todayMood");

if(savedMood){
    currentMood.textContent = `Today's Mood: ${savedMood}`;
}

moodBtns.forEach(btn => {
    btn.addEventListener("click", () => {

        const mood = btn.dataset.mood;

        localStorage.setItem("todayMood", mood);

        currentMood.textContent =
            `Today's Mood: ${mood}`;

        moodBtns.forEach(b =>
            b.classList.remove("active")
        );

        btn.classList.add("active");
        console.log("Mood selected: - comment.js:583", mood);

        updateBuddyMood(mood);

    });
});
function updateBuddyMood(mood){

    const buddyFace =
        document.getElementById("buddyFace");

    const buddyText =
        document.getElementById("buddyStatus");

    const buddyMouth =
        document.getElementById("buddyMouth");

    if(!buddyFace) return;

    if(mood === "😊"){

        buddyFace.style.background =
            "#ffd54f";

        buddyMouth.style.borderTop =
            "none";

        buddyMouth.style.borderBottom =
            "5px solid #111";

        buddyText.textContent =
            "Looking cheerful today!";
    }

    else if(mood === "🙂"){

        buddyFace.style.background =
            "#ffe082";

        buddyText.textContent =
            "Feeling pretty good.";
    }

    else if(mood === "😐"){

        buddyFace.style.background =
            "#bdbdbd";

        buddyText.textContent =
            "Taking it one step at a time.";

        buddyMouth.style.borderTop =
            "none";

        buddyMouth.style.borderBottom =
            "2px solid #111";
    }

    else if(mood === "😔"){

        buddyFace.style.background =
            "#90a4ae";

        buddyText.textContent =
            "Need a little encouragement.";

        buddyMouth.style.borderBottom =
            "none";

        buddyMouth.style.borderTop =
            "5px solid #111";
    }

    else if(mood === "😡"){

        buddyFace.style.background =
            "#ff8a65";

        buddyText.textContent =
            "Take a breath. You've got this.";

        buddyMouth.style.borderBottom =
            "none";

        buddyMouth.style.borderTop =
            "5px solid #111";
    }
}
if(savedMood){
    currentMood.textContent =
        `Today's Mood: ${savedMood}`;

    updateBuddyMood(savedMood);
}

/*chat message*/
const chatMessages =
    document.getElementById("chatMessages");

function addMessage(text,type){

    const msg =
        document.createElement("div");

    msg.className =
        type === "user"
            ? "user-msg"
            : "bot-msg";

    msg.textContent = text;

    chatMessages.appendChild(msg);

    chatMessages.scrollTop =
        chatMessages.scrollHeight;
}

/*ai assistant brain*/
let assistantUserName = store.get('assistantUserName', 'Solomon');
if(typeof assistantUserName !== 'string' || !assistantUserName.trim()){
    assistantUserName = 'Solomon';
}

function getAIReply(message){
    const rawMessage = message.trim();
    let normalized = rawMessage
        .toLowerCase()
        .replace(/[’']/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if(/\b(?:my name is|i am|i'm|call me)\s+solomon\b/i.test(rawMessage)){
        assistantUserName = 'Solomon';
        store.set('assistantUserName', assistantUserName);
        return "Nice to meet you, Solomon! I'll remember your name.";
    }

    if(/^(hi|hello|hey|hiya|howdy|yo|good morning|good afternoon|good evening|morning|evening)( there| solomon| assistant)?$/.test(normalized)){
        return `Hello, ${assistantUserName}! 👋 How can I help with your dashboard today?`;
    }

    if(/^(how are you|how are you doing|whats up|what is up|hows it going)( solomon)?$/.test(normalized)){
        return `I'm doing well, thanks for asking, ${assistantUserName}! What would you like to check?`;
    }

    normalized = normalized.replace(/^(hi|hello|hey|hiya|howdy|yo|good morning|good afternoon|good evening)( there| solomon| assistant)?\s+/, '').trim();

    if(/\b(what is|whats|who is) my name\b|\bwho am i\b/.test(normalized)){
        return `Your name is ${assistantUserName}.`;
    }

    if(/^(help|what can you do|what can you help (me )?with|whats on this page|what is on this page|everything|dashboard overview)$/.test(normalized)){
        return 'I can help with your tasks, daily movement and streak, study and focus timers, water, mood, goals and projects, and calendar events and reminders.';
    }

    if(/\b(mood|feeling)\b/.test(normalized)){
        if(/\b(set|choose|change|select)\b/.test(normalized)){
            return "Choose one of the emoji buttons in Today's Mood to update your mood.";
        }
        const mood = localStorage.getItem('todayMood');
        return mood
            ? `You selected ${mood} for today's mood.`
            : "You haven't selected a mood today.";
    }

    if(/\b(water|drink|glasses)\b/.test(normalized)){
        if(/\b(add|drink|increase)\b/.test(normalized)){
            return 'Click the Water intake card to add a glass. It tracks up to 8 glasses.';
        }
        return `You've logged ${water} of 8 glasses of water today.`;
    }

    if(/\b(streak|movement|habit|exercise)\b/.test(normalized)){
        if(/\b(mark|complete|tick|check|how)\b/.test(normalized)){
            return "In Habit rhythm, only today's movement checkbox can be changed. Completing it updates your streak.";
        }
        const now = new Date();
        const mondayOffset = (now.getDay() + 6) % 7;
        const weekKeys = Array.from({length:7}, (_, i) =>
            keyForDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + i))
        );
        const completedDays = weekKeys.filter(day => movementDays.has(day)).length;
        return `Your movement is checked off ${completedDays} of 7 days this week. Your current streak is ${streak} days; your best is ${bestStreak} days.`;
    }

    if(/\b(progress|overview|dashboard|today)\b/.test(normalized)){
        const done = tasks.filter(task => task.done).length;
        const percentage = tasks.length ? Math.round(done / tasks.length * 100) : 0;
        return `Today's dashboard: ${done} of ${tasks.length} tasks complete (${percentage}%), ${water} glasses of water, and ${mins} study minutes logged.`;
    }

    if(/\b(task|tasks|todo|todos)\b/.test(normalized)){
        if(/\b(add|create|new)\b/.test(normalized)){
            return 'Use the + button at the top or Add a new task below the task list.';
        }
        const done = tasks.filter(task => task.done).length;
        const unfinished = tasks.filter(task => !task.done);
        if(/\b(remaining|left|next|to do)\b/.test(normalized)){
            return unfinished.length
                ? `You have ${unfinished.length} task${unfinished.length === 1 ? '' : 's'} left: ${unfinished.map(task => task.t).join(', ')}.`
                : 'All your tasks are complete. Nice work!';
        }
        return `${done} of ${tasks.length} tasks are completed; ${unfinished.length} remain.`;
    }

    if(/\b(goal|goals|project|projects)\b/.test(normalized)){
        if(/\b(add|create|new)\b/.test(normalized)){
            return 'Open Admin in the sidebar to add a goal or project and choose its target number of days.';
        }
        if(!goals.length) return 'You have no goals or projects yet. Open Admin in the sidebar to add one.';
        return 'Your goals and projects: ' + goals.map(goal =>
            `${goal.n} — ${Math.round(goal.p / 100 * goal.t)} of ${goal.t} ${goal.u}`
        ).join('; ');
    }

    if(/\b(calendar|event|events|reminder|reminders)\b/.test(normalized)){
        if(/\b(add|create|new|schedule)\b/.test(normalized)){
            return 'Select a day on the calendar, enter an event name and reminder time, then choose Add event. In-page reminders work while the dashboard is open.';
        }
        const dateKey = calendarDateKey(selectedCalendarDay);
        const selectedDate = new Date(currentYear, currentMonth, selectedCalendarDay)
            .toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
        const dayEvents = calendarEvents.filter(event => event.date === dateKey);
        return dayEvents.length
            ? `For ${selectedDate}: ${dayEvents.map(event => `${event.title} at ${event.time}`).join('; ')}.`
            : `There are no events for ${selectedDate}. Select another day to check its events.`;
    }

    if(/\b(buddy|companion|frwnd)\b/.test(normalized)){
        return $('buddyStatus').textContent.trim();
    }

    if(/\b(study|timer|countdown)\b/.test(normalized)){
        return `Your Study time timer has ${fmt(studyRemainingSeconds)} remaining, set for ${studyDurationMinutes} minutes. You've logged ${mins} study minutes. Change the Minutes field and press Set, then Start.`;
    }

    if(/\bfocus\b/.test(normalized)){
        return `Your Focus timer has ${fmt(left)} remaining, set for ${durationMinutes} minutes. You've logged ${mins} study minutes.`;
    }

    if(/\b(admin|sidebar|menu|navigate)\b/.test(normalized)){
        return 'Use the sidebar to open Tasks, Habits, Goals, and Study. Choose Admin there to add goals or projects.';
    }

    if(/\b(theme|dark mode|light mode|appearance)\b/.test(normalized)){
        return 'Use the moon button at the top of the dashboard to switch between light and dark themes.';
    }

    if(/\b(hi|hello|hey|thanks|thank you)\b/.test(normalized)){
        return `You're welcome, ${assistantUserName}! Ask me about any section on your dashboard.`;
    }

    return `I'm here to help, ${assistantUserName}. Ask me about your tasks, goals, timers, movement streak, water, mood, or calendar events.`;
}

/*send btn*/
gptSend.addEventListener("click",()=>{

    const text =
        gptMessage.value.trim();

    if(!text) return;

    addMessage(text,"user");

    const reply =
        getAIReply(text);

    setTimeout(()=>{

        addMessage(reply,"bot");

    },500);

    gptMessage.value = "";
    gptMessage.style.height = "auto";
    gptSend.style.display = "none";
});

gptMessage.addEventListener("keydown", e => {
    if(e.key === "Enter" && !e.shiftKey){
        e.preventDefault();
        gptSend.click();
    }
});