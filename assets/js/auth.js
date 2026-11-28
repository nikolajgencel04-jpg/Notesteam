/* =========================================================
   auth.js — login, registration, password strength,
   extended profile (avatar, banner, socials), backend sync
   ========================================================= */
(function () {
  'use strict';
  const A = window.App;
  const $ = id => document.getElementById(id);
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

  const Auth = {
    view: 'login',

    init() {
      $('loginForm').addEventListener('submit', e => { e.preventDefault(); this.login(); });
      $('registerForm').addEventListener('submit', e => { e.preventDefault(); this.register(); });
      $('toRegister').addEventListener('click', () => this.show('register'));
      $('toLogin').addEventListener('click', () => this.show('login'));
      $('headerLogin').addEventListener('click', () => { UI.switchTab('auth'); this.show(A.currentUser() ? 'profile' : 'login'); });
      $('logoutBtn').addEventListener('click', () => this.logout());
      $('editProfileBtn').addEventListener('click', () => this.editProfile());
      $('profileAdminBtn').addEventListener('click', () => Admin.open());
      $('forgotBtn').addEventListener('click', () => this.forgot());

      $('avatarEditBtn').addEventListener('click', () => $('avatarInput').click());
      $('bannerEditBtn').addEventListener('click', () => $('bannerInput').click());
      $('avatarInput').addEventListener('change', e => this.uploadImage(e.target, 'avatar'));
      $('bannerInput').addEventListener('change', e => this.uploadImage(e.target, 'banner'));

      document.querySelectorAll('[data-eye]').forEach(btn => btn.addEventListener('click', () => {
        const input = $(btn.dataset.eye);
        input.type = input.type === 'password' ? 'text' : 'password';
        btn.textContent = input.type === 'password' ? '◉' : '◎';
      }));
      $('regPass').addEventListener('input', () => this.renderStrength($('regPass').value));

      const changeBtn = document.createElement('button');
      changeBtn.className = 'btn btn--ghost';
      changeBtn.id = 'changePassBtn';
      changeBtn.innerHTML = 'Сменить пароль <span class="btn__arrow">↗</span>';
      changeBtn.addEventListener('click', () => this.changePassword());
      $('logoutBtn').before(changeBtn);

      const clearBtn = document.createElement('button');
      clearBtn.className = 'btn btn--ghost';
      clearBtn.id = 'clearImagesBtn';
      clearBtn.innerHTML = 'Убрать изображения';
      clearBtn.addEventListener('click', () => this.clearImages());
      $('logoutBtn').before(clearBtn);

      this.applyAuthSettings();
      this.render();
    },

    show(view) {
      this.view = view;
      $('loginView').hidden = view !== 'login';
      $('registerView').hidden = view !== 'register';
      $('profileView').hidden = view !== 'profile';
      const kicker = $('authKicker');
      if (view === 'login') { $('authTitle').textContent = 'Войти'; $('authSubtitle').textContent = 'Введите почту и пароль.'; kicker.textContent = '05 / ДОСТУП'; }
      if (view === 'register') { $('authTitle').textContent = 'Регистрация'; $('authSubtitle').textContent = 'Потребуется надёжный пароль.'; kicker.textContent = '05 / НОВЫЙ АККАУНТ'; }
      if (view === 'profile') { $('authTitle').textContent = 'Профиль'; $('authSubtitle').textContent = 'Ваш аккаунт NotesTeam.'; kicker.textContent = '05 / ПРОФИЛЬ'; }
      $('authCard').classList.toggle('tilt-enabled', !!A.setting('auth.tilt'));
    },

    render() {
      const user = A.currentUser();
      document.body.classList.toggle('is-admin', !!A.isAdmin());
      $('headerLogin').textContent = user ? (user.name || 'Профиль') : 'Войти';
      if (user) this.renderProfile(user);
      this.show(user && (this.view === 'profile' || document.getElementById('panel-auth').classList.contains('is-active')) ? 'profile' : this.view);
      if (window.API && API.enabled) API.applyBadge();
    },

    renderProfile(user) {
      const p = A.profile(user);
      const initial = (user.name || user.email || 'N').trim().charAt(0).toUpperCase();
      $('profileInitial').textContent = initial;
      $('profileName').textContent = user.name || 'Участник';
      $('profileEmail').textContent = A.setting('privacy.anonymize') ? this.maskEmail(user.email) : user.email;
      $('profileRole').textContent = user.role === 'admin' ? 'ADMIN / ROOT' : 'УЧАСТИНИК';
      $('profileTitle').textContent = p.title || (user.role === 'admin' ? 'Администратор сайта' : 'Участник NotesTeam');
      $('profileStatus').textContent = 'Статус: ' + (p.statusText || user.statusText || 'на связи');
      $('profileBio').textContent = p.bio || user.bio || '';
      $('profileBio').style.display = (p.bio || user.bio) ? '' : 'none';

      $('statLevel').textContent = String(user.role === 'admin' ? '99' : Math.min(99, 1 + Math.floor((Date.now() - new Date(user.createdAt).getTime()) / 86400000))).padStart(2, '0');
      $('statNotes').textContent = String((A.state.news || []).filter(n => n.authorId === user.id).length).padStart(2, '0');
      $('statDays').textContent = String(Math.max(0, Math.floor((Date.now() - new Date(user.createdAt).getTime()) / 86400000)));
      $('profileAdminBtn').hidden = !A.isAdmin();

      const avatar = $('profileAvatar');
      avatar.style.setProperty('--avatar-size', A.setting('profile.avatarSize') + 'px');
      const shape = A.setting('profile.avatarStyle');
      avatar.style.borderRadius = shape === 'circle' ? '50%' : shape === 'diamond' ? '18px' : '22px';
      avatar.querySelector('.avatar__ring').style.display = A.setting('profile.ring') ? '' : 'none';
      const avatarImg = $('profileAvatarImg');
      if (p.avatar) { avatarImg.src = p.avatar; avatarImg.hidden = false; $('profileInitial').hidden = true; }
      else { avatarImg.hidden = true; $('profileInitial').hidden = false; }

      const banner = $('profileBanner');
      const showBanner = A.setting('profile.showBanner');
      banner.style.display = showBanner ? '' : 'none';
      banner.style.height = A.setting('profile.bannerHeight') + 'px';
      banner.style.backgroundImage = p.banner ? 'url("' + String(p.banner).replace(/"/g, '%22') + '")' : '';
      banner.classList.toggle('is-default', !p.banner);

      const location = $('profileLocation');
      location.textContent = p.location ? '⌖ ' + p.location : '';
      location.hidden = !p.location;
      const badges = $('profileBadges');
      const badgeList = Array.isArray(p.badges) ? p.badges : [];
      badges.textContent = badgeList.map(b => '✳ ' + b).join('   ');
      badges.hidden = !badgeList.length || !A.setting('profile.showBadges');

      const socials = $('profileSocials');
      const links = [
        ['telegram', p.telegram, 'https://t.me/'],
        ['github', p.github, 'https://github.com/'],
        ['website', p.website, ''],
        ['email', p.email || user.email, 'mailto:']
      ].filter(item => item[1]);
      socials.innerHTML = links.map(item => {
        const href = item[2] && !/^https?:|^mailto:/i.test(item[1]) ? item[2] + item[1] : item[1];
        return '<a href="' + A.escapeHtml(href) + '" target="_blank" rel="noopener">' + A.escapeHtml(item[0].toUpperCase()) + ' ↗</a>';
      }).join('');
      socials.style.display = links.length && A.setting('profile.showSocials') ? '' : 'none';

      document.querySelector('.profile-stats').style.display = A.setting('profile.showStats') ? '' : 'none';
      $('profileEmail').style.display = A.setting('privacy.hideEmail') ? 'none' : '';
      if (window.API && API.enabled) API.applyBadge();
    },

    maskEmail(email) {
      const [name, domain] = String(email).split('@');
      return name.slice(0, 2) + '•••@' + domain;
    },

    /* --- password rules / strength --- */
    passwordRules() {
      const s = A.state.settings.security;
      return [
        { key:'length', label:'≥ ' + s.minLength + ' символов', test: p => p.length >= s.minLength },
        { key:'lower', label:'строчные буквы', test: p => /[a-zа-яё]/.test(p), on:s.requireLower },
        { key:'upper', label:'заглавные буквы', test: p => /[A-ZА-ЯЁ]/.test(p), on:s.requireUpper },
        { key:'digit', label:'цифра', test: p => /\d/.test(p), on:s.requireDigit },
        { key:'symbol', label:'спецсимвол', test: p => /[^A-Za-zА-Яа-яЁё0-9\s]/.test(p), on:s.requireSymbol },
        { key:'common', label:'не разбитые шаблоны', test: p => !/(1234|password|qwerty|1111|0000|admin|3301)/i.test(p) && !/(.)\1{3,}/.test(p), on:s.blockCommon, inverse:true }
      ].filter(r => r.on !== false);
    },

    checkPassword(password) {
      const rules = this.passwordRules();
      const passed = rules.filter(r => r.test(password)).length;
      return { score: Math.round(passed / rules.length * 5), passed, total: rules.length, ok: passed === rules.length, rules };
    },

    renderStrength(password) {
      if (!A.setting('auth.showStrength')) return;
      const res = this.checkPassword(password);
      document.querySelectorAll('#strengthBox .strength__bars i').forEach((bar, i) => bar.classList.toggle('on', i < res.score));
      $('strengthLabel').textContent = !password ? 'Введите пароль' : res.ok ? 'Надёжный пароль' : res.score <= 2 ? 'Слабый пароль' : 'Почти готово';
      $('strengthScore').textContent = res.score + '/5';
      $('strengthRules').innerHTML = res.rules.map(r => `<li class="${r.test(password) ? 'ok' : ''}">${A.escapeHtml(r.label)}</li>`).join('');
    },

    validateEmail(email) {
      if (!EMAIL_RE.test(email)) return 'Введите корректный адрес почты.';
      const domain = A.setting('security.emailDomain');
      if (domain && domain !== '*' && !email.toLowerCase().endsWith('@' + domain.toLowerCase().replace('@',''))) return 'Разрешены только адреса @' + domain + '.';
      return '';
    },

    async login() {
      const email = $('loginEmail').value.trim().toLowerCase();
      const pass = $('loginPass').value;
      const err = $('loginError');
      err.textContent = '';
      if (!email || !pass) { err.textContent = 'Заполните почту и пароль.'; return; }

      if (window.API && API.enabled) {
        try {
          const data = await API.login(email, pass);
          A.state.stats.logins++;
          A.log('LOGIN_OK', email);
          this.render();
          this.show('profile');
          UI.toast('Добро пожаловать, ' + (data.user.name || email) + '!');
          UI.confetti();
        } catch (e) { err.textContent = e.message; A.log('LOGIN_FAIL', email); }
        return;
      }

      const user = A.state.users.find(u => u.email === email);
      if (!user) { err.textContent = 'Аккаунт не найден.'; A.log('LOGIN_FAIL', 'unknown email'); return; }
      if (user.status !== 'active') { err.textContent = 'Аккаунт заблокирован.'; return; }
      if (user.lockedUntil && user.lockedUntil > Date.now()) {
        err.textContent = 'Временная блокировка: ' + Math.ceil((user.lockedUntil - Date.now()) / 60000) + ' мин.';
        return;
      }
      if (A.hashPassword(pass, user.salt, 3000) !== user.hash) {
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        if (user.loginAttempts >= A.setting('security.maxAttempts')) {
          user.lockedUntil = Date.now() + A.setting('security.lockMinutes') * 60000;
          user.loginAttempts = 0;
          err.textContent = 'Слишком много попыток. Вход заблокирован.';
        } else err.textContent = 'Неверный пароль. Попыток осталось: ' + (A.setting('security.maxAttempts') - user.loginAttempts);
        A.log('LOGIN_FAIL', email);
        A.save();
        return;
      }
      user.loginAttempts = 0; user.lockedUntil = 0; user.lastLogin = new Date().toISOString();
      A.state.stats.logins++;
      A.session = { userId:user.id, token:A.uid('token'), startedAt:Date.now(), expiresAt:Date.now() + A.setting('security.sessionDays') * 86400000 };
      A.saveSession(A.setting('privacy.remember') && $('rememberMe').checked);
      A.save();
      A.log('LOGIN_OK', email);
      this.render();
      this.show('profile');
      UI.toast('Добро пожаловать, ' + (user.name || user.email) + '!');
      UI.confetti();
    },

    async register() {
      const err = $('registerError');
      err.textContent = '';
      if (!A.setting('security.registration')) { err.textContent = 'Регистрация отключена администратором.'; return; }
      const email = $('regEmail').value.trim().toLowerCase();
      const name = $('regName').value.trim().slice(0, 32) || email.split('@')[0];
      const pass = $('regPass').value;
      const pass2 = $('regPass2').value;
      const emailErr = this.validateEmail(email);
      if (emailErr) { err.textContent = emailErr; return; }
      if (email === A.ADMIN_EMAIL) { err.textContent = 'Этот адрес зарезервирован.'; return; }
      const strength = this.checkPassword(pass);
      if (!strength.ok) { err.textContent = 'Пароль не соответствует правилам надёжности (' + strength.passed + '/' + strength.total + ').'; this.renderStrength(pass); return; }
      if (pass !== pass2) { err.textContent = 'Пароли не совпадают.'; return; }

      if (window.API && API.enabled) {
        try {
          const data = await API.register(email, name, pass);
          A.state.stats.registrations++;
          A.log('REGISTER', email);
          this.render();
          this.show('profile');
          UI.toast('Аккаунт создан. Добро пожаловать!');
          UI.confetti();
        } catch (e) { err.textContent = e.message; }
        return;
      }

      if (A.state.users.some(u => u.email === email)) { err.textContent = 'Такой аккаунт уже существует.'; return; }
      const salt = A.uid('salt');
      const user = {
        id:A.uid('user'), email, name, role:'user', status:'active', salt,
        hash:A.hashPassword(pass, salt, 3000), createdAt:new Date().toISOString(), lastLogin:null,
        loginAttempts:0, lockedUntil:0, statusText:'на связи', bio:'',
        profile:{ avatar:'', banner:'', title:'Участник', bio:'', statusText:'на связи', location:'', website:'', telegram:'', github:'', badges:[] }
      };
      A.state.users.push(user);
      A.state.stats.registrations++;
      A.save();
      A.log('REGISTER', email);
      A.session = { userId:user.id, token:A.uid('token'), startedAt:Date.now(), expiresAt:Date.now() + A.setting('security.sessionDays') * 86400000 };
      A.saveSession(A.setting('privacy.remember') && $('rememberMe').checked);
      A.save();
      this.render();
      this.show('profile');
      UI.toast('Аккаунт создан. Добро пожаловать!');
      UI.confetti();
    },

    logout() {
      const u = A.currentUser();
      A.log('LOGOUT', u ? u.email : '—');
      if (window.API && API.enabled) API.logout();
      A.clearSession();
      this.view = 'login';
      this.render();
      this.show('login');
      UI.toast('Вы вышли из аккаунта.');
    },

    editProfile() {
      const user = A.currentUser();
      if (!user) return;
      const p = A.profile(user);
      UI.prompt('Редактирование профиля', [
        { key:'name', label:'Имя', value:user.name },
        { key:'email', label:'Почта', value:user.email, type:'email' },
        { key:'title', label:'Заголовок / должность', value:p.title || '' },
        { key:'statusText', label:'Статус', value:p.statusText || '' },
        { key:'location', label:'Город / местоположение', value:p.location || '' },
        { key:'bio', label:'О себе', value:p.bio || '', type:'textarea' },
        { key:'telegram', label:'Telegram', value:p.telegram || '' },
        { key:'github', label:'GitHub', value:p.github || '' },
        { key:'website', label:'Сайт', value:p.website || '' },
        { key:'badges', label:'Значки через запятую', value:(p.badges || []).join(', ') },
        { key:'avatar', label:'Ссылка на аватарку (или оставьте текущую)', value:p.avatar || '' },
        { key:'banner', label:'Ссылка на баннер (или оставьте текущий)', value:p.banner || '' }
      ], values => {
        const email = values.email.trim().toLowerCase();
        if (!EMAIL_RE.test(email)) { UI.toast('Некорректная почта.'); return false; }
        if (email !== user.email && A.state.users.some(u => u.email === email)) { UI.toast('Почта уже занята.'); return false; }
        if (email === A.ADMIN_EMAIL && user.email !== A.ADMIN_EMAIL) { UI.toast('Почта зарезервирована.'); return false; }
        const fields = {
          email, name:values.name.trim().slice(0, 32) || user.name,
          title:values.title.slice(0, 60), statusText:values.statusText.slice(0, 40),
          location:values.location.slice(0, 60), bio:values.bio.slice(0, 500),
          telegram:values.telegram.slice(0, 80), github:values.github.slice(0, 80),
          website:values.website.slice(0, 120),
          badges:values.badges.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8),
          avatar:values.avatar.trim(), banner:values.banner.trim()
        };
        if (window.API && API.enabled) {
          API.profile(fields).then(() => { A.log('PROFILE_EDIT', email); this.render(); UI.toast('Профиль обновлён на сервере.'); API.schedulePush(); })
            .catch(e => UI.toast('Ошибка: ' + e.message));
          return;
        }
        user.name = fields.name; user.email = email;
        Object.assign(A.profile(user), fields);
        user.statusText = fields.statusText; user.bio = fields.bio;
        A.save(); A.log('PROFILE_EDIT', email);
        this.render(); UI.toast('Профиль обновлён.');
      });
    },

    async uploadImage(input, kind) {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { UI.toast('Нужен PNG, JPEG, WebP или GIF.'); return; }
      UI.toast('Обрабатываем изображение…');
      try {
        const dataUrl = await this.resizeImage(file, kind === 'avatar' ? 512 : 1400, kind === 'avatar' ? 512 : 420);
        let url = dataUrl;
        if (window.API && API.enabled) {
          const uploaded = await API.upload(dataUrl);
          url = uploaded.url;
        }
        const user = A.currentUser();
        if (!user) return;
        A.profile(user)[kind] = url;
        A.save();
        if (window.API && API.enabled) await API.profile({ [kind]:url });
        A.log(kind === 'avatar' ? 'AVATAR_SET' : 'BANNER_SET', url.slice(0, 60));
        this.renderProfile(user);
        UI.toast(kind === 'avatar' ? 'Аватарка обновлена.' : 'Баннер обновлён.');
      } catch (e) { UI.toast('Не удалось загрузить: ' + e.message); }
    },

    resizeImage(file, maxWidth, maxHeight) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Чтение файла'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Декодирование изображения'));
          img.onload = () => {
            const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.84));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    },

    clearImages() {
      const user = A.currentUser();
      if (!user) return;
      const p = A.profile(user);
      p.avatar = ''; p.banner = '';
      A.save();
      if (window.API && API.enabled) API.profile({ avatar:'', banner:'' }).catch(e => UI.toast(e.message));
      this.renderProfile(user);
      UI.toast('Изображения убраны.');
    },

    changePassword() {
      const user = A.currentUser();
      if (!user) return;
      UI.prompt('Смена пароля', [
        { key:'old', label:'Текущий пароль', type:'password' },
        { key:'next', label:'Новый пароль', type:'password' },
        { key:'repeat', label:'Повторите новый', type:'password' }
      ], values => {
        if (window.API && API.enabled) {
          API.password(values.old, values.next).then(() => { A.log('PASSWORD_CHANGE', user.email); UI.toast('Пароль изменён на сервере.'); })
            .catch(e => UI.toast('Ошибка: ' + e.message));
          return;
        }
        if (A.hashPassword(values.old, user.salt, 3000) !== user.hash) { UI.toast('Текущий пароль неверен.'); return false; }
        const check = this.checkPassword(values.next);
        if (!check.ok) { UI.toast('Новый пароль не соответствует правилам надёжности.'); return false; }
        if (values.next !== values.repeat) { UI.toast('Пароли не совпадают.'); return false; }
        user.salt = A.uid('salt');
        user.hash = A.hashPassword(values.next, user.salt, 3000);
        if (user.email === A.ADMIN_EMAIL) { A.state.site.adminHash = user.hash; A.state.site.adminSalt = user.salt; A.ADMIN_HASH = user.hash; A.ADMIN_SALT = user.salt; }
        A.save(); A.log('PASSWORD_CHANGE', user.email);
        UI.toast('Пароль изменён.');
        return true;
      });
    },

    forgot() {
      if (window.API && API.enabled) {
        UI.alert('Восстановление доступа', 'На сервере включена локальная авторизация. Восстановление пароля по почте станет доступно после подключения SMTP.<br><br>Пока используйте смену пароля в профиле.');
        return;
      }
      UI.prompt('Восстановление доступа (локально)', [
        { key:'email', label:'Почта аккаунта', type:'email' }
      ], values => {
        const email = values.email.trim().toLowerCase();
        const user = A.state.users.find(u => u.email === email);
        if (!user) { UI.toast('Аккаунт не найден.'); return false; }
        const temp = 'Nt' + Math.random().toString(36).slice(2, 8) + 'X9!';
        user.salt = A.uid('salt');
        user.hash = A.hashPassword(temp, user.salt, 3000);
        user.loginAttempts = 0; user.lockedUntil = 0;
        A.save(); A.log('PASSWORD_RESET', email);
        UI.alert('Новый временный пароль', 'Почтовый сервер не подключён, поэтому пароль показан здесь. Смените его после входа.<br><br><code style="font-size:18px;letter-spacing:2px">' + A.escapeHtml(temp) + '</code>');
        return true;
      });
    },

    applyAuthSettings() {
      $('rememberMe').checked = !!A.setting('auth.rememberDefault');
      document.querySelectorAll('.input-eye').forEach(el => el.style.display = A.setting('auth.showEye') ? '' : 'none');
      $('strengthBox').style.display = A.setting('auth.showStrength') ? '' : 'none';
      const p = A.setting('profile');
      $('profileBanner').style.display = p.showBanner ? '' : 'none';
      $('profileBanner').style.height = p.bannerHeight + 'px';
      $('profileSocials').style.display = p.showSocials ? '' : 'none';
      $('profileBadges').style.display = p.showBadges ? '' : 'none';
    }
  };

  window.Auth = Auth;
})();
