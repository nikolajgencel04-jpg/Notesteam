/* =========================================================
   NotesTeam backend — zero dependencies, Node.js 18+
   Run:  node server.js   →   http://localhost:3000
   Data: data/db.json     Uploads: uploads/
   ========================================================= */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const DB_FILE = path.join(ROOT, 'data', 'db.json');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const ADMIN_EMAIL = 'yodtumorre@gmail.com';
const ADMIN_SALT = 'NotesTeam.Server.Admin.v1';
const ADMIN_HASH = '8f32fe83f1784f8511b02ef65fc35d9c56c08368fb63b91bfcc3a1a503438627';

/* reuse the browser defaults so both modes stay in sync */
function browserDefaults() {
  try {
    const source = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'core.js'), 'utf8');
    const storage = { getItem(){ return null; }, setItem(){}, removeItem(){} };
    const sandbox = { console, Date, localStorage:storage, sessionStorage:storage, window:null };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { timeout: 2000 });
    return sandbox.App.defaults;
  } catch (e) {
    console.warn('[NotesTeam] defaults fallback:', e.message);
    return { site:{}, settings:{}, stats:{} };
  }
}

const DEFAULTS = browserDefaults();
const hashPassword = (password, salt) => crypto.pbkdf2Sync(String(password), String(salt), 3000, 32, 'sha256').toString('hex');
const uid = prefix => (prefix || 'id') + '_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
const validEmail = email => /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(String(email || ''));

function seed() {
  const now = new Date().toISOString();
  return {
    version: 1,
    site: Object.assign({}, DEFAULTS.site, {
      pages: {
        projects: { title:'Проекты', text:'Здесь появятся проекты команды. Разделы редактируются из админ-панели.' },
        contacts: { title:'Контакты', text:'Напишите нам: yodtumorre@gmail.com. Ответим в ближайшее время.' },
        support:  { title:'Поддержка', text:'Вопросы и предложения отправляйте на yodtumorre@gmail.com.' }
      }
    }),
    settings: Object.assign({}, DEFAULTS.settings),
    game: DEFAULTS.game ? JSON.parse(JSON.stringify(DEFAULTS.game)) : {},
    news: DEFAULTS.news ? JSON.parse(JSON.stringify(DEFAULTS.news)) : [],
    categories: DEFAULTS.categories ? DEFAULTS.categories.slice() : ['Обновления','Релизы','Заметки'],
    team: [{
      id:'team_founder', name:'NotesTeam', role:'Команда разработчиков', title:'Основатель',
      bio:'Начинающая команда, создающая программы для PC и Android.', avatar:'assets/img/logo.jpg',
      socials:{ telegram:'', github:'', email:ADMIN_EMAIL, website:'' }, order:1, visible:true, createdAt:now
    }],
    users: [{
      id:'admin_root', email:ADMIN_EMAIL, name:'Admin', role:'admin', status:'active',
      salt:ADMIN_SALT, hash:ADMIN_HASH, createdAt:now, lastLogin:null,
      loginAttempts:0, lockedUntil:0,
      profile:{
        avatar:'assets/img/logo.jpg', banner:'', title:'ROOT / Администратор', bio:'Полный доступ к сайту NotesTeam.',
        statusText:'на связи', location:'', website:'', telegram:'', github:'', badges:['ADMIN','FOUNDER']
      },
      settings:{},
      game:{ xp:0, level:1, completed:[], daily:{ date:'', ids:[] }, titles:[], clanId:'clan_notesteam',
        card:{ specialty:'Основатель / администратор', skills:['Node.js','JavaScript','UI'], bio:'Создаёт NotesTeam.', github:'yodtumorre' } }
    }],
    logs:[{ id:uid('log'), ts:now, action:'INIT', detail:'Database created' }],
    stats: Object.assign({}, DEFAULTS.stats || {}),
    sessions:{}
  };
}

function loadDB() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive:true });
  fs.mkdirSync(UPLOAD_DIR, { recursive:true });
  if (!fs.existsSync(DB_FILE)) { const db = seed(); fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); return db; }
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const fresh = seed();
    db.site = Object.assign({}, fresh.site, db.site || {});
    db.settings = Object.assign({}, fresh.settings, db.settings || {});
    db.game = Object.assign({}, fresh.game, db.game || {});
    db.team = db.team || fresh.team;
    db.users = db.users && db.users.length ? db.users : fresh.users;
    db.users.forEach(u => { u.settings = u.settings || {}; u.game = Object.assign({}, (fresh.users[0].game || {}), u.game || {}); });
    db.sessions = db.sessions || {};
    db.stats = Object.assign({}, fresh.stats, db.stats || {});
    if (!db.users.some(u => u.email === ADMIN_EMAIL)) db.users.unshift(fresh.users[0]);
    return db;
  } catch (e) { console.error('[NotesTeam] DB corrupted, reseeding:', e.message); const db = seed(); fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); return db; }
}

let db = loadDB();
const saveDB = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

function log(action, detail) {
  db.logs.unshift({ id:uid('log'), ts:new Date().toISOString(), action:String(action), detail:String(detail || '').slice(0,240) });
  if (db.logs.length > 500) db.logs.length = 500;
}

function publicUser(user) {
  if (!user) return null;
  const { hash, salt, ...safe } = user;
  return safe;
}
function tokenFrom(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}
function authUser(req) {
  const token = tokenFrom(req);
  const session = db.sessions[token];
  if (!session || session.expiresAt < Date.now()) return null;
  session.lastSeen = Date.now();
  const user = db.users.find(u => u.id === session.userId && u.status === 'active');
  if (user) user.lastSeen = session.lastSeen;
  return user || null;
}
function isAdmin(user) { return !!user && (user.role === 'admin' || user.email === ADMIN_EMAIL); }

function stateFor(user) {
  const state = {
    version:db.version, site:db.site, settings:db.settings, game:db.game, news:db.news,
    team:(db.team || []).filter(m => isAdmin(user) || m.visible !== false),
    categories:db.categories, logs:isAdmin(user) ? db.logs.slice(0,100) : [], stats:db.stats,
    users:isAdmin(user) ? db.users.map(publicUser) : (user ? [publicUser(user)] : []),
    meta:{ createdAt:db.users[0] && db.users[0].createdAt, lastBackup:null, lastReset:null }
  };
  return state;
}

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'*' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise(resolve => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 12e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch (e) { resolve({ __parseError:true }); } });
  });
}
function requireAuth(req, res, adminOnly) {
  const user = authUser(req);
  if (!user) { json(res, 401, { ok:false, error:'Требуется вход.' }); return null; }
  if (adminOnly && !isAdmin(user)) { json(res, 403, { ok:false, error:'Только для администратора.' }); return null; }
  return user;
}

function issueToken(user) {
  const token = crypto.randomBytes(24).toString('hex');
  const days = 7;
  db.sessions[token] = { userId:user.id, createdAt:Date.now(), expiresAt:Date.now() + days * 86400000 };
  db.stats.logins = (db.stats.logins || 0) + 1;
  user.lastLogin = new Date().toISOString();
  log('LOGIN_OK', user.email);
  saveDB();
  return token;
}

async function api(req, res, pathname) {
  const method = req.method;
  if (pathname === '/api/health' && method === 'GET') return json(res, 200, { ok:true, service:'NotesTeam', version:'1.1.0', time:Date.now() });

  if (pathname === '/api/state' && method === 'GET') {
    const user = authUser(req);
    return json(res, 200, { ok:true, state:stateFor(user), user:publicUser(user), isAdmin:isAdmin(user), token:tokenFrom(req) || null });
  }

  if (pathname === '/api/login' && method === 'POST') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const user = db.users.find(u => u.email === email);
    if (!user) { log('LOGIN_FAIL','unknown:' + email); saveDB(); return json(res, 401, { ok:false, error:'Аккаунт не найден.' }); }
    if (user.status !== 'active') return json(res, 403, { ok:false, error:'Аккаунт заблокирован.' });
    if (user.lockedUntil && user.lockedUntil > Date.now()) return json(res, 429, { ok:false, error:'Вход временно заблокирован.' });
    if (hashPassword(body.password, user.salt) !== user.hash) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      let error = 'Неверный пароль.';
      if (user.loginAttempts >= (db.settings.security.maxAttempts || 5)) {
        user.lockedUntil = Date.now() + (db.settings.security.lockMinutes || 10) * 60000;
        user.loginAttempts = 0; error = 'Слишком много попыток. Вход заблокирован.';
      }
      log('LOGIN_FAIL', email); saveDB();
      return json(res, 401, { ok:false, error });
    }
    user.loginAttempts = 0; user.lockedUntil = 0;
    const token = issueToken(user);
    return json(res, 200, { ok:true, token, user:publicUser(user), state:stateFor(user) });
  }

  if (pathname === '/api/register' && method === 'POST') {
    if (!db.settings.security.registration) return json(res, 403, { ok:false, error:'Регистрация отключена.' });
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!validEmail(email)) return json(res, 400, { ok:false, error:'Некорректная почта.' });
    if (email === ADMIN_EMAIL || db.users.some(u => u.email === email)) return json(res, 409, { ok:false, error:'Почта занята или зарезервирована.' });
    const password = String(body.password || '');
    const rules = [password.length >= (db.settings.security.minLength || 8), /[a-zа-яё]/.test(password), /[A-ZА-ЯЁ]/.test(password), /\d/.test(password), /[^A-Za-zА-Яа-яЁё0-9\s]/.test(password)];
    if (rules.some(r => !r)) return json(res, 400, { ok:false, error:'Пароль не соответствует правилам надёжности.' });
    const salt = uid('salt');
    const user = {
      id:uid('user'), email, name:String(body.name || email.split('@')[0]).slice(0,32), role:'user', status:'active',
      salt, hash:hashPassword(password, salt), createdAt:new Date().toISOString(), lastLogin:null,
      loginAttempts:0, lockedUntil:0,
      profile:{ avatar:'', banner:'', title:'Участник', bio:'', statusText:'на связи', location:'', website:'', telegram:'', github:'', badges:[] },
      settings:{},
      game:{ xp:0, level:1, completed:[], daily:{ date:'', ids:[] }, titles:[], clanId:'',
        card:{ specialty:'Разработчик', skills:[], bio:'', github:'' } }
    };
    db.users.push(user);
    db.stats.registrations = (db.stats.registrations || 0) + 1;
    const token = issueToken(user);
    log('REGISTER', email);
    return json(res, 200, { ok:true, token, user:publicUser(user), state:stateFor(user) });
  }

  if (pathname === '/api/logout' && method === 'POST') {
    const token = tokenFrom(req);
    if (token) { delete db.sessions[token]; saveDB(); }
    return json(res, 200, { ok:true });
  }

  if (pathname === '/api/me' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    return json(res, 200, { ok:true, user:publicUser(user), isAdmin:isAdmin(user) });
  }

  if (pathname === '/api/profile' && method === 'PUT') {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = await readBody(req);
    const nextEmail = String(body.email || user.email).trim().toLowerCase();
    if (nextEmail !== user.email) {
      if (!validEmail(nextEmail)) return json(res, 400, { ok:false, error:'Некорректная почта.' });
      if (nextEmail === ADMIN_EMAIL || db.users.some(u => u.email === nextEmail)) return json(res, 409, { ok:false, error:'Почта занята.' });
      user.email = nextEmail;
    }
    if (body.name) user.name = String(body.name).slice(0,32);
    const fields = ['avatar','banner','title','bio','statusText','location','website','telegram','github','badges'];
    user.profile = user.profile || {};
    fields.forEach(key => { if (body[key] !== undefined) user.profile[key] = body[key]; });
    log('PROFILE_EDIT', user.email); saveDB();
    return json(res, 200, { ok:true, user:publicUser(user) });
  }

  if (pathname === '/api/password' && method === 'POST') {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = await readBody(req);
    if (hashPassword(body.current, user.salt) !== user.hash) return json(res, 401, { ok:false, error:'Текущий пароль неверен.' });
    const next = String(body.next || '');
    if (next.length < 8) return json(res, 400, { ok:false, error:'Пароль слишком короткий.' });
    user.salt = uid('salt'); user.hash = hashPassword(next, user.salt);
    log('PASSWORD_CHANGE', user.email); saveDB();
    return json(res, 200, { ok:true });
  }

  if (pathname === '/api/preferences' && method === 'PUT') {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = await readBody(req);
    if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) return json(res, 400, { ok:false, error:'Некорректные настройки.' });
    user.settings = body.settings;
    log('PREFERENCES_SAVE', user.email); saveDB();
    return json(res, 200, { ok:true, settings:user.settings });
  }

  if (pathname === '/api/online' && method === 'GET') {
    const user = requireAuth(req, res, true);
    if (!user) return;
    const now = Date.now();
    const users = db.users.filter(u => u.status === 'active' && Object.values(db.sessions).some(s =>
      s.userId === u.id && s.expiresAt > now && (s.lastSeen || s.createdAt) > now - 10 * 60000
    )).map(u => {
      const sessions = Object.values(db.sessions).filter(s => s.userId === u.id);
      const lastSeen = Math.max(u.lastSeen || 0, ...sessions.map(s => s.lastSeen || s.createdAt || 0));
      return { id:u.id, email:u.email, name:u.name, role:u.role, lastSeen };
    }).sort((a,b) => b.lastSeen - a.lastSeen);
    return json(res, 200, { ok:true, users, count:users.length });
  }

  if (pathname === '/api/upload' && method === 'POST') {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = await readBody(req);
    const data = String(body.data || '');
    const match = data.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/i);
    if (!match) return json(res, 400, { ok:false, error:'Нужен JPEG, PNG, GIF или WebP.' });
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5e6) return json(res, 413, { ok:false, error:'Файл больше 5 МБ.' });
    const filename = uid('img') + '.' + ext;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
    return json(res, 200, { ok:true, url:'/uploads/' + filename });
  }

  if (pathname === '/api/state' && method === 'PUT') {
    const user = requireAuth(req, res, true);
    if (!user) return;
    const body = await readBody(req);
    const next = body.state || body;
    ['site','settings','game','news','team','categories','logs','stats'].forEach(key => {
      if (next[key] !== undefined) db[key] = next[key];
    });
    if (Array.isArray(next.users)) {
      next.users.forEach(u => {
        const current = db.users.find(x => x.id === u.id);
        if (!current) return;
        ['name','email','role','status','loginAttempts','lockedUntil','lastLogin','lastSeen'].forEach(k => {
          if (u[k] !== undefined) current[k] = u[k];
        });
        if (u.profile && typeof u.profile === 'object') current.profile = Object.assign({}, current.profile || {}, u.profile);
        if (u.settings && typeof u.settings === 'object') current.settings = u.settings;
        if (u.game && typeof u.game === 'object') current.game = Object.assign({}, current.game || {}, u.game);
      });
    }
    db.team = db.team || [];
    log('STATE_SAVE', Object.keys(next).join(', '));
    saveDB();
    return json(res, 200, { ok:true, state:stateFor(user) });
  }

  if (pathname === '/api/admin/reset' && method === 'POST') {
    const user = requireAuth(req, res, true);
    if (!user) return;
    db = seed(); log('DB_RESET', user.email); saveDB();
    return json(res, 200, { ok:true });
  }

  return json(res, 404, { ok:false, error:'Endpoint not found' });
}

const MIME = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png',
  '.gif':'image/gif', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.md':'text/markdown; charset=utf-8'
};

function serveStatic(req, res, pathname) {
  let relative = decodeURIComponent(pathname);
  if (relative === '/' || relative === '/index.html') relative = '/index.html';
  if (!/^\/(index\.html|standalone\.html|assets\/|uploads\/|README\.md)/.test(relative)) {
    res.writeHead(404); res.end('Not found'); return;
  }
  const filePath = path.join(ROOT, relative.replace(/^\/+/, ''));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type':MIME[ext] || 'application/octet-stream', 'Cache-Control':ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  if (url.pathname.startsWith('/api/')) api(req, res, url.pathname).catch(e => { console.error(e); json(res, 500, { ok:false, error:'Server error' }); });
  else serveStatic(req, res, url.pathname);
});

server.listen(PORT, () => {
  console.log('\n  NotesTeam backend is running');
  console.log('  Site:  http://localhost:' + PORT);
  console.log('  API:   http://localhost:' + PORT + '/api/health');
  console.log('  DB:    ' + DB_FILE);
  console.log('  Admin: ' + ADMIN_EMAIL + ' / (password from server seed)\n');
});
