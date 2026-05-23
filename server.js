require('dotenv').config();
const express = require('express');
const sql     = require('mssql');
const cors    = require('cors');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
 
const app  = express();
const PORT = process.env.PORT || 3000;
 

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname)); // serves your HTML files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '_' + file.originalname);
  }
});
const upload = multer({ storage });
 

const dbConfig = {
  server:   'localhost',
  port:      1433,
  database: 'AcademicScheduler',
  user:     'sa',
  password: 'Admin123!',
  options: {
    encrypt:                false,
    trustServerCertificate: true
  }
};

let pool;
async function getPool() {
  if (!pool) pool = await sql.connect(dbConfig);
  return pool;
}
 

function wrap(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  };
}
 


app.post('/api/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required.' });
 
  const db = await getPool();
 

  if (email.endsWith('@nitte.edu.in')) {
    const result = await db.request()
      .input('email', sql.NVarChar, email)
      .input('password', sql.NVarChar, password)
      .query('SELECT T_ID as id, Name, Email FROM Teacher WHERE Email=@email AND Password=@password');
 
    if (!result.recordset.length)
      return res.status(401).json({ error: 'Incorrect email or password.' });
 
    const user = result.recordset[0];
    return res.json({ id: user.id, name: user.Name, email: user.Email, role: 'teacher' });
  }
 
 
  if (email.endsWith('@nmamit.in')) {
    const result = await db.request()
      .input('email', sql.NVarChar, email)
      .input('password', sql.NVarChar, password)
      .query('SELECT S_ID as id, Name, Email FROM Student WHERE Email=@email AND Password=@password');
 
    if (!result.recordset.length)
      return res.status(401).json({ error: 'Incorrect email or password.' });
 
    const user = result.recordset[0];
    return res.json({ id: user.id, name: user.Name, email: user.Email, role: 'student' });
  }
 
  res.status(400).json({ error: 'Use @nitte.edu.in for teachers or @nmamit.in for students.' });
}));
 

app.post('/api/change-password', wrap(async (req, res) => {
  const { email, role, newPassword } = req.body;
  if (!email || !role || !newPassword)
    return res.status(400).json({ error: 'All fields required.' });
  if (newPassword.length < 8)
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
 
  const db = await getPool();
  if (role === 'teacher') {
    await db.request()
      .input('pw', sql.NVarChar, newPassword)
      .input('email', sql.NVarChar, email)
      .query('UPDATE Teacher SET Password=@pw WHERE Email=@email');
  } else {
    await db.request()
      .input('pw', sql.NVarChar, newPassword)
      .input('email', sql.NVarChar, email)
      .query('UPDATE Student SET Password=@pw WHERE Email=@email');
  }
  res.json({ success: true });
}));
 

app.get('/api/tasks', wrap(async (req, res) => {
  const db = await getPool();
  const { search = '', filter = 'all' } = req.query;
  const now = new Date();

  const result = await db.request()
    .input('search', sql.NVarChar, `%${search}%`)
    .query(`
      SELECT t.Task_ID as id, t.Title as title, 
             t.StartTime as [start], t.EndTime as [end],
             t.Completed as completed, t.C_ID,
             tf.FileName as fileName, tf.StoredPath as storedPath
      FROM Task t
      LEFT JOIN TaskFile tf ON tf.Task_ID = t.Task_ID
      WHERE t.Title LIKE @search
      ORDER BY t.StartTime
    `);

  let tasks = result.recordset.map(r => ({
    id:         r.id,
    title:      r.title,
    start:      r.start,
    end:        r.end,
    completed:  r.completed === true || r.completed === 1,
    courseId:   r.C_ID,
    fileName:   r.fileName   || null,
    storedPath: r.storedPath || null
  }));

  if (filter === 'completed') tasks = tasks.filter(t => t.completed);
  if (filter === 'pending')   tasks = tasks.filter(t => !t.completed && new Date(t.end) >= now);
  if (filter === 'overdue')   tasks = tasks.filter(t => !t.completed && new Date(t.end) < now);

  res.json(tasks);
}));
 

app.post('/api/tasks', upload.single('taskFile'), wrap(async (req, res) => {
  const { title, start, end, courseId } = req.body;
  if (!title || !start || !end)
    return res.status(400).json({ error: 'Title, start and end are required.' });
  if (end <= start)
    return res.status(400).json({ error: 'End time must be after start time.' });
 
  const db  = await getPool();
  const cId = parseInt(courseId) || 1; 
 
  const taskResult = await db.request()
    .input('title', sql.NVarChar, title)
    .input('start', sql.DateTime2, new Date(start))
    .input('end',   sql.DateTime2, new Date(end))
    .input('cid',   sql.Int,       cId)
    .query(`INSERT INTO Task (Title,StartTime,EndTime,Completed,C_ID)
            OUTPUT INSERTED.Task_ID
            VALUES (@title,@start,@end,0,@cid)`);
 
  const newId = taskResult.recordset[0].Task_ID;
 
  
  if (req.file) {
    await db.request()
      .input('tid',  sql.Int,      newId)
      .input('fn',   sql.NVarChar, req.file.originalname)
      .input('path', sql.NVarChar, '/uploads/' + req.file.filename)
      .query('INSERT INTO TaskFile(Task_ID,FileName,StoredPath) VALUES(@tid,@fn,@path)');
  }
 
  
  await rebuildAlerts(db);
 
  res.json({ success: true, id: newId });
}));
 

app.put('/api/tasks/:id', wrap(async (req, res) => {
  const { title, start, end } = req.body;
  const db = await getPool();
  await db.request()
    .input('id',    sql.Int,       parseInt(req.params.id))
    .input('title', sql.NVarChar,  title)
    .input('start', sql.DateTime2, new Date(start))
    .input('end',   sql.DateTime2, new Date(end))
    .query('UPDATE Task SET Title=@title,StartTime=@start,EndTime=@end WHERE Task_ID=@id');
 
  await rebuildAlerts(db);
  res.json({ success: true });
}));
 

app.patch('/api/tasks/:id/complete', wrap(async (req, res) => {
  const db = await getPool();
  await db.request()
    .input('id', sql.Int, parseInt(req.params.id))
    .query('UPDATE Task SET Completed=1 WHERE Task_ID=@id');
 
  await rebuildAlerts(db);
  res.json({ success: true });
}));
 


app.delete('/api/tasks/:id', wrap(async (req, res) => {
  const db = await getPool();
 
  await db.request()
    .input('id', sql.Int, parseInt(req.params.id))
    .query('DELETE FROM Task WHERE Task_ID=@id');
 
  await rebuildAlerts(db);
  res.json({ success: true });
}));
 

 
async function rebuildAlerts(db) {
  // Clear old alerts
  await db.request().query('DELETE FROM StudentAlert');
  await db.request().query('DELETE FROM Alert');
 
  // Find overlapping non-completed tasks
  const pairs = await db.request().query(`
    SELECT a.Task_ID as id1, a.Title as t1, b.Task_ID as id2, b.Title as t2,
           a.StartTime as s1, a.EndTime as e1, b.StartTime as s2, b.EndTime as e2
    FROM Task a JOIN Task b ON a.Task_ID < b.Task_ID
    WHERE a.Completed=0 AND b.Completed=0
      AND a.StartTime < b.EndTime AND a.EndTime > b.StartTime`);
 
  for (const row of pairs.recordset) {
    const msg = `"${row.t1}" overlaps with "${row.t2}"`;
    const alertRes = await db.request()
      .input('t1',  sql.Int,      row.id1)
      .input('t2',  sql.Int,      row.id2)
      .input('msg', sql.NVarChar, msg)
      .query(`INSERT INTO Alert(Task1_ID,Task2_ID,A_Msg,A_Date)
              OUTPUT INSERTED.A_ID VALUES(@t1,@t2,@msg,GETDATE())`);
    const aId = alertRes.recordset[0].A_ID;
 
    // Notify all students enrolled in either course
    const students = await db.request()
      .input('c1', sql.Int, row.id1)
      .input('c2', sql.Int, row.id2)
      .query(`
        SELECT DISTINCT e.S_ID FROM Enrollment e
        JOIN Task t ON t.C_ID = e.C_ID
        WHERE t.Task_ID IN (@c1, @c2)`);
 
    for (const s of students.recordset) {
      await db.request()
        .input('sid', sql.Int, s.S_ID)
        .input('aid', sql.Int, aId)
        .query('INSERT INTO StudentAlert(S_ID,A_ID) VALUES(@sid,@aid)');
    }
  }
}
 
// GET /api/alerts
app.get('/api/alerts', wrap(async (req, res) => {
  const db = await getPool();
  const result = await db.request().query(`
    SELECT al.A_ID as id, al.A_Msg as message, al.A_Date as date,
           t1.Title as task1, t2.Title as task2,
           t1.StartTime as start1, t1.EndTime as end1,
           t2.StartTime as start2, t2.EndTime as end2
    FROM Alert al
    JOIN Task t1 ON t1.Task_ID = al.Task1_ID
    JOIN Task t2 ON t2.Task_ID = al.Task2_ID
    ORDER BY al.A_Date DESC`);
  res.json(result.recordset);
}));
 
// ==============================================================
//  QUIZZES
// ==============================================================
 
// GET /api/quizzes  — returns quizzes with their questions
app.get('/api/quizzes', wrap(async (req, res) => {
  const db = await getPool();
 
  const qRes = await db.request().query(`
    SELECT Q_ID as id, QuizName as title, Duration as duration,
           OpenAt as openAt, CloseAt as closeAt, C_ID
    FROM Quiz ORDER BY OpenAt`);
 
  const qqRes = await db.request().query(`
    SELECT QQ_ID as qqId, Q_ID as quizId, Question as q,
           OptionA as a, OptionB as b, OptionC as c, OptionD as d,
           CorrectOpt as ans
    FROM QuizQuestion`);
 
  // Group questions by quizId
  const qMap = {};
  for (const qq of qqRes.recordset) {
    if (!qMap[qq.quizId]) qMap[qq.quizId] = [];
    qMap[qq.quizId].push(qq);
  }
 
  const quizzes = qRes.recordset.map(q => ({
    ...q,
    questions: qMap[q.id] || []
  }));
 
  res.json(quizzes);
}));
 
// POST /api/quizzes
app.post('/api/quizzes', wrap(async (req, res) => {
  const { title, duration, openAt, closeAt, courseId, questions } = req.body;
  if (!title || !duration || !openAt || !closeAt || !questions?.length)
    return res.status(400).json({ error: 'All quiz fields and at least one question required.' });
 
  const db  = await getPool();
  const cId = parseInt(courseId) || 1;
 
  const qRes = await db.request()
    .input('name',    sql.NVarChar,  title)
    .input('dur',     sql.Int,       parseInt(duration))
    .input('open',    sql.DateTime2, new Date(openAt))
    .input('close',   sql.DateTime2, new Date(closeAt))
    .input('cid',     sql.Int,       cId)
    .query(`INSERT INTO Quiz(QuizName,Duration,OpenAt,CloseAt,C_ID)
            OUTPUT INSERTED.Q_ID VALUES(@name,@dur,@open,@close,@cid)`);
 
  const newQid = qRes.recordset[0].Q_ID;
 
  for (const q of questions) {
    await db.request()
      .input('qid', sql.Int,      newQid)
      .input('q',   sql.NVarChar, q.q)
      .input('a',   sql.NVarChar, q.a)
      .input('b',   sql.NVarChar, q.b)
      .input('c',   sql.NVarChar, q.c)
      .input('d',   sql.NVarChar, q.d)
      .input('ans', sql.Char,     q.ans)
      .query(`INSERT INTO QuizQuestion(Q_ID,Question,OptionA,OptionB,OptionC,OptionD,CorrectOpt)
              VALUES(@qid,@q,@a,@b,@c,@d,@ans)`);
  }
 
  res.json({ success: true, id: newQid });
}));
 
// DELETE /api/quizzes/:id
app.delete('/api/quizzes/:id', wrap(async (req, res) => {
  const db = await getPool();
  await db.request()
    .input('id', sql.Int, parseInt(req.params.id))
    .query('DELETE FROM Quiz WHERE Q_ID=@id');
  res.json({ success: true });
}));
 
// POST /api/quizzes/:id/attempt  (student submits)
app.post('/api/quizzes/:id/attempt', wrap(async (req, res) => {
  const { studentId, score, total } = req.body;
  const db = await getPool();
  await db.request()
    .input('qid',   sql.Int, parseInt(req.params.id))
    .input('sid',   sql.Int, parseInt(studentId))
    .input('score', sql.Int, score)
    .input('total', sql.Int, total)
    .query(`IF NOT EXISTS (SELECT 1 FROM QuizAttempt WHERE Q_ID=@qid AND S_ID=@sid)
            INSERT INTO QuizAttempt(Q_ID,S_ID,Score,Total) VALUES(@qid,@sid,@score,@total)`);
  res.json({ success: true });
}));
 
// GET /api/quizzes/:id/attempt/:studentId
app.get('/api/quizzes/:id/attempt/:studentId', wrap(async (req, res) => {
  const db = await getPool();
  const result = await db.request()
    .input('qid', sql.Int, parseInt(req.params.id))
    .input('sid', sql.Int, parseInt(req.params.studentId))
    .query('SELECT Score as score, Total as total FROM QuizAttempt WHERE Q_ID=@qid AND S_ID=@sid');
  res.json(result.recordset[0] || null);
}));
 
// ==============================================================
//  STATS
// ==============================================================
app.get('/api/stats', wrap(async (req, res) => {
  const db = await getPool();
  const now = new Date();
 
  const tasks   = (await db.request().query('SELECT Completed, EndTime FROM Task')).recordset;
  const quizzes = (await db.request().query('SELECT COUNT(*) as cnt FROM Quiz')).recordset[0].cnt;
  const alerts  = (await db.request().query('SELECT COUNT(*) as cnt FROM Alert')).recordset[0].cnt;
 
  const total    = tasks.length;
  const done     = tasks.filter(t => t.Completed).length;
  const overdue  = tasks.filter(t => !t.Completed && new Date(t.EndTime) < now).length;
  const pending  = total - done - overdue;
 
  res.json({ total, done, overdue, pending, quizzes, alerts });
}));
 
// ==============================================================
//  START
// ==============================================================
app.listen(PORT, () => {
  console.log(`\n🚀 Academic Scheduler backend running on http://localhost:${PORT}`);
  console.log(`   • Open http://localhost:${PORT}/index.html in your browser\n`);
});