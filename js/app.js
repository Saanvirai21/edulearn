/* =============================================
   ACADEMIC SCHEDULER — app.js v4  (API-connected)
   All data stored in SQL Server via the Node backend.
   Backend must be running at http://localhost:3000
   ============================================= */
 
const API = 'http://localhost:3000/api';
 
/* ─────────────────────────────────────────────
   SESSION HELPERS  (still uses sessionStorage
   for the logged-in user object only)
───────────────────────────────────────────── */
function getUser()   { return JSON.parse(sessionStorage.getItem('user') || 'null'); }
function isTeacher() { return getUser()?.role === 'teacher'; }
 
/* ─────────────────────────────────────────────
   BOOT
───────────────────────────────────────────── */
window.onload = function () {
  // Restore dark mode
  if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
    const tog = document.getElementById('themeToggle');
    if (tog) tog.checked = true;
  }
 
  // Auth guard
  const PROTECTED = ['student.html', 'teacher.html', 'change-password.html'];
  const page = location.pathname.split('/').pop() || 'index.html';
  if (PROTECTED.includes(page) && !getUser()) {
    location.href = 'index.html';
    return;
  }
 
  // Greet
  const user = getUser();
  if (user) {
    const el = document.getElementById('studentName') || document.getElementById('teacherName');
    if (el) el.textContent = user.name;
  }
 
  // Boot sections
  if (document.getElementById('homeStats')) loadStats();
  if (document.getElementById('taskList'))  loadTasks();
  if (document.getElementById('alertList')) loadAlerts();
  if (document.getElementById('quizList'))  loadQuizList();
};
 
/* ─────────────────────────────────────────────
   NAV
───────────────────────────────────────────── */
function showSection(id, btn) {
  document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.style.display = 'block';
  if (btn) btn.classList.add('active');
  if (id === 'tasks'   || id === 'home')   { loadTasks(); loadStats(); }
  if (id === 'alerts')  loadAlerts();
  if (id === 'quizzes' || id === 'quiz')   loadQuizList();
}
 
/* ─────────────────────────────────────────────
   DARK MODE
───────────────────────────────────────────── */
function toggleDarkMode() {
  document.body.classList.toggle('dark-mode');
  localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
}
 
/* ─────────────────────────────────────────────
   AUTH
───────────────────────────────────────────── */
async function login() {
  const email    = val('email');
  const password = val('password');
  const errEl    = document.getElementById('loginError');
  hideEl(errEl);
 
  if (!email || !password) { showError(errEl, 'Please enter your email and password.'); return; }
 
  const isTeacherEmail = email.endsWith('@nitte.edu.in');
  const isStudentEmail = email.endsWith('@nmamit.in');
  if (!isTeacherEmail && !isStudentEmail) {
    showError(errEl, 'Use @nitte.edu.in for teachers or @nmamit.in for students.');
    return;
  }
 
  try {
    const res  = await fetch(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
 
    if (!res.ok) { showError(errEl, data.error || 'Login failed.'); return; }
 
    sessionStorage.setItem('user', JSON.stringify(data));
    location.href = data.role === 'teacher' ? 'teacher.html' : 'student.html';
  } catch {
    showError(errEl, 'Cannot connect to server. Make sure server.js is running.');
  }
}
 
function logout() {
  sessionStorage.removeItem('user');
  location.href = 'index.html';
}
 
async function changePassword() {
  const newPw  = val('newPassword');
  const confPw = val('confirmPassword');
  const errEl  = document.getElementById('pwError');
  const okEl   = document.getElementById('pwSuccess');
  hideEl(errEl); hideEl(okEl);
 
  if (!newPw || !confPw) { showError(errEl, 'Please fill in both fields.'); return; }
  if (newPw.length < 8)  { showError(errEl, 'Password must be at least 8 characters.'); return; }
  if (newPw !== confPw)  { showError(errEl, 'Passwords do not match.'); return; }
 
  const user = getUser();
  if (!user) { showError(errEl, 'Session expired. Please login again.'); return; }
 
  try {
    const res = await fetch(`${API}/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, role: user.role, newPassword: newPw })
    });
    const data = await res.json();
    if (!res.ok) { showError(errEl, data.error || 'Failed to update password.'); return; }
 
    showEl(okEl, 'Password updated successfully! Redirecting…');
    setTimeout(() => logout(), 1500);
  } catch {
    showError(errEl, 'Cannot connect to server.');
  }
}
 
/* ─────────────────────────────────────────────
   TASKS
───────────────────────────────────────────── */
async function loadTasks() {
  const listEl = document.getElementById('taskList');
  if (!listEl) return;
 
  const search = (document.getElementById('search')?.value || '').toLowerCase();
  const filter = document.getElementById('filter')?.value || 'all';
 
  try {
    const res   = await fetch(`${API}/tasks?search=${encodeURIComponent(search)}&filter=${filter}`);
    const tasks = await res.json();
    const now   = new Date();
    const teach = isTeacher();
 
    listEl.innerHTML = '';
 
    if (!tasks.length) {
      listEl.innerHTML = `<div class="empty-state"><span>📭</span>No tasks found.</div>`;
      return;
    }
 
    tasks.forEach(task => {
      const overdue = !task.completed && new Date(task.end) < now;
      let statusClass, statusLabel;
      if (task.completed)   { statusClass = 'status-done';    statusLabel = '✅ Completed'; }
      else if (overdue)     { statusClass = 'status-overdue'; statusLabel = '🔴 Overdue'; }
      else                  { statusClass = 'status-pending'; statusLabel = '🟡 Upcoming'; }
 
      const div = document.createElement('div');
      div.className = 'card';
      div.innerHTML = `
        <div class="card-title">${escHtml(task.title)}</div>
        <div class="card-meta">
          📅 <strong>Start:</strong> ${fmtDate(task.start)}<br>
          🏁 <strong>End:</strong> ${fmtDate(task.end)}
          ${task.storedPath
            ? `<br>📎 <a href="http://localhost:3000${task.storedPath}" target="_blank" download="${task.fileName}">Download File</a>`
            : ''}
        </div>
        <span class="card-status ${statusClass}">${statusLabel}</span>
        ${teach ? `
        <div class="card-actions">
          ${!task.completed ? `<button class="btn-complete" onclick="markComplete(${task.id})">Mark Complete</button>` : ''}
          <button class="btn-edit" onclick="openEditTaskModal(${task.id}, '${escHtml(task.title)}', '${toLocal(task.start)}', '${toLocal(task.end)}')">Edit</button>
          <button class="btn-delete" onclick="deleteTask(${task.id})">Delete</button>
        </div>` : ''}`;
      listEl.appendChild(div);
    });
  } catch {
    listEl.innerHTML = `<div class="empty-state"><span>⚠️</span>Could not load tasks. Is the server running?</div>`;
  }
}
 
async function addTask() {
  const title  = val('title');
  const start  = val('start');
  const end    = val('end');
  const errEl  = document.getElementById('addTaskError');
  hideEl(errEl);
 
  if (!title)         { showError(errEl, 'Task title is required.'); return; }
  if (!start || !end) { showError(errEl, 'Please set a start and end date/time.'); return; }
  if (end <= start)   { showError(errEl, 'End time must be after start time.'); return; }
 
  const formData = new FormData();
  formData.append('title', title);
  formData.append('start', start);
  formData.append('end',   end);
  formData.append('courseId', '1'); // default — extend UI to select course if needed
 
  const file = document.getElementById('taskFile')?.files[0];
  if (file) formData.append('taskFile', file);
 
  try {
    const res = await fetch(`${API}/tasks`, { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) { showError(errEl, data.error || 'Failed to add task.'); return; }
 
    // Clear form
    ['title','start','end'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const fi = document.getElementById('taskFile'); if (fi) fi.value = '';
 
    toast('Task added ✅');
    loadTasks(); loadAlerts(); loadStats();
  } catch {
    showError(errEl, 'Cannot connect to server.');
  }
}
 
async function markComplete(id) {
  try {
    await fetch(`${API}/tasks/${id}/complete`, { method: 'PATCH' });
    toast('Marked complete ✅');
    loadTasks(); loadStats();
  } catch { toast('Server error'); }
}
 
async function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  try {
    await fetch(`${API}/tasks/${id}`, { method: 'DELETE' });
    toast('Task deleted 🗑️');
    loadTasks(); loadAlerts(); loadStats();
  } catch { toast('Server error'); }
}
 
function openEditTaskModal(id, title, start, end) {
  openModal({
    title: 'Edit Task',
    sub: 'Update the task details below.',
    body: `
      <div class="field-group"><label>Title</label><input id="eTitle" value="${escHtml(title)}"></div>
      <div class="field-row">
        <div class="field-group"><label>Start</label><input type="datetime-local" id="eStart" value="${start}"></div>
        <div class="field-group"><label>End</label>  <input type="datetime-local" id="eEnd"   value="${end}"></div>
      </div>
      <div id="editTaskErr" class="error-banner" style="display:none;"></div>`,
    confirmLabel: 'Save Changes',
    onConfirm: async () => {
      const t = val('eTitle'), s = val('eStart'), e = val('eEnd');
      const errEl = document.getElementById('editTaskErr');
      hideEl(errEl);
      if (!t) { showError(errEl,'Title required.'); return false; }
      if (s && e && e <= s) { showError(errEl,'End must be after start.'); return false; }
      try {
        await fetch(`${API}/tasks/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: t, start: s, end: e })
        });
        toast('Task updated ✏️');
        loadTasks(); loadAlerts();
      } catch { toast('Server error'); }
    }
  });
}
 
/* ─────────────────────────────────────────────
   ALERTS
───────────────────────────────────────────── */
async function loadAlerts() {
  const listEl = document.getElementById('alertList');
  if (!listEl) return;
 
  try {
    const res     = await fetch(`${API}/alerts`);
    const alerts  = await res.json();
    const badge   = document.getElementById('alertBadge');
 
    listEl.innerHTML = '';
 
    if (badge) {
      if (alerts.length) { badge.textContent = alerts.length; showEl(badge); }
      else hideEl(badge);
    }
 
    if (!alerts.length) {
      listEl.innerHTML = `<div class="empty-state"><span>🎉</span>No scheduling conflicts found!</div>`;
      return;
    }
 
    alerts.forEach(a => {
      const div = document.createElement('div');
      div.className = 'alert-card';
      div.innerHTML = `
        ⚠ <strong>${escHtml(a.task1)}</strong> overlaps with <strong>${escHtml(a.task2)}</strong>
        <br><small>📅 ${fmtDate(a.start1)} – ${fmtDate(a.end1)}</small>
        <br><small>📅 ${fmtDate(a.start2)} – ${fmtDate(a.end2)}</small>`;
      listEl.appendChild(div);
    });
  } catch {
    listEl.innerHTML = `<div class="empty-state"><span>⚠️</span>Could not load alerts.</div>`;
  }
}
 
/* ─────────────────────────────────────────────
   STATS
───────────────────────────────────────────── */
async function loadStats() {
  const el = document.getElementById('homeStats');
  if (!el) return;
  try {
    const res  = await fetch(`${API}/stats`);
    const data = await res.json();
    el.innerHTML = `
      <div class="stat-chip"><strong>${data.total}</strong>Total Tasks</div>
      <div class="stat-chip"><strong>${data.pending}</strong>Upcoming</div>
      <div class="stat-chip"><strong>${data.done}</strong>Completed</div>
      <div class="stat-chip"><strong>${data.overdue}</strong>Overdue</div>
      <div class="stat-chip"><strong>${data.quizzes}</strong>Quizzes</div>`;
  } catch {
    el.innerHTML = '';
  }
}
 
/* ─────────────────────────────────────────────
   QUIZZES
───────────────────────────────────────────── */
let questionCount = 1;
 
function addMoreQuestion() {
  questionCount++;
  const container = document.getElementById('quizQuestionsContainer');
  if (!container) return;
  const block = document.createElement('div');
  block.className = 'quiz-block';
  block.innerHTML = `
    <div class="quiz-block-header">
      <span class="quiz-block-num">Question ${questionCount}</span>
      <button class="quiz-block-remove" onclick="removeQuestionBlock(this)" title="Remove">✕</button>
    </div>
    <div class="field-group"><label>Question</label><input class="q" placeholder="Enter question here…"></div>
    <div class="field-row">
      <div class="field-group"><label>Option A</label><input class="a" placeholder="Option A"></div>
      <div class="field-group"><label>Option B</label><input class="b" placeholder="Option B"></div>
    </div>
    <div class="field-row">
      <div class="field-group"><label>Option C</label><input class="c" placeholder="Option C"></div>
      <div class="field-group"><label>Option D</label><input class="d" placeholder="Option D"></div>
    </div>
    <div class="field-group">
      <label>Correct Answer</label>
      <select class="ans">
        <option value="">Select correct option…</option>
        <option value="a">A</option><option value="b">B</option>
        <option value="c">C</option><option value="d">D</option>
      </select>
    </div>`;
  container.appendChild(block);
  block.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
 
function removeQuestionBlock(btn) {
  const block = btn.closest('.quiz-block');
  const all   = document.querySelectorAll('#quizQuestionsContainer .quiz-block');
  if (all.length <= 1) { toast('A quiz needs at least one question.'); return; }
  block.remove();
  document.querySelectorAll('#quizQuestionsContainer .quiz-block').forEach((b, i) => {
    const lbl = b.querySelector('.quiz-block-num');
    if (lbl) lbl.textContent = `Question ${i + 1}`;
  });
}
 
async function addQuizSet() {
  const title    = val('quizTitle');
  const duration = val('quizDuration');
  const openAt   = val('quizOpenAt');
  const closeAt  = val('quizCloseAt');
  const errEl    = document.getElementById('addQuizError');
  hideEl(errEl);
 
  if (!title)   { showError(errEl,'Quiz title is required.'); return; }
  if (!duration || isNaN(duration) || +duration < 1) { showError(errEl,'Enter a valid duration.'); return; }
  if (!openAt)  { showError(errEl,'Open date required.'); return; }
  if (!closeAt) { showError(errEl,'Close date required.'); return; }
  if (closeAt <= openAt) { showError(errEl,'Close time must be after open time.'); return; }
 
  const blocks = document.querySelectorAll('#quizQuestionsContainer .quiz-block');
  const questions = [];
  let incomplete = false;
 
  blocks.forEach(block => {
    const q   = block.querySelector('.q')?.value.trim();
    const a   = block.querySelector('.a')?.value.trim();
    const b   = block.querySelector('.b')?.value.trim();
    const c   = block.querySelector('.c')?.value.trim();
    const d   = block.querySelector('.d')?.value.trim();
    const ans = block.querySelector('.ans')?.value.trim();
    if (q || a || b || c || d || ans) {
      if (!q || !a || !b || !c || !d || !ans) { incomplete = true; return; }
      questions.push({ q, a, b, c, d, ans });
    }
  });
 
  if (incomplete)      { showError(errEl,'Some questions are incomplete.'); return; }
  if (!questions.length) { showError(errEl,'Add at least one complete question.'); return; }
 
  try {
    const res = await fetch(`${API}/quizzes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, duration: +duration, openAt, closeAt, courseId: 1, questions })
    });
    const data = await res.json();
    if (!res.ok) { showError(errEl, data.error || 'Failed to create quiz.'); return; }
 
    toast('Quiz created ✅');
    resetQuizForm();
    loadQuizList();
    loadStats();
  } catch {
    showError(errEl, 'Cannot connect to server.');
  }
}
 
function resetQuizForm() {
  ['quizTitle','quizDuration','quizOpenAt','quizCloseAt'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  questionCount = 1;
  const container = document.getElementById('quizQuestionsContainer');
  if (!container) return;
  container.innerHTML = `
    <div class="quiz-block" data-qnum="1">
      <div class="quiz-block-header"><span class="quiz-block-num">Question 1</span></div>
      <div class="field-group"><label>Question</label><input class="q" placeholder="Enter question here…"></div>
      <div class="field-row">
        <div class="field-group"><label>Option A</label><input class="a" placeholder="Option A"></div>
        <div class="field-group"><label>Option B</label><input class="b" placeholder="Option B"></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label>Option C</label><input class="c" placeholder="Option C"></div>
        <div class="field-group"><label>Option D</label><input class="d" placeholder="Option D"></div>
      </div>
      <div class="field-group">
        <label>Correct Answer</label>
        <select class="ans">
          <option value="">Select correct option…</option>
          <option value="a">A</option><option value="b">B</option>
          <option value="c">C</option><option value="d">D</option>
        </select>
      </div>
    </div>`;
}
 
function getQuizStatus(quiz) {
  const now   = new Date();
  const open  = new Date(quiz.openAt);
  const close = new Date(quiz.closeAt);
  if (now < open)  return 'locked';
  if (now > close) return 'ended';
  return 'live';
}
 
async function loadQuizList() {
  const listEl = document.getElementById('quizList');
  if (!listEl) return;
 
  try {
    const res    = await fetch(`${API}/quizzes`);
    const quizzes = await res.json();
    const teach  = isTeacher();
    const user   = getUser();
 
    listEl.innerHTML = '';
    if (!quizzes.length) {
      listEl.innerHTML = `<div class="empty-state"><span>📝</span>No quizzes yet.</div>`;
      return;
    }
 
    // Load all attempts for this student at once
    const attemptMap = {};
    if (!teach && user) {
      await Promise.all(quizzes.map(async q => {
        const ar = await fetch(`${API}/quizzes/${q.id}/attempt/${user.id}`);
        attemptMap[q.id] = await ar.json();
      }));
    }
 
    quizzes.forEach((set, i) => {
      const status = getQuizStatus(set);
      const tagMap = {
        locked: ['tag-locked', '🔒 Not yet open'],
        live:   ['tag-live',   '🟢 Live now'],
        ended:  ['tag-ended',  '⏹ Ended']
      };
      const [tagClass, tagLabel] = tagMap[status];
      const attempt = attemptMap[set.id];
 
      const div = document.createElement('div');
      div.className = 'card quiz-card';
      div.innerHTML = `
        <div class="card-title">${escHtml(set.title)}</div>
        <div class="card-meta">
          ⏱ ${set.duration} min &nbsp;·&nbsp;  ${set.questions.length} question${set.questions.length !== 1 ? 's' : ''}
          <br>🗓 Opens: ${fmtDate(set.openAt)}
          <br>🗓 Closes: ${fmtDate(set.closeAt)}
        </div>
        <div class="quiz-schedule">
          <span class="quiz-access-tag ${tagClass}">${tagLabel}</span>
        </div>
        <div class="card-actions">
          ${teach
            ? `<button class="btn-edit" onclick="viewQuizDetails(${i}, quizzes_cache)">View</button>
               <button class="btn-delete" onclick="deleteQuiz(${set.id})">Delete</button>`
            : status === 'live'
              ? attempt
                ? `<span style="color:#16a34a;font-size:13px;">✅ Attempted: ${attempt.score}/${attempt.total}</span>`
                : `<button class="btn-primary" onclick="startQuiz(${i})">Start Quiz →</button>`
              : status === 'locked'
                ? `<span style="font-size:12.5px;color:var(--text2);">Opens ${fmtDate(set.openAt)}</span>`
                : `<span style="font-size:12.5px;color:var(--text2);">This quiz has ended.</span>`
          }
        </div>`;
      listEl.appendChild(div);
    });
 
    // Cache for quiz detail modal
    window.quizzes_cache = quizzes;
 
  } catch {
    listEl.innerHTML = `<div class="empty-state"><span>⚠️</span>Could not load quizzes.</div>`;
  }
}
 
async function deleteQuiz(id) {
  if (!confirm('Delete this quiz?')) return;
  try {
    await fetch(`${API}/quizzes/${id}`, { method: 'DELETE' });
    toast('Quiz deleted 🗑️');
    loadQuizList(); loadStats();
  } catch { toast('Server error'); }
}
 
function viewQuizDetails(i, cache) {
  const set = (cache || window.quizzes_cache || [])[i];
  if (!set) return;
  const qHtml = set.questions.map((q, qi) => `
    <div style="background:var(--surface2);border-radius:var(--radius-sm);padding:14px 16px;margin-bottom:10px;">
      <p style="font-weight:600;margin-bottom:8px;">Q${qi+1}. ${escHtml(q.q)}</p>
      <div class="quiz-options">
        <div class="quiz-option ${q.ans==='a'?'correct':''}">A) ${escHtml(q.a)} ${q.ans==='a'?'✔':''}</div>
        <div class="quiz-option ${q.ans==='b'?'correct':''}">B) ${escHtml(q.b)} ${q.ans==='b'?'✔':''}</div>
        <div class="quiz-option ${q.ans==='c'?'correct':''}">C) ${escHtml(q.c)} ${q.ans==='c'?'✔':''}</div>
        <div class="quiz-option ${q.ans==='d'?'correct':''}">D) ${escHtml(q.d)} ${q.ans==='d'?'✔':''}</div>
      </div>
    </div>`).join('');
  openModal({
    title: set.title,
    sub: `⏱ ${set.duration} min · ${set.questions.length} questions · Opens ${fmtDate(set.openAt)} · Closes ${fmtDate(set.closeAt)}`,
    body: qHtml,
    confirmLabel: null
  });
}
 
/* ─────────────────────────────────────────────
   QUIZ TAKE MODE (Student)
───────────────────────────────────────────── */
let _quiz = { set: null, idx: 0, score: 0, timer: null, timeLeft: 0, answered: false };
 
function startQuiz(i) {
  const set = (window.quizzes_cache || [])[i];
  if (!set) return;
 
  if (getQuizStatus(set) !== 'live') { toast('This quiz is not currently open.'); return; }
 
  _quiz = { set, idx: 0, score: 0, timer: null, timeLeft: set.duration * 60, answered: false };
 
  const quizSection = document.getElementById('quizzes');
  if (quizSection) quizSection.style.display = 'block';
 
  renderQuizQuestion();
 
  _quiz.timer = setInterval(() => {
    _quiz.timeLeft--;
    const timerEl = document.getElementById('quizTimerDisplay');
    if (timerEl) {
      const m = Math.floor(_quiz.timeLeft / 60);
      const s = String(_quiz.timeLeft % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${s}`;
      if (_quiz.timeLeft <= 30) timerEl.classList.add('warn');
    }
    if (_quiz.timeLeft <= 0) finishQuiz(true);
  }, 1000);
}
 
function renderQuizQuestion() {
  const container = document.getElementById('quizList');
  if (!container) return;
  const { set, idx } = _quiz;
  const q   = set.questions[idx];
  const pct = Math.round((idx / set.questions.length) * 100);
  const m   = Math.floor(_quiz.timeLeft / 60);
  const s   = String(_quiz.timeLeft % 60).padStart(2, '0');
 
  container.innerHTML = `
    <div class="quiz-take-wrapper">
      <div class="quiz-take-header">
        <span class="quiz-take-title">${escHtml(set.title)}</span>
        <span class="quiz-timer" id="quizTimerDisplay">${m}:${s}</span>
      </div>
      <div class="quiz-progress">
        <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
        <span class="quiz-progress-label">Question ${idx + 1} of ${set.questions.length}</span>
      </div>
      <div class="quiz-question-text">${escHtml(q.q)}</div>
      <div class="quiz-options-grid">
        <button class="quiz-opt-btn" onclick="answerQuiz('a', this)">A) ${escHtml(q.a)}</button>
        <button class="quiz-opt-btn" onclick="answerQuiz('b', this)">B) ${escHtml(q.b)}</button>
        <button class="quiz-opt-btn" onclick="answerQuiz('c', this)">C) ${escHtml(q.c)}</button>
        <button class="quiz-opt-btn" onclick="answerQuiz('d', this)">D) ${escHtml(q.d)}</button>
      </div>
    </div>`;
}
 
function answerQuiz(opt, btn) {
  if (_quiz.answered) return;
  _quiz.answered = true;
 
  const q       = _quiz.set.questions[_quiz.idx];
  const correct = q.ans;
 
  document.querySelectorAll('.quiz-opt-btn').forEach(b => b.disabled = true);
  btn.classList.add(opt === correct ? 'correct-ans' : 'wrong-ans');
  if (opt !== correct) {
    const optMap = { a:0, b:1, c:2, d:3 };
    document.querySelectorAll('.quiz-opt-btn')[optMap[correct]].classList.add('correct-ans');
  }
  if (opt === correct) _quiz.score++;
 
  setTimeout(() => {
    _quiz.idx++;
    _quiz.answered = false;
    if (_quiz.idx >= _quiz.set.questions.length) finishQuiz(false);
    else renderQuizQuestion();
  }, 900);
}
 
async function finishQuiz(timeout) {
  clearInterval(_quiz.timer);
 
  const { score, set } = _quiz;
  const total = set.questions.length;
  const pct   = Math.round((score / total) * 100);
  const user  = getUser();
 
  // Save attempt to DB
  if (user) {
    try {
      await fetch(`${API}/quizzes/${set.id}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: user.id, score, total })
      });
    } catch { /* best effort */ }
  }
 
  let msg;
  if (pct >= 80) msg = ' Excellent work!';
  else if (pct >= 60) msg = ' Good effort!';
  else if (pct >= 40) msg = ' Keep practising.';
  else msg = " Don't give up!";
 
  const container = document.getElementById('quizList');
  if (!container) return;
  container.innerHTML = `
    <div class="quiz-result">
      ${timeout ? '<p style="color:red;"> Time\'s up!</p>' : ''}
      <p>${escHtml(set.title)}</p>
      <div class="quiz-result-score">${score}<span> / ${total}</span></div>
      <p class="quiz-result-msg">${msg}</p>
      <button class="btn-primary full-width" onclick="loadQuizList()">Back to Quizzes</button>
    </div>`;
}
 
/* ─────────────────────────────────────────────
   MODAL
───────────────────────────────────────────── */
function openModal({ title, sub, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm }) {
  document.getElementById('appModal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'appModal';
  overlay.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true">
      <h3 class="modal-title">${escHtml(title)}</h3>
      ${sub ? `<p class="modal-sub">${escHtml(sub)}</p>` : ''}
      <div id="modalBody">${body}</div>
      <div class="modal-footer">
        ${confirmLabel ? `<button class="btn-primary" id="modalConfirmBtn">${escHtml(confirmLabel)}</button>` : ''}
        <button class="btn-secondary" onclick="closeModal()">${escHtml(cancelLabel)}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  if (confirmLabel && onConfirm) {
    document.getElementById('modalConfirmBtn').addEventListener('click', () => {
      if (onConfirm() !== false) closeModal();
    });
  }
  setTimeout(() => overlay.querySelector('input, select')?.focus(), 50);
}
 
function closeModal() { document.getElementById('appModal')?.remove(); }
 
/* ─────────────────────────────────────────────
   PASSWORD STRENGTH
───────────────────────────────────────────── */
function checkStrength(pw) {
  const fill  = document.getElementById('strengthFill');
  const label = document.getElementById('strengthLabel');
  if (!fill || !label) return;
  let s = 0;
  if (pw.length >= 8)           s++;
  if (/[A-Z]/.test(pw))         s++;
  if (/[0-9]/.test(pw))         s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  const L = [
    { pct:'0%',   color:'',        text:'' },
    { pct:'25%',  color:'#ef4444', text:'Weak' },
    { pct:'50%',  color:'#f59e0b', text:'Fair' },
    { pct:'75%',  color:'#3b82f6', text:'Good' },
    { pct:'100%', color:'#16a34a', text:'Strong' }
  ][s];
  fill.style.width = L.pct; fill.style.background = L.color;
  label.textContent = L.text; label.style.color = L.color;
}
 
function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  btn.textContent = input.type === 'password' ? '👁' : '🙈';
}
 
/* ─────────────────────────────────────────────
   UTILITIES
───────────────────────────────────────────── */
function val(id)  { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmtDate(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}
function toLocal(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function showError(el, msg) { if (el) { el.textContent = msg; el.style.display = 'block'; } }
function showEl(el, msg)    { if (el) { if (msg !== undefined) el.textContent = msg; el.style.display = 'block'; } }
function hideEl(el)         { if (el) el.style.display = 'none'; }
function toast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  Object.assign(t.style, {
    position:'fixed', bottom:'24px', right:'24px',
    background:'#1a1714', color:'#fff',
    padding:'12px 20px', borderRadius:'10px',
    fontSize:'14px', fontFamily:'var(--font-sans)',
    boxShadow:'0 4px 20px rgba(0,0,0,0.25)',
    zIndex:'9999', animation:'fadeUp 0.3s ease',
    pointerEvents:'none'
  });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}