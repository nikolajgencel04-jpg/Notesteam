/* =========================================================
   ui.js — tabs, news, modals, toasts, effects, animations
   ========================================================= */
(function () {
  'use strict';
  const A = window.App;
  const $ = id => document.getElementById(id);
  const esc = A.escapeHtml;

  const UI = {
    tab: 'home', observer: null, typingTimer: null, particlesOn: true,
    lastMouse: { x:0, y:0 }, trailTick: 0,

    init() {
      document.querySelectorAll('[data-tab]').forEach(el => el.addEventListener('click', () => this.switchTab(el.dataset.tab)));
      $('noticeClose').addEventListener('click', () => { $('noticeBar').hidden = true; });
      window.addEventListener('resize', () => { this.moveIndicator(); this.resizeCanvas(); });
      document.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' && A.setting('mobile.swipe') && A.setting('mobile.force') === 'mobile') this.stepTab(1);
        if (e.key === 'ArrowLeft' && A.setting('mobile.swipe') && A.setting('mobile.force') === 'mobile') this.stepTab(-1);
      });
      this.initSwipe();
      this.initCursor();
      this.initTilt();
      this.initObserver();
      this.initTyping();
      this.initParticles();
      this.switchTab('home');
      this.renderNews();
      this.renderPages();
      this.renderTeam();
      this.renderCustomTabs();
      this.applyLogos();
    },

    applyLogos() {
      const logo = A.logoUrl();
      ['brandLogo','adminLogo','preloaderLogo'].forEach(id => { const el = $(id); if (el) el.src = logo; });
    },

    /* ---------- tabs ---------- */
    switchTab(name) {
      const panel = $('panel-' + name);
      if (!panel) return;
      this.tab = name;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('is-active', p.dataset.panel === name));
      document.querySelectorAll('.nav-link').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
      this.moveIndicator();
      if (name === 'auth' && Auth && !A.currentUser()) Auth.show('login');
      if (name === 'auth' && A.currentUser()) Auth.show('profile');
      if (name === 'news') this.renderNews();
      if (name === 'projects' || name === 'contacts' || name === 'support') this.renderPages();
      if (name === 'team') this.renderTeam();
      window.scrollTo({ top:0, behavior: A.setting('motion.scroll') === 'smooth' ? 'smooth' : 'auto' });
      setTimeout(() => this.observeReveals(panel), 30);
    },

    stepTab(dir) {
      const tabs = ['home','news','projects','team','about','contacts','support','settings','auth']
        .concat((A.state.site.customTabs || []).map(t => t.id));
      const next = tabs[(tabs.indexOf(this.tab) + dir + tabs.length) % tabs.length];
      this.switchTab(next);
    },

    moveIndicator() {
      const active = document.querySelector('.nav-link.active');
      const indicator = $('navIndicator');
      if (!active || !indicator || getComputedStyle(active).display === 'none') return;
      const parent = active.parentElement.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      indicator.style.width = rect.width + 'px';
      indicator.style.transform = 'translateX(' + (rect.left - parent.left + active.parentElement.scrollLeft) + 'px)';
    },

    initSwipe() {
      let startX = 0, startY = 0;
      document.getElementById('mainContent').addEventListener('touchstart', e => {
        startX = e.changedTouches[0].clientX; startY = e.changedTouches[0].clientY;
      }, { passive:true });
      document.getElementById('mainContent').addEventListener('touchend', e => {
        if (!A.setting('mobile.swipe')) return;
        const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) this.stepTab(dx < 0 ? 1 : -1);
      }, { passive:true });
    },

    /* ---------- reveals ---------- */
    initObserver() {
      if (!('IntersectionObserver' in window)) { document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible')); return; }
      this.observer = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); this.observer.unobserve(entry.target); } });
      }, { threshold:.12 });
      this.observeReveals(document);
    },
    observeReveals(root) {
      if (!root) return;
      root.querySelectorAll('.reveal:not(.is-visible)').forEach((el, i) => {
        el.style.transitionDelay = (i * (A.setting('animations.stagger') || 0)) + 'ms';
        this.observer ? this.observer.observe(el) : el.classList.add('is-visible');
      });
    },

    /* ---------- typing ---------- */
    initTyping() {
      const phrases = A.state.site.typingPhrases || ['NOTESTEAM'];
      let phrase = 0, char = 0, deleting = false;
      const tick = () => {
        const enabled = A.setting('animations.typing') && A.setting('animations.master');
        const text = phrases[phrase % phrases.length] || 'NOTESTEAM';
        if (enabled) {
          char += deleting ? -1 : 1;
          $('typingText').textContent = text.slice(0, char);
          if (!deleting && char >= text.length) { deleting = true; char = text.length; }
          else if (deleting && char <= 0) { deleting = false; phrase++; char = 0; }
        }
        this.typingTimer = setTimeout(tick, enabled ? (deleting ? 45 : 85) : 500);
      };
      tick();
    },

    /* ---------- particles ---------- */
    initParticles() {
      this.canvas = $('particleCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.points = [];
      this.resizeCanvas();
      const loop = () => {
        if (this.particlesOn && this.tab === 'home' && A.setting('animations.master')) this.drawParticles();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    resizeCanvas() {
      if (!this.canvas) return;
      this.canvas.width = window.innerWidth; this.canvas.height = window.innerHeight;
      this.points = Array.from({ length:Math.min(70, Math.floor(window.innerWidth / 18)) }, () => ({
        x:Math.random() * this.canvas.width, y:Math.random() * this.canvas.height,
        vx:(Math.random() - .5) * .35, vy:(Math.random() - .5) * .35, r:Math.random() * 1.4 + .5
      }));
    },
    drawParticles() {
      const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);
      const dark = A.setting('appearance.fg') === '#ffffff';
      ctx.strokeStyle = dark ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.12)';
      ctx.fillStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)';
      this.points.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      for (let i = 0; i < this.points.length; i++) for (let j = i + 1; j < this.points.length; j++) {
        const a = this.points[i], b = this.points[j];
        const dx = a.x - b.x, dy = a.y - b.y, dist = dx * dx + dy * dy;
        if (dist < 12000) { ctx.globalAlpha = 1 - dist / 12000; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    },
    setParticlesEnabled(enabled) {
      this.particlesOn = enabled;
      if (!enabled && this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    },

    /* ---------- cursor trail & tilt ---------- */
    initCursor() {
      document.addEventListener('pointermove', e => {
        this.lastMouse = { x:e.clientX, y:e.clientY };
        if (!A.setting('animations.cursor') || !A.setting('animations.master')) return;
        if (++this.trailTick % 3 !== 0) return;
        const max = A.setting('cursor.trail');
        if (!max) return;
        const dot = document.createElement('span');
        dot.className = 'trail-dot';
        const style = A.setting('cursor.style');
        dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px';
        if (style === 'ring') { dot.style.border = '1px solid var(--fg)'; dot.style.background = 'transparent'; dot.style.width = '18px'; dot.style.height = '18px'; }
        if (style === 'cross') { dot.style.borderRadius = '0'; dot.style.width = '12px'; dot.style.height = '2px'; }
        $('cursorTrail').appendChild(dot);
        setTimeout(() => dot.remove(), 720);
        const dots = $('cursorTrail').children;
        while (dots.length > max) dots[0].remove();
      });
    },
    initTilt() {
      const card = $('authCard');
      card.addEventListener('mousemove', e => {
        if (!A.setting('auth.tilt') || !A.setting('animations.master')) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = 'perspective(900px) rotateY(' + (x * 6).toFixed(2) + 'deg) rotateX(' + (-y * 6).toFixed(2) + 'deg)';
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    },

    /* ---------- toasts ---------- */
    toast(message, kind) {
      const stack = $('toastStack');
      const pos = A.setting('notifications.position') || 'bottom-right';
      stack.style.alignItems = pos.includes('left') ? 'flex-start' : 'flex-end';
      stack.style.left = pos.includes('left') ? '22px' : 'auto';
      stack.style.right = pos.includes('right') ? '22px' : 'auto';
      stack.style.top = pos.includes('top') ? '22px' : 'auto';
      stack.style.bottom = pos.includes('bottom') ? '22px' : 'auto';
      const el = document.createElement('div');
      el.className = 'toast';
      if (A.setting('notifications.animation') === 'fade') el.style.animationName = 'fade-in';
      if (A.setting('notifications.animation') === 'scale') el.style.animationName = 'modal-in';
      el.innerHTML = '<span class="toast__mark">' + (kind === 'error' ? '!' : '✳') + '</span><span>' + esc(message) + '</span>';
      stack.appendChild(el);
      while (stack.children.length > A.setting('notifications.max')) stack.firstChild.remove();
      if (A.setting('notifications.sound')) { el.style.boxShadow = '0 0 0 6px rgba(0,0,0,.08)'; }
      setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 320); }, A.setting('notifications.duration'));
    },

    confetti() {
      if (!A.setting('animations.master')) return;
      for (let i = 0; i < 36; i++) {
        const c = document.createElement('i');
        c.className = 'confetti';
        c.style.left = (Math.random() * 100) + 'vw';
        c.style.background = i % 3 === 0 ? 'var(--muted)' : 'var(--fg)';
        c.style.animationDelay = (Math.random() * .5) + 's';
        c.style.animationDuration = (1.8 + Math.random()) + 's';
        document.body.appendChild(c);
        setTimeout(() => c.remove(), 3200);
      }
    },

    /* ---------- modals ---------- */
    openModal(html) {
      const root = $('modalRoot');
      root.innerHTML = '<div class="modal-backdrop"></div><div class="modal-box">' + html + '</div>';
      root.classList.add('is-open');
      root.setAttribute('aria-hidden','false');
      root.querySelector('.modal-backdrop').addEventListener('click', () => { if (A.setting('modals.backdropClose')) this.closeModal(); });
      root.querySelector('.modal-box__close').addEventListener('click', () => this.closeModal());
      return root.querySelector('.modal-box');
    },
    closeModal() {
      const root = $('modalRoot');
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden','true');
      root.innerHTML = '';
    },
    confirm(title, text, onYes, danger) {
      const box = this.openModal(`
        <div class="modal-box__head"><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div><button class="modal-box__close">×</button></div>
        <div class="modal-actions"><button class="btn btn--ghost" data-no>Отмена</button><button class="btn btn--primary" data-yes>${danger ? 'Удалить' : 'Подтвердить'} →</button></div>`);
      box.querySelector('[data-no]').addEventListener('click', () => this.closeModal());
      box.querySelector('[data-yes]').addEventListener('click', () => { const r = onYes && onYes(); if (r !== false) this.closeModal(); });
    },
    alert(title, html) {
      const box = this.openModal(`
        <div class="modal-box__head"><div><h3>${esc(title)}</h3></div><button class="modal-box__close">×</button></div>
        <div style="font-size:12px;line-height:1.8;color:var(--muted);max-height:50vh;overflow:auto">${html}</div>
        <div class="modal-actions" style="margin-top:22px"><button class="btn btn--primary" data-ok>Понятно →</button></div>`);
      box.querySelector('[data-ok]').addEventListener('click', () => this.closeModal());
    },
    prompt(title, fields, onSubmit) {
      const html = fields.map(f => {
        let input;
        if (f.type === 'textarea') input = `<textarea name="${f.key}">${esc(f.value || '')}</textarea>`;
        else if (f.type === 'select') input = `<select name="${f.key}">${(f.options || []).map(o => `<option value="${esc(o[0])}"${String(f.value) === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
        else input = `<input name="${f.key}" type="${f.type || 'text'}" value="${esc(f.value == null ? '' : f.value)}">`;
        return `<label>${esc(f.label)}${input}</label>`;
      }).join('');
      const box = this.openModal(`
        <div class="modal-box__head"><div><h3>${esc(title)}</h3></div><button class="modal-box__close">×</button></div>
        <form id="uiPromptForm"><div class="modal-fields">${html}</div>
        <div class="modal-actions"><button type="button" class="btn btn--ghost" data-cancel>Отмена</button><button type="submit" class="btn btn--primary">Применить →</button></div></form>`);
      box.querySelector('[data-cancel]').addEventListener('click', () => this.closeModal());
      box.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        const values = {};
        fields.forEach(f => { values[f.key] = box.querySelector('[name="' + f.key + '"]').value; });
        const r = onSubmit && onSubmit(values);
        if (r !== false) this.closeModal();
      });
    },

    /* ---------- news ---------- */
    renderNews() {
      const s = A.state.settings.news;
      let items = A.state.news.filter(n => n.published || A.isAdmin());
      if (s.sort === 'oldest') items.sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
      else if (s.sort === 'title') items.sort((a,b) => a.title.localeCompare(b.title,'ru'));
      else items.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
      items.sort((a,b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      const list = $('newsList');
      list.style.gridTemplateColumns = 'repeat(' + s.perRow + ',minmax(0,1fr))';
      $('newsCount').textContent = A.state.news.filter(n => n.published).length + ' записей';
      if (!items.length) {
        list.innerHTML = `<div class="news-empty"><div><div class="news-empty__icon">NT</div><h3>Пока пусто</h3><p>${esc(s.emptyText)}</p></div></div>`;
        return;
      }
      list.innerHTML = items.slice(0, s.pageSize).map(n => `
        <article class="news-card" data-news="${esc(n.id)}">
          <div class="news-card__meta">
            ${s.showCategories ? `<span class="news-card__cat${n.pinned ? ' is-pinned' : ''}">${n.pinned ? '★ ' : ''}${esc(n.category || 'Без категории')}</span>` : ''}
            ${s.showDates ? `<span>${esc(A.formatDate(n.createdAt))}</span>` : ''}
            ${!n.published ? '<span>ЧЕРНОВИК</span>' : ''}
          </div>
          <h3>${esc(n.title)}</h3><p>${esc(n.text.slice(0, 180))}${n.text.length > 180 ? '…' : ''}</p>
        </article>`).join('');
      list.querySelectorAll('[data-news]').forEach(card => card.addEventListener('click', () => {
        const n = A.state.news.find(x => x.id === card.dataset.news);
        if (n) this.alert(n.title, '<p style="white-space:pre-wrap">' + esc(n.text) + '</p><small>' + esc(A.formatDate(n.createdAt)) + '</small>');
      }));
    },

    /* ---------- user-created tabs ---------- */
    renderCustomTabs() {
      const nav = $('mainNav');
      nav.querySelectorAll('[data-custom-tab]').forEach(el => el.remove());
      document.querySelectorAll('[data-custom-panel]').forEach(el => el.remove());
      (A.state.site.customTabs || []).forEach((tab, i) => {
        const btn = document.createElement('button');
        btn.className = 'nav-link';
        btn.dataset.tab = tab.id;
        btn.dataset.customTab = tab.id;
        if (this.tab === tab.id) btn.classList.add('active');
        btn.innerHTML = '<span class="nav-link__num">' + String(10 + i).padStart(2,'0') + '</span><span class="nav-link__label">' + esc(tab.label) + '</span>';
        btn.addEventListener('click', () => this.switchTab(tab.id));
        nav.appendChild(btn);

        const panel = document.createElement('section');
        panel.className = 'tab-panel';
        panel.id = 'panel-' + tab.id;
        panel.dataset.panel = tab.id;
        panel.dataset.customPanel = tab.id;
        if (this.tab === tab.id) panel.classList.add('is-active');
        panel.innerHTML = '<div class="section-head reveal"><div><span class="section-kicker">' + String(10 + i).padStart(2,'0') + ' / СТРАНИЦА</span><h2 class="section-title">' + esc(tab.title || tab.label) + '</h2></div><p class="section-desc">Страница создана администратором.</p></div><p class="page-text reveal">' + esc(tab.text || '') + '</p>';
        $('mainContent').appendChild(panel);
      });
      this.moveIndicator();
    },

    /* ---------- editable pages ---------- */
    renderPages() {
      const pages = A.state.site.pages || {};
      const p = pages.projects || {};
      $('projectsTitle').textContent = p.title || 'Проекты';
      $('projectsLead').textContent = p.lead || '';
      $('projectsText').textContent = p.text || '';
      $('projectsText').style.display = p.text ? '' : 'none';
      $('projectsList').innerHTML = (p.items || []).map((item, i) => `
        <article class="project-card reveal">
          <div class="project-card__top"><span>${String(i + 1).padStart(2,'0')} / ${esc(item.kind || 'PROJECT')}</span><span>${esc(item.status || '')}</span></div>
          <h3>${esc(item.name || 'Без названия')}</h3>
          <p>${esc(item.text || '')}</p>
          ${item.link ? '<a href="' + esc(item.link) + '" target="_blank" rel="noopener">Открыть ↗</a>' : '<span class="project-card__link">DETAILS / SOON</span>'}
        </article>`).join('') || '<div class="news-empty"><div><div class="news-empty__icon">NT</div><h3>Пока пусто</h3><p>Проекты добавит администратор.</p></div></div>';

      const c = pages.contacts || {};
      $('contactsTitle').textContent = c.title || 'Контакты';
      $('contactsLead').textContent = c.lead || '';
      $('contactsText').textContent = c.text || '';
      $('contactsText').style.display = c.text ? '' : 'none';
      $('contactResponse').textContent = c.response || '';
      $('contactResponse').style.display = c.response ? '' : 'none';
      const contacts = [
        ['contactEmail', c.email, 'mailto:'], ['contactTelegram', c.telegram, 'https://t.me/'],
        ['contactGithub', c.github, 'https://github.com/'], ['contactWebsite', c.website, '']
      ];
      contacts.forEach(([id, value, prefix]) => {
        const card = $(id + 'Card'), label = $(id);
        if (!card || !label) return;
        label.textContent = value || '—';
        card.hidden = !value;
        if (value) card.href = prefix && !/^https?:|^mailto:/i.test(value) ? prefix + value : value;
      });

      const s = pages.support || {};
      $('supportTitle').textContent = s.title || 'Поддержка';
      $('supportLead').textContent = s.lead || '';
      $('supportText').textContent = s.text || '';
      $('supportText').style.display = s.text ? '' : 'none';
      $('faqList').innerHTML = (s.faq || []).map(item => `
        <details class="faq-item"><summary>${esc(item.q || '')}<span>＋</span></summary><p>${esc(item.a || '')}</p></details>`).join('') || '<div class="news-empty"><div><p>Вопросов пока нет. Их добавит администратор.</p></div></div>';
      setTimeout(() => this.observeReveals($('panel-projects')), 30);
    },

    renderTeam() {
      const members = (A.state.team || []).filter(m => m.visible !== false || A.isAdmin()).sort((a,b) => (a.order || 0) - (b.order || 0));
      $('teamList').innerHTML = members.map(m => {
        const socials = Object.entries(m.socials || {}).filter(entry => entry[1]).map(entry => {
          const href = entry[0] === 'email' ? 'mailto:' + entry[1] : entry[0] === 'telegram' ? 'https://t.me/' + entry[1] : entry[0] === 'github' ? 'https://github.com/' + entry[1] : entry[1];
          return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(entry[0].toUpperCase()) + ' ↗</a>';
        }).join('');
        return `<article class="team-member reveal">
          <div class="team-member__photo">${m.avatar ? '<img src="' + esc(m.avatar) + '" alt="">' : '<span>' + esc((m.name || '?').charAt(0).toUpperCase()) + '</span>'}</div>
          <div class="team-member__body"><span class="team-member__role">${esc(m.role || 'Участник')}</span><h3>${esc(m.name || 'Без имени')}</h3><p class="team-member__title">${esc(m.title || '')}</p><p>${esc(m.bio || '')}</p><div class="team-member__socials">${socials}</div></div>
          ${m.visible === false ? '<span class="team-member__hidden">СКРЫТ</span>' : ''}
        </article>`;
      }).join('') || '<div class="news-empty"><div><div class="news-empty__icon">NT</div><h3>Команда пока пуста</h3><p>Участников добавит администратор.</p></div></div>';
      setTimeout(() => this.observeReveals($('panel-team')), 30);
    },

    /* ---------- view / language / refresh ---------- */
    setView(mode) {
      document.body.dataset.view = ['mobile','desktop'].includes(mode) ? mode : 'auto';
      document.body.classList.toggle('bottom-nav-off', !A.setting('mobile.bottomNav'));
      setTimeout(() => this.moveIndicator(), 120);
    },
    applyLanguage() {
      const en = A.setting('language.ui') === 'en';
      const map = {
        home:['Главная','Home'], news:['Новости','News'], about:['О нас','About'],
        projects:['Проекты','Projects'], team:['Команда','Team'], contacts:['Контакты','Contacts'],
        support:['Поддержка','Support'], settings:['Настройки','Settings'], auth:['Войти','Sign in']
      };
      document.querySelectorAll('.nav-link').forEach(b => {
        const l = b.querySelector('.nav-link__label');
        if (l && map[b.dataset.tab]) l.textContent = map[b.dataset.tab][en ? 1 : 0];
      });
      $('newsTitle').textContent = en ? 'News' : A.state.site.newsTitle;
      document.getElementById('panel-about').querySelector('.section-title').textContent = en ? 'About' : 'О нас';
      document.getElementById('panel-settings').querySelector('.section-title').textContent = en ? 'Settings' : 'Настройки';
    },
    refreshAll() {
      if (window.Settings) { Settings.apply(); Settings.select(Settings.active); }
      if (window.Auth) Auth.render();
      if (window.Admin) Admin.renderList();
      this.renderNews();
      this.renderPages();
      this.renderTeam();
      this.renderCustomTabs();
      this.applyLogos();
      this.applyLanguage();
      this.moveIndicator();
    }
  };

  window.UI = UI;
})();
