/* =========================================================
   core.js — state, storage, hashing, helpers
   ========================================================= */
(function () {
  'use strict';

  /* --- compact SHA-256 (pure JS, works even from file://) --- */
  const K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

  function sha256(input) {
    let msg = unescape(encodeURIComponent(String(input)));
    const len = msg.length;
    msg += String.fromCharCode(0x80);
    while (msg.length % 64 !== 56) msg += String.fromCharCode(0);
    const bits = len * 8;
    const bitHi = Math.floor(bits / 0x100000000);
    const bitLo = bits >>> 0;
    msg += String.fromCharCode(
      (bitHi >>> 24) & 0xff, (bitHi >>> 16) & 0xff, (bitHi >>> 8) & 0xff, bitHi & 0xff,
      (bitLo >>> 24) & 0xff, (bitLo >>> 16) & 0xff, (bitLo >>> 8) & 0xff, bitLo & 0xff
    );

    const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Array(64);
    for (let chunk = 0; chunk < msg.length / 64; chunk++) {
      for (let i = 0; i < 16; i++) {
        const p = chunk * 64 + i * 4;
        w[i] = ((msg.charCodeAt(p) << 24) | (msg.charCodeAt(p + 1) << 16) | (msg.charCodeAt(p + 2) << 8) | msg.charCodeAt(p + 3)) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
        const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0]=(h[0]+a)>>>0; h[1]=(h[1]+b)>>>0; h[2]=(h[2]+c)>>>0; h[3]=(h[3]+d)>>>0;
      h[4]=(h[4]+e)>>>0; h[5]=(h[5]+f)>>>0; h[6]=(h[6]+g)>>>0; h[7]=(h[7]+hh)>>>0;
    }
    return h.map(x => x.toString(16).padStart(8, '0')).join('');
  }

  function hashPassword(password, salt, iterations) {
    iterations = iterations || 3000;
    let result = sha256(salt + '|' + password + '|notesteam');
    for (let i = 0; i < iterations; i++) result = sha256(result + '|' + salt + '|' + i);
    return result;
  }

  const ADMIN_SALT = 'NotesTeam.Admin.v1';
  const ADMIN_HASH = '93b70ec81c3b513459fcc4e6be67430d17c8e56ee8001e0ad90a2b0de1028d84';
  const ADMIN_EMAIL = 'yodtumorre@gmail.com';

  const defaults = {
    version: 1,
    site: {
      brand: 'NotesTeam',
      brandSub: 'develop · pc / android',
      logo: 'assets/img/logo.jpg',
      customTabs: [],
      pages: {
        projects: { title:'Проекты', lead:'Что мы делаем', text:'Разделы проектов редактируются администратором из админ-панели.', items:[
          { name:'NotesTeam Site', kind:'WEB', text:'Этот сайт — наш первый публичный проект.', status:'В разработке', link:'' },
          { name:'PC Utility', kind:'PC', text:'Компактная утилита для Windows.', status:'Планируется', link:'' },
          { name:'Android App', kind:'ANDROID', text:'Мобильное приложение с минималистичным интерфейсом.', status:'Идея', link:'' }
        ] },
        contacts: { title:'Контакты', lead:'Связаться с командой', text:'Мы открыты к вопросам, предложениям и сотрудничеству.', email:'yodtumorre@gmail.com', telegram:'', github:'', website:'', response:'Отвечаем в ближайшее время.' },
        support: { title:'Поддержка', lead:'Помощь и обратная связь', text:'Напишите нам, если нужна помощь или есть идея.', faq:[
          { q:'Как связаться с командой?', a:'Через вкладку «Контакты» или на yodtumorre@gmail.com.' },
          { q:'Где хранятся данные сайта?', a:'В браузере (localStorage), а при запуске с backend — в файле data/db.json на сервере.' }
        ] }
      },
      heroEyebrow: 'НЕЗАВИСИМАЯ КОМАНДА РАЗРАБОТЧИКОВ',
      heroTitle: 'Создаём программы',
      heroTitleTwo: 'для PC и Android',
      heroText: 'NotesTeam — начинающая команда. Мы делаем аккуратный софт: без лишнего шума, с вниманием к деталям и с заботой о вашем времени.',
      typingPhrases: ['BUILDING FOR PC', 'ANDROID APPS', 'CLEAN CODE', 'MINIMAL DESIGN'],
      newsTitle: 'Новости',
      aboutHeadline: 'NotesTeam — начинающая команда разработчиков',
      aboutText: 'Мы занимаемся разработкой различных программ для PC и Android. Команда только начинает путь, но уже строит его осознанно: чистый код, понятные интерфейсы и уважение к пользователю.',
      footerText: '© 2026 NotesTeam. PC & Android development.',
      notice: '',
      maintenance: false,
      adminHash: ADMIN_HASH,
      adminSalt: ADMIN_SALT
    },
    settings: {
      appearance: { bg:'#ffffff', fg:'#0a0a0a', muted:'#777777', line:'#e4e4e4', panel:'#ffffff', accent:'#0a0a0a', font:'sans', fontSize:16, lineHeight:1.6, letterSpacing:0, radius:14, btnRadius:10, density:1, headerH:74, navGap:8 },
      background: { gradient:0, noise:3.5, scan:2.5, grid:3.5, vignette:35, invertFx:false },
      animations: { master:true, speed:1, intro:true, reveal:true, hover:true, cursor:true, particles:true, typing:true, marquee:true, glitch:true, scanlines:true, stagger:60, easing:'smooth' },
      cursor: { style:'dot', size:6, trail:14, magnetic:true },
      effects: { glitch:1, noise:3.5, scanSpeed:12, vignette:35, grain:true },
      header: { sticky:true, badge:true, logoSize:36, transparent:false },
      nav: { style:'solid', indicator:true, numbers:true, icons:false, uppercase:false },
      home: { showStats:true, showScroll:true, showRing:true, showMarquee:true },
      news: { perRow:3, showDates:true, showCategories:true, emptyText:'Записей пока нет. Их добавит администратор.', pageSize:6, sort:'newest' },
      about: { layout:'grid', showTags:true, showFacts:true },
      profile: { avatarStyle:'square', avatarSize:96, showStats:true, showEmail:true, ring:true, showBanner:true, showBadges:true, showSocials:true, bannerHeight:150, coverTint:12 },
      auth: { showStrength:true, rememberDefault:true, showEye:true, tilt:true },
      notifications: { position:'bottom-right', duration:3500, animation:'slide', sound:false, max:5 },
      buttons: { style:'solid', radius:10, hover:'lift', shadow:true, uppercase:false, icons:true },
      cards: { border:1, radius:14, shadow:false, blur:0, hoverLift:true, corner:false },
      modals: { opacity:86, blur:8, radius:18, width:520, backdropClose:true, animation:'scale' },
      motion: { scroll:'smooth', easing:'smooth', revealDistance:24, stagger:60, parallax:true },
      mobile: { force:'auto', bottomNav:true, swipe:true, scale:1, breakpoint:980 },
      security: { minLength:8, requireUpper:true, requireLower:true, requireDigit:true, requireSymbol:true, blockCommon:true, sessionDays:7, maxAttempts:5, lockMinutes:10, registration:true, emailDomain:'*' },
      privacy: { remember:true, hideEmail:false, hideStats:false, analytics:false, anonymize:false },
      language: { ui:'ru', dateFormat:'ru' },
      data: { autosave:true, backupReminder:7, debug:false },
      system: { version:'1.0.0', build:'2026-11-28', maintenance:false }
    },
    users: [],
    news: [],
    team: [{
      id:'team_notesteam', name:'NotesTeam', role:'Команда разработчиков', title:'Мы — начинающая команда',
      bio:'Создаём программы для PC и Android. Чистый код, понятные интерфейсы, уважение к пользователю.',
      avatar:'assets/img/logo.jpg', banner:'', socials:{ telegram:'', github:'yodtumorre', email:'yodtumorre@gmail.com', website:'' },
      order:1, visible:true, createdAt:new Date().toISOString()
    }],
    categories: ['Обновления', 'Релизы', 'Заметки'],
    logs: [],
    stats: { logins:0, registrations:0, adminActions:0, newsAdded:0, newsDeleted:0, backups:0, restores:0, errors:0, launches:0 },
    meta: { createdAt: new Date().toISOString(), lastBackup:null, lastReset:null }
  };

  const STATE_KEY = 'notesteam.state.v1';
  const SESSION_KEY = 'notesteam.session.v1';

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function merge(base, extra) {
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return base;
    Object.keys(extra).forEach(key => {
      if (base[key] && typeof base[key] === 'object' && !Array.isArray(base[key]) && extra[key] && typeof extra[key] === 'object' && !Array.isArray(extra[key])) merge(base[key], extra[key]);
      else base[key] = extra[key];
    });
    return base;
  }
  function getPath(obj, path) {
    return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, value) {
    const parts = String(path).split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) { if (!o[parts[i]] || typeof o[parts[i]] !== 'object') o[parts[i]] = {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = value;
  }
  function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString(defaults.settings.language.dateFormat === 'en' ? 'en-US' : 'ru-RU', { day:'2-digit', month:'short', year:'numeric' });
  }
  function bytes(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n/1024).toFixed(1) + ' KB' : (n/1048576).toFixed(2) + ' MB'; }

  const App = {
    K: STATE_KEY, SK: SESSION_KEY, ADMIN_EMAIL, ADMIN_SALT, ADMIN_HASH,
    sha256, hashPassword, clone, merge, getPath, setPath, uid, escapeHtml, formatDate, bytes,
    defaults, state: clone(defaults), session: null, listeners: {},

    load() {
      try {
        const raw = localStorage.getItem(STATE_KEY);
        if (raw) this.state = merge(clone(defaults), JSON.parse(raw));
      } catch (e) { console.warn('NotesTeam: unable to load state', e); }
      if (!this.state.users.some(u => u.email === ADMIN_EMAIL)) {
        this.state.users.unshift({
          id: 'admin_root', email: ADMIN_EMAIL, name: 'Admin', role: 'admin', status: 'active',
          salt: ADMIN_SALT, hash: this.state.site.adminHash || ADMIN_HASH,
          createdAt: this.state.meta.createdAt, lastLogin: null, loginAttempts: 0, lockedUntil: 0,
          statusText: 'ROOT / полный доступ', bio: 'Администратор сайта NotesTeam.',
          profile: {
            avatar:'assets/img/logo.jpg', banner:'', title:'ROOT / Администратор',
            bio:'Полный доступ к сайту NotesTeam.', statusText:'на связи', location:'',
            website:'', telegram:'', github:'', badges:['ADMIN','FOUNDER']
          }
        });
      }
      try { this.session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || 'null'); }
      catch (e) { this.session = null; }
      if (this.session && this.session.expiresAt < Date.now()) this.session = null;
      return this.state;
    },

    save() {
      try { localStorage.setItem(STATE_KEY, JSON.stringify(this.state)); return true; }
      catch (e) { console.warn('NotesTeam: unable to save state', e); return false; }
    },
    saveSession(remember) {
      try {
        (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(this.session));
        const other = remember ? sessionStorage : localStorage;
        other.removeItem(SESSION_KEY);
      } catch (e) { console.warn(e); }
    },
    clearSession() {
      this.session = null;
      try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {}
    },
    currentUser() {
      if (!this.session || !this.session.userId) return null;
      return this.state.users.find(u => u.id === this.session.userId && u.status === 'active') || null;
    },
    isAdmin() { const u = this.currentUser(); return !!u && (u.role === 'admin' || u.email === ADMIN_EMAIL); },

    log(action, detail) {
      this.state.logs.unshift({ id: uid('log'), ts: new Date().toISOString(), action: String(action), detail: String(detail || '').slice(0, 240) });
      if (this.state.logs.length > 500) this.state.logs.length = 500;
      this.save();
      this.emit('log', { action, detail });
    },
    on(event, fn) { (this.listeners[event] = this.listeners[event] || []).push(fn); },
    emit(event, payload) { (this.listeners[event] || []).forEach(fn => { try { fn(payload); } catch (e) { console.warn(e); } }); },

    profile(user) {
      if (!user) return {};
      return user.profile = user.profile || { avatar:'', banner:'', title:'', bio:'', statusText:'на связи', location:'', website:'', telegram:'', github:'', badges:[] };
    },
    logoUrl() { return this.state.site.logo || 'assets/img/logo.jpg'; },

    setting(path) { return getPath(this.state.settings, path); },
    setSetting(path, value) { setPath(this.state.settings, path, value); this.save(); this.emit('settings', { path, value }); },

    /* custom modal helpers (defined more fully in ui.js) */
    confirm(title, text, onYes, danger) { if (window.UI) UI.confirm(title, text, onYes, danger); },
    prompt(title, fields, onSubmit) { if (window.UI) UI.prompt(title, fields, onSubmit); },
    toast(message, kind) { if (window.UI) UI.toast(message, kind); }
  };

  window.App = App;
})();
