/* =========================================================
   api.js — optional backend client (auto-detected)
   When served by server.js the site uses the server API.
   When opened as a file / static host it silently falls back
   to localStorage-only mode.
   ========================================================= */
(function () {
  'use strict';

  const A = window.App;
  const TOKEN_KEY = 'notesteam.backend.token';
  let pushTimer = null;

  const API = {
    enabled: false,
    token: '',
    admin: false,
    version: '',

    async init() {
      const marker = document.querySelector('meta[name="notesteam-backend"]');
      const localProtocol = location.protocol === 'file:' || location.protocol === 'oc-preview:';
      if (localProtocol || (marker && marker.content === 'off')) {
        this.enabled = false;
        this.applyBadge();
        return false;
      }
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2200);
        const response = await fetch('/api/health', { signal: controller.signal, cache:'no-store' });
        clearTimeout(timer);
        if (!response.ok) throw new Error('health: ' + response.status);
        const health = await response.json();
        if (!health || !health.ok) throw new Error('health payload');
        this.enabled = true;
        this.version = health.version || '';
        this.token = localStorage.getItem(TOKEN_KEY) || '';
        await this.pull();
        return true;
      } catch (e) {
        this.enabled = false;
        this.admin = false;
        this.applyBadge();
        return false;
      }
    },

    headers() {
      const headers = { 'Content-Type':'application/json; charset=utf-8' };
      if (this.token) headers.Authorization = 'Bearer ' + this.token;
      return headers;
    },

    async request(path, method, body) {
      const response = await fetch(path, {
        method: method || 'GET',
        headers: this.headers(),
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store'
      });
      let data = {};
      try { data = await response.json(); } catch (e) {}
      if (!response.ok || data.ok === false) throw new Error(data.error || ('HTTP ' + response.status));
      return data;
    },

    async pull() {
      if (!this.enabled) return false;
      const data = await this.request('/api/state', 'GET');
      ['site','settings','news','team','categories','logs','stats'].forEach(key => {
        if (data.state[key] !== undefined) A.state[key] = data.state[key];
      });
      A.state.meta = Object.assign({}, A.state.meta, data.state.meta || {});
      A.state.users = Array.isArray(data.users) ? data.users : [];
      this.admin = !!data.isAdmin;

      const local = A.currentUser();
      if (!data.user) {
        if (local) { A.clearSession(); this.token = ''; localStorage.removeItem(TOKEN_KEY); }
      } else if (!local || local.id !== data.user.id) {
        A.session = { userId:data.user.id, token:data.token || this.token, startedAt:Date.now(), expiresAt:Date.now() + 7 * 86400000 };
        A.saveSession(true);
      }
      A.save();
      this.applyBadge();
      return true;
    },

    applyBadge() {
      const badge = document.getElementById('buildBadge');
      if (badge) badge.textContent = this.enabled ? 'v1.1 · ONLINE' : 'v1.1 · LOCAL';
      const account = document.getElementById('adminAccount');
      const user = A.currentUser();
      if (account && user) account.textContent = user.email + ' · ' + (this.admin ? 'ADMIN' : 'USER');
      const adminLogo = document.getElementById('adminLogo');
      if (adminLogo) adminLogo.src = A.logoUrl();
    },

    remember(data) {
      this.token = data.token || this.token;
      if (this.token) localStorage.setItem(TOKEN_KEY, this.token);
      this.admin = !!(data.user && (data.user.role === 'admin' || data.user.email === A.ADMIN_EMAIL));
      if (Array.isArray(data.users)) A.state.users = data.users;
      if (data.user) {
        const index = A.state.users.findIndex(u => u.id === data.user.id);
        if (index >= 0) A.state.users[index] = data.user;
        else A.state.users.unshift(data.user);
        A.session = { userId:data.user.id, token:this.token, startedAt:Date.now(), expiresAt:Date.now() + A.setting('security.sessionDays') * 86400000 };
        A.saveSession(A.setting('privacy.remember') && !!(document.getElementById('rememberMe') || {}).checked);
      }
      if (data.state) {
        ['site','settings','news','team','categories','logs','stats'].forEach(key => {
          if (data.state[key] !== undefined) A.state[key] = data.state[key];
        });
      }
      A.save();
      this.applyBadge();
    },

    async login(email, password) {
      const data = await this.request('/api/login', 'POST', { email, password });
      this.remember(data);
      return data;
    },

    async register(email, name, password) {
      const data = await this.request('/api/register', 'POST', { email, name, password });
      this.remember(data);
      return data;
    },

    async logout() {
      if (!this.enabled || !this.token) return;
      try { await this.request('/api/logout', 'POST', {}); } catch (e) {}
      this.token = ''; this.admin = false;
      localStorage.removeItem(TOKEN_KEY);
    },

    async profile(fields) {
      const data = await this.request('/api/profile', 'PUT', fields);
      if (data.user) {
        const index = A.state.users.findIndex(u => u.id === data.user.id);
        if (index >= 0) A.state.users[index] = data.user;
        else A.state.users.push(data.user);
        A.save();
        this.applyBadge();
      }
      return data;
    },

    async password(current, next) {
      return this.request('/api/password', 'POST', { current, next });
    },

    async upload(dataUrl) {
      return this.request('/api/upload', 'POST', { data:dataUrl });
    },

    payload() {
      return {
        site:A.state.site, settings:A.state.settings, news:A.state.news,
        team:A.state.team || [], categories:A.state.categories,
        logs:A.state.logs, stats:A.state.stats,
        users:A.state.users.map(u => {
          const copy = Object.assign({}, u);
          delete copy.hash; delete copy.salt;
          return copy;
        })
      };
    },

    async push() {
      if (!this.enabled || !this.admin || !this.token) return false;
      try { await this.request('/api/state', 'PUT', this.payload()); return true; }
      catch (e) { console.warn('[NotesTeam] backend sync failed:', e.message); return false; }
    },

    schedulePush() {
      if (!this.enabled || !this.admin) return;
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => this.push(), 350);
    }
  };

  window.API = API;
})();
