/* =========================================================
   admin.js — 100 working admin functions (admin role only)
   ========================================================= */
(function () {
  'use strict';
  const A = window.App;
  const $ = id => document.getElementById(id);
  const esc = A.escapeHtml;

  const F = [];
  const add = (cat, id, icon, name, desc, run) => F.push({ cat, id, icon, name, desc, run });

  function finish(fnId, text) {
    A.state.stats.adminActions++;
    A.log('ADMIN_FN', fnId);
    A.save();
    if (window.API && API.enabled && API.admin) API.schedulePush();
    UI.refreshAll();
    Admin.updateFoot();
    UI.toast(text || 'Готово.');
  }
  function done(text, fn) {
    const fnId = window.currentAdminFn || 'admin';
    try {
      const result = fn && fn();
      if (result === false) return;
      if (result && typeof result.then === 'function') {
        result.then(r => { if (r !== false) finish(fnId, text); })
          .catch(e => { UI.toast('Ошибка: ' + e.message); A.log('ADMIN_ERROR', fnId + ': ' + e.message); A.state.stats.errors++; });
        return;
      }
      finish(fnId, text);
    } catch (e) {
      A.state.stats.errors++;
      A.log('ADMIN_ERROR', fnId + ': ' + e.message);
      UI.toast('Ошибка: ' + e.message);
    }
  }
  function setS(path, value) { A.setSetting(path, value); }
  function setSite(path, value) { A.setPath(A.state.site, path, value); A.save(); }
  function promptSet(title, label, path, opts) {
    opts = opts || {};
    UI.prompt(title, [{ key:'v', label, value: (opts.site ? A.getPath(A.state.site, path) : A.setting(path)), type:opts.type || 'text', options:opts.options }], v => {
      const value = opts.type === 'number' ? Number(v.v) : v.v;
      if (opts.type === 'number' && (isNaN(value) || value < opts.min || value > opts.max)) { UI.toast('Введите число от ' + opts.min + ' до ' + opts.max); return false; }
      if (opts.type === 'text' && !String(value).trim()) { UI.toast('Поле не может быть пустым.'); return false; }
      opts.site ? setSite(path, value) : setS(path, value);
      done(title + ': сохранено');
    });
  }
  function toggleFn(id, path, name, site) {
    return { cat:'', id, icon:'⇄', name, desc:'Включить / выключить: ' + name.toLowerCase() + '.', run() {
      const obj = site ? A.state.users && A.state.site : A.state.settings;
      const current = A.getPath(obj, path);
      A.setPath(obj, path, !current); A.save();
      done(name + ': ' + (!current ? 'включено' : 'выключено'));
    }};
  }
  function newsPicker(cb, emptyMessage) {
    if (!A.state.news.length) { UI.toast(emptyMessage || 'Лента новостей пуста.'); return; }
    UI.prompt('Выберите запись', [{ key:'id', label:'Запись', type:'select', options:A.state.news.map(n => [n.id, (n.pinned ? '★ ' : '') + n.title.slice(0, 48)]) }], v => cb(A.state.news.find(n => n.id === v.id), v));
  }
  function userPicker(cb, filter) {
    const users = A.state.users.filter(filter || (() => true));
    if (!users.length) { UI.toast('Подходящих пользователей нет.'); return; }
    UI.prompt('Выберите пользователя', [{ key:'id', label:'Аккаунт', type:'select', options:users.map(u => [u.id, u.email + (u.role === 'admin' ? ' [admin]' : '')]) }], v => cb(users.find(u => u.id === v.id)));
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type:type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const BACKUP_KEY = 'notesteam.backups.v1';
  function backups() { try { return JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]'); } catch (e) { return []; } }
  function saveBackups(list) { localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, 10))); }

  /* ---------------- 1–20: КОНТЕНТ ---------------- */
  add('Контент','content_news_add','✚','Добавить новость','Создать запись в ленте.',() => UI.prompt('Новая новость',[
    { key:'title', label:'Заголовок' }, { key:'category', label:'Категория', type:'select', options:A.state.categories.map(c => [c,c]) },
    { key:'text', label:'Текст', type:'textarea' }, { key:'pinned', label:'Закрепить', type:'select', options:[['no','Нет'],['yes','Да']] }
  ], v => {
    if (!v.title.trim() || !v.text.trim()) { UI.toast('Заполните заголовок и текст.'); return false; }
    A.state.news.unshift({ id:A.uid('news'), title:v.title.trim(), text:v.text.trim(), category:v.category, pinned:v.pinned === 'yes', published:true, authorId:(A.currentUser()||{}).id, createdAt:new Date().toISOString(), views:0 });
    A.state.stats.newsAdded++; done('Новость добавлена.');
  }));

  add('Контент','content_news_edit','✎','Редактировать новость','Изменить заголовок и текст записи.',() => newsPicker(n => {
    UI.prompt('Редактирование', [{ key:'title', label:'Заголовок', value:n.title }, { key:'text', label:'Текст', type:'textarea', value:n.text }], v => {
      if (!v.title.trim()) return false;
      n.title = v.title.trim(); n.text = v.text; n.updatedAt = new Date().toISOString(); done('Новость обновлена.');
    });
  }));

  add('Контент','content_news_delete','✕','Удалить новость','Удалить выбранную запись.',() => newsPicker(n => UI.confirm('Удаление записи', 'Удалить «' + n.title + '»?', () => {
    A.state.news = A.state.news.filter(x => x.id !== n.id); A.state.stats.newsDeleted++; done('Новость удалена.');
  }, true)));

  add('Контент','content_news_delete_all','⌫','Удалить все новости','Очистить ленту целиком.',() => UI.confirm('Очистить ленту', 'Будут удалены все новости (' + A.state.news.length + ').', () => {
    A.state.stats.newsDeleted += A.state.news.length; A.state.news = []; done('Лента очищена.');
  }, true));

  add('Контент','content_news_publish','◉','Опубликовать / скрыть','Переключить статус публикации записи.',() => newsPicker(n => { n.published = !n.published; done('Статус: ' + (n.published ? 'опубликовано' : 'черновик')); }));

  add('Контент','content_news_pin','★','Закрепить запись','Переключить закрепление новости.',() => newsPicker(n => { n.pinned = !n.pinned; done(n.pinned ? 'Запись закреплена.' : 'Закрепление снято.'); }));

  add('Контент','content_news_duplicate','⧉','Дублировать новость','Создать копию выбранной записи.',() => newsPicker(n => {
    A.state.news.unshift(Object.assign({}, n, { id:A.uid('news'), title:n.title + ' (копия)', pinned:false, createdAt:new Date().toISOString() }));
    done('Копия создана.');
  }));

  add('Контент','content_news_clear_drafts','◌','Удалить черновики','Удалить все неопубликованные записи.',() => UI.confirm('Удалить черновики', 'Неопубликованные записи будут удалены.', () => {
    const n = A.state.news.filter(x => !x.published).length; A.state.news = A.state.news.filter(x => x.published); done('Удалено черновиков: ' + n);
  }, true));

  add('Контент','content_news_sort_new','↓','Сортировка: новые','Отсортировать ленту по дате (сначала новые).',() => { A.state.news.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)); done('Сортировка обновлена.'); });
  add('Контент','content_news_sort_old','↑','Сортировка: старые','Отсортировать ленту по дате (сначала старые).',() => { A.state.news.sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt)); done('Сортировка обновлена.'); });
  add('Контент','content_news_sort_title','A','Сортировка: A–Я','Отсортировать записи по заголовку.',() => { A.state.news.sort((a,b) => a.title.localeCompare(b.title,'ru')); done('Сортировка обновлена.'); });

  add('Контент','content_news_category','◫','Изменить категорию','Назначить категорию выбранной записи.',() => newsPicker(n => UI.prompt('Категория записи', [{ key:'c', label:'Категория', type:'select', options:A.state.categories.map(c => [c,c]) }], v => { n.category = v.c; done('Категория обновлена.'); })));

  add('Контент','content_cat_add','＋','Добавить категорию','Создать новую категорию новостей.',() => UI.prompt('Новая категория',[{ key:'name', label:'Название' }], v => {
    if (!v.name.trim()) return false;
    if (A.state.categories.includes(v.name.trim())) { UI.toast('Такая категория уже есть.'); return false; }
    A.state.categories.push(v.name.trim()); done('Категория добавлена.');
  }));

  add('Контент','content_cat_rename','✎','Переименовать категорию','Изменить название категории.',() => UI.prompt('Категория',[{ key:'old', label:'Категория', type:'select', options:A.state.categories.map(c => [c,c]) },{ key:'next', label:'Новое название' }], v => {
    A.state.categories = A.state.categories.map(c => c === v.old ? v.next.trim() : c);
    A.state.news.forEach(n => { if (n.category === v.old) n.category = v.next.trim(); });
    done('Категория переименована.');
  }));

  add('Контент','content_cat_delete','－','Удалить категорию','Удалить категорию (записи останутся).',() => UI.prompt('Удалить категорию',[{ key:'c', label:'Категория', type:'select', options:A.state.categories.map(c => [c,c]) }], v => {
    A.state.categories = A.state.categories.filter(c => c !== v.c); done('Категория удалена.');
  }));

  add('Контент','content_cat_clear','⊘','Очистить категории','Удалить все категории.',() => UI.confirm('Категории', 'Удалить все категории? Записи останутся без категории.', () => { A.state.categories = []; done('Категории удалены.'); }, true));

  add('Контент','content_news_export','⇩','Экспорт новостей','Скачать ленту в JSON.',() => { download('notesteam-news.json', JSON.stringify(A.state.news, null, 2)); done('Новости экспортированы.'); });

  add('Контент','content_news_import','⇧','Импорт новостей','Добавить записи из JSON.',() => UI.prompt('Импорт JSON',[{ key:'json', label:'JSON массив новостей', type:'textarea' }], v => {
    let arr = JSON.parse(v.json); if (!Array.isArray(arr)) throw new Error('Ожидался массив');
    arr.forEach(n => A.state.news.unshift(Object.assign({ id:A.uid('news'), title:'Без названия', text:'', category:A.state.categories[0] || '', pinned:false, published:true, createdAt:new Date().toISOString() }, n, { id:A.uid('news') })));
    done('Импортировано записей: ' + arr.length);
  }));

  add('Контент','content_news_prefix','#','Префикс заголовков','Добавить префикс ко всем заголовкам.',() => UI.prompt('Префикс',[{ key:'p', label:'Префикс', value:'[NT] ' }], v => { A.state.news.forEach(n => { if (!n.title.startsWith(v.p)) n.title = v.p + n.title; }); done('Префикс применён.'); }));

  add('Контент','content_news_bulk_status','◍','Статус всех записей','Опубликовать или скрыть все новости.',() => UI.prompt('Статус записей',[{ key:'s', label:'Статус', type:'select', options:[['publish','Опубликовать все'],['draft','В черновики']] }], v => { A.state.news.forEach(n => n.published = v.s === 'publish'); done('Статусы обновлены.'); }));

  /* ---------------- 21–35: ПОЛЬЗОВАТЕЛИ ---------------- */
  add('Пользователи','users_list','☰','Список аккаунтов','Показать все аккаунты в окне.',() => {
    UI.alert('Аккаунты (' + A.state.users.length + ')', '<div style="font:11px/1.8 var(--font-mono)">' + A.state.users.map(u => esc(u.email) + ' <span style="opacity:.5">/ ' + esc(u.role) + ' / ' + esc(u.status) + '</span>').join('<br>') + '</div>'); done('Список открыт.');
  });

  add('Пользователи','users_promote','↑','Назначить админом','Выдать роль администратора.',() => userPicker(u => {
    if (u.email === A.ADMIN_EMAIL) { UI.toast('Уже администратор.'); return; }
    u.role = 'admin'; done(u.email + ' — администратор.');
  }, u => u.role !== 'admin'));

  add('Пользователи','users_demote','↓','Снять роль админа','Понизить пользователя до участника.',() => userPicker(u => {
    if (u.email === A.ADMIN_EMAIL) { UI.toast('Главный админ не может быть понижен.'); return; }
    u.role = 'user'; done(u.email + ' — участник.');
  }, u => u.role === 'admin' && u.email !== A.ADMIN_EMAIL));

  add('Пользователи','users_ban','⊘','Заблокировать','Запретить вход пользователю.',() => userPicker(u => {
    if (u.email === A.ADMIN_EMAIL) { UI.toast('Нельзя заблокировать главный админ.'); return; }
    u.status = 'banned'; done(u.email + ' заблокирован.');
  }, u => u.status === 'active'));

  add('Пользователи','users_unban','⊙','Разблокировать','Вернуть пользователю доступ.',() => userPicker(u => { u.status = 'active'; u.loginAttempts = 0; u.lockedUntil = 0; done(u.email + ' разблокирован.'); }, u => u.status !== 'active'));

  add('Пользователи','users_delete','✕','Удалить аккаунт','Удалить выбранного пользователя.',() => userPicker(u => UI.confirm('Удаление аккаунта', 'Удалить ' + u.email + '?', () => {
    if (u.email === A.ADMIN_EMAIL) { UI.toast('Главный админ удалению не подлежит.'); return; }
    A.state.users = A.state.users.filter(x => x.id !== u.id); done('Аккаунт удалён.');
  }, true), u => u.email !== A.ADMIN_EMAIL));

  add('Пользователи','users_delete_nonadmin','⌫','Удалить всех участников','Очистить список обычных пользователей.',() => UI.confirm('Массовое удаление', 'Будут удалены все аккаунты кроме главного администратора.', () => {
    const n = A.state.users.length; A.state.users = A.state.users.filter(u => u.email === A.ADMIN_EMAIL); done('Удалено аккаунтов: ' + (n - 1));
  }, true));

  add('Пользователи','users_reset_pass','⟳','Сбросить пароль','Выдать пользователю временный пароль.',() => userPicker(u => {
    const temp = 'Nt' + Math.random().toString(36).slice(2, 8) + 'X9!';
    u.salt = A.uid('salt'); u.hash = A.hashPassword(temp, u.salt, 3000);
    UI.alert('Временный пароль', 'Пароль для ' + esc(u.email) + ':<br><br><code style="font-size:18px;letter-spacing:2px">' + temp + '</code>');
    done('Пароль сброшен.');
  }));

  add('Пользователи','users_change_email','@','Изменить почту','Сменить email выбранного аккаунта.',() => userPicker(u => UI.prompt('Новая почта',[{ key:'email', label:'Email', type:'email', value:u.email }], v => {
    const email = v.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
    if (email !== A.ADMIN_EMAIL && A.state.users.some(x => x.email === email)) { UI.toast('Почта занята.'); return false; }
    if (u.email === A.ADMIN_EMAIL) { UI.toast('Почту главного админа менять нельзя.'); return false; }
    u.email = email; done('Почта обновлена.');
  }), u => u.email !== A.ADMIN_EMAIL));

  add('Пользователи','users_set_name','✎','Изменить имя','Сменить отображаемое имя.',() => userPicker(u => UI.prompt('Имя пользователя',[{ key:'name', label:'Имя', value:u.name }], v => { u.name = v.name.trim().slice(0,32) || u.name; done('Имя обновлено.'); })));

  add('Пользователи','users_set_status','◉','Задать статус','Изменить текст статуса в профиле.',() => userPicker(u => UI.prompt('Статус',[{ key:'s', label:'Статус', value:u.statusText || '' }], v => { u.statusText = v.s.slice(0,40); done('Статус обновлён.'); })));

  add('Пользователи','users_clear_attempts','00','Сбросить попытки','Обнулить счётчик неудачных входов.',() => userPicker(u => { u.loginAttempts = 0; done('Попытки обнулены.'); }));

  add('Пользователи','users_unlock','♧','Снять блокировку','Убрать временную блокировку входа.',() => userPicker(u => { u.lockedUntil = 0; done('Блокировка снята.'); }));

  add('Пользователи','users_export','⇩','Экспорт пользователей','Скачать список аккаунтов в JSON (с хэшами).',() => { download('notesteam-users.json', JSON.stringify(A.state.users, null, 2)); done('Пользователи экспортированы.'); });

  add('Пользователи','users_import','⇧','Импорт пользователей','Добавить аккаунты из JSON.',() => UI.prompt('Импорт пользователей',[{ key:'json', label:'JSON массив', type:'textarea' }], v => {
    const arr = JSON.parse(v.json); if (!Array.isArray(arr)) throw new Error('Ожидался массив');
    let n = 0;
    arr.forEach(u => { if (!A.state.users.some(x => x.email === u.email)) { A.state.users.push(Object.assign({ id:A.uid('user'), role:'user', status:'active', createdAt:new Date().toISOString() }, u, { id:A.uid('user') })); n++; } });
    done('Добавлено аккаунтов: ' + n);
  }));

  /* ---------------- 36–50: ВНЕШНИЙ ВИД ---------------- */
  add('Внешний вид','view_bg','▧','Цвет фона','Изменить цвет страницы.',() => promptSet('Цвет фона','Цвет','appearance.bg',{type:'color'}));
  add('Внешний вид','view_fg','◐','Цвет текста','Изменить основной цвет текста.',() => promptSet('Цвет текста','Цвет','appearance.fg',{type:'color'}));
  add('Внешний вид','view_accent','◆','Акцентный цвет','Изменить цвет акцента (градация серого).',() => promptSet('Акцент','Цвет','appearance.accent',{type:'color'}));
  add('Внешний вид','view_line','─','Цвет линий','Изменить цвет границ и разделителей.',() => promptSet('Цвет линий','Цвет','appearance.line',{type:'color'}));
  add('Внешний вид','view_reset_palette','↺','Сброс палитры','Вернуть чёрно-белую палитру.',() => UI.confirm('Палитра', 'Сбросить цвета к значениям по умолчанию?', () => {
    const d = A.defaults.settings.appearance; ['bg','fg','muted','line','panel','accent'].forEach(k => A.state.settings.appearance[k] = d[k]); done('Палитра сброшена.');
  }));
  add('Внешний вид','view_font','Aa','Шрифт интерфейса','Выбрать гарнитуру сайта.',() => promptSet('Шрифт','Гарнитура','appearance.font',{type:'select',options:[['sans','Санс-сериф'],['mono','Моно'],['serif','СерИФ']]}));
  add('Внешний вид','view_font_size','A+','Размер шрифта','Изменить базовый кегль.',() => promptSet('Размер шрифта','Размер (px)','appearance.fontSize',{type:'number',min:12,max:22}));
  add('Внешний вид','view_radius','◜','Радиус блоков','Изменить скругление карточек.',() => promptSet('Радиус','Радиус (px)','cards.radius',{type:'number',min:0,max:28}));
  add('Внешний вид','view_header_h','▤','Высота шапки','Изменить высоту header.',() => promptSet('Высота шапки','Высота (px)','appearance.headerH',{type:'number',min:56,max:110}));
  add('Внешний вид','view_nav_style','▥','Стиль навигации','Выбрать стиль панели вкладок.',() => promptSet('Навигация','Стиль','nav.style',{type:'select',options:[['solid','Заливка'],['underline','Подчёркивание'],['outline','Контур'],['minimal','Минимал']]}));
  add('Внешний вид','view_theme_invert','◑','Инверсия эффектов','Инвертировать шум и сканлайны.',() => { const v = !A.setting('background.invertFx'); setS('background.invertFx', v); done('Инверсия: ' + v); });
  add('Внешний вид','view_anim_master','✦','Анимации','Включить или выключить все анимации.',() => { const v = !A.setting('animations.master'); setS('animations.master', v); done('Анимации: ' + (v ? 'вкл' : 'выкл')); });
  add('Внешний вид','view_anim_speed','»','Скорость анимаций','Изменить скорость всех эффектов.',() => promptSet('Скорость','Множитель','animations.speed',{type:'number',min:.25,max:3}));
  add('Внешний вид','view_show_grid','⊞','Сетка фона','Показать или скрыть сетку.',() => { const v = A.setting('background.grid') > 0; setS('background.grid', v ? 0 : 3.5); done('Сетка: ' + (!v ? 'вкл' : 'выкл')); });
  add('Внешний вид','view_show_noise','⠿','Зерно фона','Показать или скрыть шум.',() => { const v = A.setting('background.noise') > 0; setS('background.noise', v ? 0 : 3.5); done('Зерно: ' + (!v ? 'вкл' : 'выкл')); });

  /* ---------------- 51–65: СИСТЕМА ---------------- */
  add('Система','sys_brand','N','Название бренда','Изменить имя команды в шапке.',() => promptSet('Бренд','Название','brand',{site:true}));
  add('Система','sys_tagline','⌁','Подзаголовок бренда','Изменить строку под логотипом.',() => promptSet('Подзаголовок','Текст','brandSub',{site:true}));
  add('Система','sys_hero_title','H','Заголовок главной','Первая строка заголовка hero.',() => promptSet('Заголовок','Текст','heroTitle',{site:true}));
  add('Система','sys_hero_subtitle','H2','Вторая строка заголовка','Вторая строка заголовка hero.',() => promptSet('Строка 2','Текст','heroTitleTwo',{site:true}));
  add('Система','sys_hero_text','¶','Описание главной','Основной текст на главном экране.',() => promptSet('Описание','Текст','heroText',{site:true,type:'textarea'}));
  add('Система','sys_footer','©','Текст подвала','Изменить копирайт.',() => promptSet('Подвал','Текст','footerText',{site:true}));
  add('Система','sys_news_title','N','Заголовок новостей','Изменить название раздела.',() => promptSet('Новости','Заголовок','newsTitle',{site:true}));
  add('Система','sys_about_text','A','Текст «О нас»','Изменить описание команды.',() => promptSet('О нас','Текст','aboutText',{site:true,type:'textarea'}));
  add('Система','sys_notice','!','Уведомление на сайте','Показать строку уведомления.',() => promptSet('Уведомление','Текст','notice',{site:true,type:'textarea'}));
  add('Система','sys_notice_clear','×','Убрать уведомление','Очистить строку уведомления.',() => { setSite('notice',''); done('Уведомление убрано.'); });
  add('Система','sys_maintenance','⚙','Режим обслуживания','Включить технические работы.',() => { const v = !A.state.settings.system.maintenance; setS('system.maintenance', v); done('Обслуживание: ' + (v ? 'вкл' : 'выкл')); });
  add('Система','sys_version','V','Версия сайта','Изменить номер версии.',() => promptSet('Версия','Версия','system.version',{type:'text'}));
  add('Система','sys_build','B','Метка сборки','Изменить дату/метку сборки.',() => promptSet('Сборка','Метка','system.build',{type:'text'}));
  add('Система','sys_view','▣','ПК / мобильная версия','Принудительно переключить вид сайта.',() => UI.prompt('Версия сайта',[{ key:'v', label:'Режим', type:'select', options:[['auto','Авто'],['desktop','ПК'],['mobile','Мобильная']], value:A.setting('mobile.force') }], v => { setS('mobile.force', v.v); done('Режим: ' + v.v); }));
  add('Система','sys_lang','文','Язык интерфейса','Переключить русский / английский.',() => UI.prompt('Язык',[{ key:'l', label:'Язык', type:'select', options:[['ru','Русский'],['en','English']], value:A.setting('language.ui') }], v => { setS('language.ui', v.l); done('Язык изменён.'); }));

  /* ---------------- 66–77: БЕЗОПАСНОСТЬ ---------------- */
  add('Безопасность','sec_admin_pass','⚿','Пароль администратора','Сменить пароль главного аккаунта.',() => {
    const admin = A.state.users.find(u => u.email === A.ADMIN_EMAIL);
    UI.prompt('Новый пароль администратора',[{ key:'old', label:'Текущий пароль', type:'password' },{ key:'next', label:'Новый пароль', type:'password' },{ key:'repeat', label:'Повтор', type:'password' }], v => {
      if (window.API && API.enabled) {
        return API.password(v.old, v.next)
          .then(() => done('Пароль администратора изменён на сервере.'))
          .catch(e => UI.toast('Ошибка: ' + e.message));
      }
      if (A.hashPassword(v.old, admin.salt, 3000) !== admin.hash) { UI.toast('Текущий пароль неверен.'); return false; }
      const check = Auth.checkPassword(v.next);
      if (!check.ok) { UI.toast('Пароль не соответствует правилам надёжности.'); return false; }
      if (v.next !== v.repeat) { UI.toast('Пароли не совпадают.'); return false; }
      admin.salt = A.uid('salt'); admin.hash = A.hashPassword(v.next, admin.salt, 3000);
      A.state.site.adminHash = admin.hash; A.state.site.adminSalt = admin.salt;
      A.ADMIN_HASH = admin.hash; A.ADMIN_SALT = admin.salt;
      done('Пароль администратора изменён.');
    });
  });
  add('Безопасность','sec_registration','⊕','Регистрация','Разрешить или запретить новые аккаунты.',() => { const v = !A.setting('security.registration'); setS('security.registration', v); done('Регистрация: ' + (v ? 'открыта' : 'закрыта')); });
  add('Безопасность','sec_min_len','⌗','Мин. длина пароля','Минимальное количество символов.',() => promptSet('Длина пароля','Символов','security.minLength',{type:'number',min:6,max:20}));
  add('Безопасность','sec_require_upper','A','Заглавные буквы','Требовать заглавную букву.',() => { const v = !A.setting('security.requireUpper'); setS('security.requireUpper', v); done('Заглавные: ' + v); });
  add('Безопасность','sec_require_lower','a','Строчные буквы','Требовать строчную букву.',() => { const v = !A.setting('security.requireLower'); setS('security.requireLower', v); done('Строчные: ' + v); });
  add('Безопасность','sec_require_digit','1','Цифры','Требовать цифру.',() => { const v = !A.setting('security.requireDigit'); setS('security.requireDigit', v); done('Цифры: ' + v); });
  add('Безопасность','sec_require_symbol','#','Спецсимволы','Требовать специальный символ.',() => { const v = !A.setting('security.requireSymbol'); setS('security.requireSymbol', v); done('Спецсимволы: ' + v); });
  add('Безопасность','sec_block_common','⊘','Блокировка шаблонов','Запретить простые пароли и повторы.',() => { const v = !A.setting('security.blockCommon'); setS('security.blockCommon', v); done('Шаблоны: ' + (v ? 'блокируются' : 'разрешены')); });
  add('Безопасность','sec_max_attempts','03','Лимит попыток','Сколько неудачных входов разрешено.',() => promptSet('Попытки','Количество','security.maxAttempts',{type:'number',min:2,max:10}));
  add('Безопасность','sec_lock_time','⏱','Время блокировки','Минуты блокировки после лимита.',() => promptSet('Блокировка','Минут','security.lockMinutes',{type:'number',min:1,max:60}));
  add('Безопасность','sec_session_days','◷','Срок сессии','Дней до истечения входа.',() => promptSet('Сессия','Дней','security.sessionDays',{type:'number',min:1,max:60}));
  add('Безопасность','sec_email_domain','@','Домен почты','Ограничить регистрацию по домену.',() => promptSet('Домен','Домен или *','security.emailDomain'));

  /* ---------------- 78–89: ДАННЫЕ ---------------- */
  add('Данные','data_backup','⧉','Создать бэкап','Сохранить снимок сайта в браузере.',() => {
    const list = backups();
    list.unshift({ id:A.uid('bak'), ts:new Date().toISOString(), data:A.clone(A.state) });
    saveBackups(list); A.state.meta.lastBackup = new Date().toISOString(); A.state.stats.backups++;
    done('Резервная копия создана (' + list.length + ').');
  });
  add('Данные','data_restore','↺','Восстановить бэкап','Откатить сайт к последней копии.',() => {
    const list = backups(); if (!list.length) { UI.toast('Резервных копий нет.'); return; }
    UI.prompt('Восстановление',[{ key:'id', label:'Копия', type:'select', options:list.map(b => [b.id, new Date(b.ts).toLocaleString('ru-RU')]) }], v => UI.confirm('Восстановление', 'Текущие данные будут заменены выбранной копией.', () => {
      const b = list.find(x => x.id === v.id); A.state = A.merge(A.clone(A.defaults), b.data); A.state.stats.restores++; A.save(); done('Данные восстановлены.');
    }, true));
  });
  add('Данные','data_export','⇩','Экспорт всех данных','Скачать полный JSON сайта.',() => { download('notesteam-full-backup.json', JSON.stringify(A.state, null, 2)); done('Экспорт выполнен.'); });
  add('Данные','data_import','⇧','Импорт всех данных','Заменить данные на загруженные.',() => UI.prompt('Импорт JSON',[{ key:'json', label:'JSON state', type:'textarea' }], v => UI.confirm('Импорт', 'Текущие данные будут заменены.', () => {
    const obj = JSON.parse(v.json); A.state = A.merge(A.clone(A.defaults), obj); A.save(); done('Импорт выполнен.');
  }, true)));
  add('Данные','data_backups_list','☰','Список бэкапов','Показать сохранённые копии.',() => {
    const list = backups();
    UI.alert('Резервные копии', list.length ? list.map(b => esc(new Date(b.ts).toLocaleString('ru-RU')) + ' — ' + esc(b.id)).join('<br>') : 'Копий пока нет.'); done('Список открыт.');
  });
  add('Данные','data_backups_delete','×','Удалить бэкап','Удалить выбранную резервную копию.',() => {
    const list = backups(); if (!list.length) { UI.toast('Копий нет.'); return; }
    UI.prompt('Удаление копии',[{ key:'id', label:'Копия', type:'select', options:list.map(b => [b.id, new Date(b.ts).toLocaleString('ru-RU')]) }], v => { saveBackups(list.filter(b => b.id !== v.id)); done('Копия удалена.'); });
  });
  add('Данные','data_clear_logs','⌫','Очистить журнал','Удалить все записи лога.',() => UI.confirm('Журнал', 'Очистить журнал событий?', () => { A.state.logs = []; done('Журнал очищен.'); }, true));
  add('Данные','data_logs_view','≡','Просмотр лога','Показать последние 30 событий.',() => {
    UI.alert('Журнал событий', A.state.logs.slice(0,30).map(l => esc(new Date(l.ts).toLocaleTimeString('ru-RU')) + ' <b>' + esc(l.action) + '</b> ' + esc(l.detail)).join('<br>') || 'Журнал пуст.'); done('Лог открыт.');
  });
  add('Данные','data_stats_view','Σ','Статистика','Показать счётчики сайта.',() => {
    UI.alert('Статистика', Object.entries(A.state.stats).map(([k,v]) => esc(k) + ': <b>' + esc(v) + '</b>').join('<br>')); done('Статистика открыта.');
  });
  add('Данные','data_stats_reset','0','Сбросить статистику','Обнулить все счётчики.',() => UI.confirm('Статистика', 'Обнулить счётчики?', () => { Object.keys(A.state.stats).forEach(k => A.state.stats[k] = 0); done('Статистика обнулена.'); }, true));
  add('Данные','data_storage_view','▤','Занятое место','Показать размер данных в localStorage.',() => {
    let total = 0; for (const k in localStorage) if (localStorage.hasOwnProperty(k)) total += (localStorage[k].length + k.length) * 2;
    UI.alert('Хранилище', 'STATE: ' + A.bytes(JSON.stringify(A.state).length) + '<br>ALL localStorage: ' + A.bytes(total) + '<br>Backups: ' + backups().length); done('Данные о хранилище открыты.');
  });
  add('Данные','data_save_now','✓','Сохранить сейчас','Принудительно записать состояние.',() => { done(A.save() ? 'Сохранено.' : 'Ошибка сохранения.'); });
  add('Данные','data_reset_settings','↺','Сброс настроек','Вернуть настройки к умолчанию.',() => UI.confirm('Настройки', 'Сбросить все настройки?', () => { A.state.settings = A.clone(A.defaults.settings); done('Настройки сброшены.'); }, true));

  /* ---------------- 90–100: ДИАГНОСТИКА ---------------- */
  add('Диагностика','diag_selftest','✓','Самопроверка','Проверить ключевые подсистемы.',() => {
    const checks = [
      ['SHA-256', A.sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
      ['localStorage', (() => { try { localStorage.setItem('nt_test','1'); localStorage.removeItem('nt_test'); return true; } catch(e) { return false; } })()],
      ['Админ-аккаунт', A.state.users.some(u => u.email === A.ADMIN_EMAIL && u.role === 'admin')],
      ['Админ-хэш', !!A.state.site.adminHash],
      ['Настройки', !!A.state.settings && !!A.state.settings.animations],
      ['DOM', !!document.getElementById('appShell')],
      ['Анимации', !!A.setting('animations.master')],
      ['Состояние', !!A.state.version]
    ];
    UI.alert('Самопроверка', checks.map(([name, ok]) => esc(name) + ': <b>' + (ok ? 'OK' : 'FAIL') + '</b>').join('<br>'));
    if (checks.some(c => !c[1])) A.state.stats.errors++;
    done('Самопроверка выполнена.');
  });
  add('Диагностика','diag_check_anim','✦','Проверка анимаций','Показать состояние эффектов.',() => {
    const s = A.state.settings.animations;
    UI.alert('Анимации', Object.entries(s).map(([k,v]) => esc(k) + ': <b>' + esc(v) + '</b>').join('<br>')); done('Отчёт по анимациям готов.');
  });
  add('Диагностика','diag_check_contrast','◑','Контраст','Проверить контраст фона и текста.',() => {
    const lum = h => { h = h.replace('#',''); return (0.299*parseInt(h.slice(0,2),16) + 0.587*parseInt(h.slice(2,4),16) + 0.114*parseInt(h.slice(4,6),16))/255; };
    const a = lum(A.setting('appearance.bg')), b = lum(A.setting('appearance.fg'));
    const ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    UI.alert('Контраст', 'Соотношение: <b>' + ratio.toFixed(2) + ':1</b><br>' + (ratio >= 4.5 ? 'Соответствует WCAG AA.' : 'Ниже рекомендуемого минимума 4.5:1.')); done('Контраст проверен.');
  });
  add('Диагностика','diag_check_password','⚿','Тест пароля','Проверить пароль по правилам сайта.',() => UI.prompt('Проверка пароля',[{ key:'p', label:'Пароль', type:'password' }], v => {
    const r = Auth.checkPassword(v.p);
    UI.alert('Надёжность', 'Оценка: <b>' + r.score + '/5</b><br>Правил пройдено: ' + r.passed + ' из ' + r.total); done('Пароль проверен.');
  }));
  add('Диагностика','diag_hash','#','Хэш админа','Показать хэш пароля администратора.',() => {
    const u = A.state.users.find(x => x.email === A.ADMIN_EMAIL);
    UI.alert('Хэш администратора', '<code style="word-break:break-all">' + esc((u.hash || '').slice(0, 24)) + '…</code><br><small>Открытый пароль в коде не хранится.</small>'); done('Хэш показан.');
  });
  add('Диагностика','diag_uptime','◷','Время сессии','Показать длительность текущей сессии.',() => {
    const ms = A.session ? Date.now() - A.session.startedAt : 0;
    UI.alert('Сессия', 'Длительность: <b>' + Math.floor(ms/60000) + ' мин ' + Math.floor(ms/1000)%60 + ' сек</b><br>Истекает: ' + esc(new Date(A.session.expiresAt).toLocaleString('ru-RU'))); done('Данные сессии получены.');
  });
  add('Диагностика','diag_css_vars','{ }','CSS-переменные','Показать текущие переменные темы.',() => {
    const cs = getComputedStyle(document.documentElement);
    UI.alert('Переменные', ['--bg','--fg','--radius','--font','--fs','--anim-speed','--card-shadow'].map(v => v + ': <b>' + esc(cs.getPropertyValue(v).trim()) + '</b>').join('<br>')); done('Переменные получены.');
  });
  add('Диагностика','diag_benchmark','»','Бенчмарк','Измерить скорость хэширования.',() => {
    const t = performance.now(); A.hashPassword('benchmark', 'nt', 3000); const ms = performance.now() - t;
    UI.alert('Бенчмарк', '3000 итераций SHA-256: <b>' + ms.toFixed(0) + ' мс</b>'); done('Бенчмарк выполнен.');
  });
  add('Диагностика','diag_console','⌨','Данные в консоль','Вывести диагностику в консоль браузера.',() => {
    console.group('NotesTeam diagnostics'); console.log('state', A.state); console.log('session', A.session); console.log('settings', A.state.settings); console.groupEnd(); done('Данные выведены в консоль.');
  });
  add('Диагностика','diag_reload','↻','Перезагрузка','Перезапустить интерфейс сайта.',() => { A.save(); done('Перезагрузка…'); setTimeout(() => location.reload(), 400); });

  /* ---------------- 101+: КОМАНДА / САЙТ / ВКЛАДКИ ---------------- */
  function teamPicker(cb, filter) {
    const list = (A.state.team || []).filter(filter || (() => true));
    if (!list.length) { UI.toast('В команде пока нет участников.'); return; }
    UI.prompt('Выберите участника', [{ key:'id', label:'Участник', type:'select', options:list.map(m => [m.id, (m.name || '?') + ' · ' + (m.role || '')]) }], v => cb(list.find(m => m.id === v.id)));
  }
  function teamFields(m) {
    return [
      { key:'name', label:'Имя', value:m.name || '' },
      { key:'role', label:'Роль', value:m.role || '' },
      { key:'title', label:'Заголовок', value:m.title || '' },
      { key:'bio', label:'О себе', value:m.bio || '', type:'textarea' },
      { key:'avatar', label:'Ссылка на аватарку', value:m.avatar || '' },
      { key:'order', label:'Порядок', type:'number', value:String(m.order || 1) }
    ];
  }
  function applyTeamFields(m, v) {
    m.name = v.name.trim() || m.name; m.role = v.role.trim(); m.title = v.title.trim();
    m.bio = v.bio.trim(); m.avatar = v.avatar.trim(); m.order = Number(v.order) || 1;
    done('Участник обновлён.');
  }
  function pages() {
    A.state.site.pages = A.state.site.pages || {};
    return A.state.site.pages;
  }
  function projectPicker(cb) {
    const items = (pages().projects || {}).items || [];
    if (!items.length) { UI.toast('Список проектов пуст.'); return; }
    UI.prompt('Выберите проект', [{ key:'i', label:'Проект', type:'select', options:items.map((it, i) => [String(i), it.name]) }], v => cb(items[Number(v.i)], Number(v.i)));
  }
  function faqPicker(cb) {
    const items = (pages().support || {}).faq || [];
    if (!items.length) { UI.toast('Вопросов пока нет.'); return; }
    UI.prompt('Выберите вопрос', [{ key:'i', label:'Вопрос', type:'select', options:items.map((it, i) => [String(i), it.q]) }], v => cb(items[Number(v.i)], Number(v.i)));
  }

  add('Команда','team_add','✚','Добавить участника','Создать карточку в разделе «Команда».',() => UI.prompt('Новый участник',[
    { key:'name', label:'Имя' },{ key:'role', label:'Роль' },{ key:'title', label:'Заголовок' },
    { key:'bio', label:'О себе', type:'textarea' },{ key:'avatar', label:'Ссылка на аватарку' },{ key:'order', label:'Порядок', type:'number', value:'1' }
  ], v => {
    if (!v.name.trim()) { UI.toast('Укажите имя.'); return false; }
    A.state.team = A.state.team || [];
    A.state.team.push({ id:A.uid('team'), name:v.name.trim().slice(0,40), role:v.role.trim().slice(0,60),
      title:v.title.trim().slice(0,80), bio:v.bio.trim().slice(0,500), avatar:v.avatar.trim(),
      socials:{ telegram:'', github:'', email:'', website:'' }, order:Number(v.order) || 1,
      visible:true, createdAt:new Date().toISOString() });
    done('Участник добавлен.');
  }));
  add('Команда','team_edit','✎','Редактировать участника','Изменить имя, роль и описание.',() => teamPicker(m => UI.prompt('Редактирование', teamFields(m), v => applyTeamFields(m, v))));
  add('Команда','team_delete','✕','Удалить участника','Убрать карточку из команды.',() => teamPicker(m => UI.confirm('Удаление', 'Удалить ' + m.name + ' из команды?', () => {
    A.state.team = A.state.team.filter(x => x.id !== m.id); done('Участник удалён.');
  }, true)));
  add('Команда','team_hide','◌','Скрыть участника','Карточка останется, но не будет видна посетителям.',() => teamPicker(m => { m.visible = false; done(m.name + ' скрыт.'); }, m => m.visible !== false));
  add('Команда','team_show','◉','Показать участника','Вернуть карточку на сайт.',() => teamPicker(m => { m.visible = true; done(m.name + ' показан.'); }, m => m.visible === false));
  add('Команда','team_avatar','▣','Аватарка участника','Задать URL изображения для карточки.',() => teamPicker(m => UI.prompt('Аватарка ' + m.name, [{ key:'url', label:'Ссылка на изображение', value:m.avatar || '' }], v => { m.avatar = v.url.trim(); done('Аватарка обновлена.'); })));
  add('Команда','team_role','◎','Роль участника','Изменить роль в карточке.',() => teamPicker(m => UI.prompt('Роль', [{ key:'role', label:'Роль', value:m.role || '' }], v => { m.role = v.role.trim(); done('Роль обновлена.'); })));
  add('Команда','team_bio','¶','Описание участника','Изменить текст о человеке.',() => teamPicker(m => UI.prompt('О себе', [{ key:'bio', label:'Текст', type:'textarea', value:m.bio || '' }], v => { m.bio = v.bio.trim(); done('Описание обновлено.'); })));
  add('Команда','team_socials','↗','Ссылки участника','Telegram, GitHub, почта и сайт.',() => teamPicker(m => {
    const s = m.socials || {};
    UI.prompt('Ссылки ' + m.name, [
      { key:'telegram', label:'Telegram', value:s.telegram || '' }, { key:'github', label:'GitHub', value:s.github || '' },
      { key:'email', label:'Почта', value:s.email || '' }, { key:'website', label:'Сайт', value:s.website || '' }
    ], v => { m.socials = v; done('Ссылки обновлены.'); });
  }));
  add('Команда','team_order','№','Порядок карточки','Переместить участника в списке.',() => teamPicker(m => UI.prompt('Порядок', [{ key:'order', label:'Число', type:'number', value:String(m.order || 1) }], v => { m.order = Number(v.order) || 1; done('Порядок обновлён.'); })));
  add('Команда','team_sort','↓','Сортировать команду','Упорядочить карточки по номеру.',() => { A.state.team.sort((a,b) => (a.order || 0) - (b.order || 0)); done('Команда отсортирована.'); });
  add('Команда','team_view','☰','Просмотр команды','Показать список участников.',() => UI.alert('Команда', '<ol>' + (A.state.team || []).map(m => '<li><b>' + esc(m.name) + '</b> — ' + esc(m.role || '') + (m.visible === false ? ' [скрыт]' : '') + '</li>').join('') + '</ol>'));
  add('Команда','team_export','⇩','Экспорт команды','Скачать участников в JSON.',() => { download('notesteam-team.json', JSON.stringify(A.state.team || [], null, 2)); done('Команда экспортирована.'); });
  add('Команда','team_import','⇧','Импорт команды','Добавить участников из JSON.',() => UI.prompt('Импорт команды', [{ key:'json', label:'JSON массив', type:'textarea' }], v => {
    try { const list = JSON.parse(v.json); if (!Array.isArray(list)) throw new Error('Нужен массив');
      A.state.team = (A.state.team || []).concat(list.map(m => Object.assign({ id:A.uid('team'), visible:true, socials:{} }, m)));
      done('Добавлено участников: ' + list.length);
    } catch (e) { UI.toast('Ошибка JSON: ' + e.message); return false; }
  }));

  add('Сайт','page_projects_main','▤','Вкладка «Проекты»','Заголовок, лид и описание раздела.',() => {
    const p = pages().projects = pages().projects || {};
    UI.prompt('Раздел проектов', [{ key:'title', label:'Заголовок', value:p.title || '' }, { key:'lead', label:'Лид', value:p.lead || '' }, { key:'text', label:'Описание', type:'textarea', value:p.text || '' }], v => {
      Object.assign(p, v); done('Раздел «Проекты» обновлён.');
    });
  });
  add('Сайт','page_project_add','✚','Добавить проект','Новая карточка в разделе проектов.',() => UI.prompt('Новый проект', [
    { key:'name', label:'Название' }, { key:'kind', label:'Тип (PC / ANDROID / WEB)' },
    { key:'text', label:'Описание', type:'textarea' }, { key:'status', label:'Статус' }, { key:'link', label:'Ссылка' }
  ], v => {
    if (!v.name.trim()) { UI.toast('Укажите название.'); return false; }
    const p = pages().projects = pages().projects || {};
    p.items = p.items || []; p.items.push(v);
    done('Проект добавлен.');
  }));
  add('Сайт','page_project_edit','✎','Редактировать проект','Изменить карточку проекта.',() => projectPicker((item) => UI.prompt('Проект', [
    { key:'name', label:'Название', value:item.name || '' }, { key:'kind', label:'Тип', value:item.kind || '' },
    { key:'text', label:'Описание', type:'textarea', value:item.text || '' }, { key:'status', label:'Статус', value:item.status || '' },
    { key:'link', label:'Ссылка', value:item.link || '' }
  ], v => { Object.assign(item, v); done('Проект обновлён.'); })));
  add('Сайт','page_project_delete','✕','Удалить проект','Убрать карточку проекта.',() => projectPicker((item, i) => UI.confirm('Удаление', 'Удалить проект «' + item.name + '»?', () => {
    pages().projects.items.splice(i, 1); done('Проект удалён.');
  }, true)));
  add('Сайт','page_contacts','✉','Вкладка «Контакты»','Все поля контактов и ответа.',() => {
    const c = pages().contacts = pages().contacts || {};
    UI.prompt('Контакты', [
      { key:'title', label:'Заголовок', value:c.title || '' }, { key:'lead', label:'Лид', value:c.lead || '' },
      { key:'text', label:'Описание', type:'textarea', value:c.text || '' }, { key:'email', label:'Почта', value:c.email || '' },
      { key:'telegram', label:'Telegram', value:c.telegram || '' }, { key:'github', label:'GitHub', value:c.github || '' },
      { key:'website', label:'Сайт', value:c.website || '' }, { key:'response', label:'Время ответа', value:c.response || '' }
    ], v => { Object.assign(c, v); done('Контакты обновлены.'); });
  });
  add('Сайт','page_support','⚑','Вкладка «Поддержка»','Заголовок и описание поддержки.',() => {
    const s = pages().support = pages().support || {};
    UI.prompt('Поддержка', [{ key:'title', label:'Заголовок', value:s.title || '' }, { key:'lead', label:'Лид', value:s.lead || '' }, { key:'text', label:'Описание', type:'textarea', value:s.text || '' }], v => {
      Object.assign(s, v); done('Поддержка обновлена.');
    });
  });
  add('Сайт','page_faq_add','＋','Добавить вопрос','Новый пункт в разделе поддержки.',() => UI.prompt('Новый вопрос', [
    { key:'q', label:'Вопрос' }, { key:'a', label:'Ответ', type:'textarea' }
  ], v => {
    const s = pages().support = pages().support || {}; s.faq = s.faq || []; s.faq.push(v);
    done('Вопрос добавлен.');
  }));
  add('Сайт','page_faq_edit','✎','Редактировать вопрос','Изменить вопрос и ответ.',() => faqPicker(item => UI.prompt('Вопрос', [
    { key:'q', label:'Вопрос', value:item.q || '' }, { key:'a', label:'Ответ', type:'textarea', value:item.a || '' }
  ], v => { Object.assign(item, v); done('Вопрос обновлён.'); })));
  add('Сайт','page_faq_delete','－','Удалить вопрос','Убрать вопрос из поддержки.',() => faqPicker((item, i) => UI.confirm('Удаление', 'Удалить вопрос?', () => {
    pages().support.faq.splice(i, 1); done('Вопрос удалён.');
  }, true)));
  add('Сайт','page_logo','◈','Логотип сайта','URL изображения рядом с названием.',() => UI.prompt('Логотип', [
    { key:'logo', label:'Путь или ссылка', value:A.state.site.logo || '' }
  ], v => { A.state.site.logo = v.logo.trim() || 'assets/img/logo.jpg'; done('Логотип обновлён.'); }));
  add('Сайт','page_logo_default','↺','Логотип по умолчанию','Вернуть логотип из assets/img/logo.jpg.',() => { A.state.site.logo = 'assets/img/logo.jpg'; done('Логотип сброшен.'); });
  add('Сайт','page_about','A','Текст «О нас»','Заголовок и описание команды.',() => UI.prompt('О нас', [
    { key:'aboutHeadline', label:'Заголовок', value:A.state.site.aboutHeadline || '' },
    { key:'aboutText', label:'Описание', type:'textarea', value:A.state.site.aboutText || '' }
  ], v => { Object.assign(A.state.site, v); done('Раздел «О нас» обновлён.'); }));

  add('Вкладки','tab_add','✚','Добавить вкладку','Создать новую вкладку с текстом.',() => UI.prompt('Новая вкладка', [
    { key:'label', label:'Название в меню' }, { key:'title', label:'Заголовок страницы' }, { key:'text', label:'Текст', type:'textarea' }
  ], v => {
    if (!v.label.trim()) { UI.toast('Укажите название.'); return false; }
    A.state.site.customTabs = A.state.site.customTabs || [];
    A.state.site.customTabs.push({ id:A.uid('custom'), label:v.label.trim().slice(0,24), title:(v.title || v.label).trim().slice(0,60), text:(v.text || '').trim() });
    done('Вкладка добавлена.');
  }));
  add('Вкладки','tab_edit','✎','Редактировать вкладку','Изменить название и текст вкладки.',() => tabPicker(t => UI.prompt('Вкладка', [
    { key:'label', label:'Название', value:t.label }, { key:'title', label:'Заголовок', value:t.title }, { key:'text', label:'Текст', type:'textarea', value:t.text || '' }
  ], v => { t.label = v.label.trim() || t.label; t.title = v.title.trim() || t.title; t.text = v.text.trim(); done('Вкладка обновлена.'); })));
  add('Вкладки','tab_delete','✕','Удалить вкладку','Убрать созданную вкладку.',() => tabPicker(t => UI.confirm('Удаление', 'Удалить вкладку «' + t.label + '»?', () => {
    A.state.site.customTabs = A.state.site.customTabs.filter(x => x.id !== t.id);
    done('Вкладка удалена.');
  }, true)));
  add('Вкладки','tab_list','☰','Список вкладок','Показать все вкладки сайта.',() => UI.alert('Вкладки', '<p>Основные: главная, новости, проекты, команда, о нас, контакты, поддержка, настройки, вход.</p><p>Дополнительные: ' + ((A.state.site.customTabs || []).map(t => esc(t.label)).join(', ') || 'нет') + '</p>'));
  add('Вкладки','tab_clear','⌫','Удалить все доп. вкладки','Очистить пользовательские вкладки.',() => UI.confirm('Вкладки', 'Удалить все дополнительные вкладки?', () => {
    A.state.site.customTabs = []; done('Дополнительные вкладки удалены.');
  }, true));
  function tabPicker(cb) {
    const list = A.state.site.customTabs || [];
    if (!list.length) { UI.toast('Дополнительных вкладок нет.'); return; }
    UI.prompt('Выберите вкладку', [{ key:'id', label:'Вкладка', type:'select', options:list.map(t => [t.id, t.label]) }], v => cb(list.find(t => t.id === v.id)));
  }

  /* ---------------- panel ---------------- */
  const Admin = {
    functions: F, openCount: 0, category: 'Все', query: '',

    init() {
      $('adminShortcut').addEventListener('click', () => this.open());
      $('adminClose').addEventListener('click', () => this.close());
      $('adminOverlay').addEventListener('click', e => { if (e.target.id === 'adminOverlay' && A.setting('modals.backdropClose')) this.close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('adminOverlay').classList.contains('is-open')) this.close(); else UI.closeModal(); } });
      $('adminSearch').addEventListener('input', e => { this.query = e.target.value.toLowerCase(); this.renderList(); });
      this.renderCats();
      this.renderList();
    },

    applySettings() { $('adminOverlay').style.setProperty('--overlay-blur', A.setting('modals.blur') + 'px'); },

    open() {
      if (!A.isAdmin()) { UI.toast('Доступ только для администратора.'); UI.switchTab('auth'); Auth.show('login'); return; }
      $('adminOverlay').classList.add('is-open');
      $('adminOverlay').setAttribute('aria-hidden','false');
      this.openCount++;
      setTimeout(() => $('adminSearch').focus(), 250);
      A.log('ADMIN_OPEN', 'panel');
      UI.toast('Админ-панель открыта. Функций: ' + F.length);
    },
    close() {
      $('adminOverlay').classList.remove('is-open');
      $('adminOverlay').setAttribute('aria-hidden','true');
    },

    renderCats() {
      const cats = ['Все'].concat(Array.from(new Set(F.map(f => f.cat))));
      $('adminCats').innerHTML = cats.map(cat => `<button class="admin-cat${cat === this.category ? ' is-active' : ''}" data-cat="${cat}">${cat.toUpperCase()} · ${cat === 'Все' ? F.length : F.filter(f => f.cat === cat).length}</button>`).join('');
      $('adminCats').querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
        this.category = btn.dataset.cat; this.renderCats(); this.renderList();
      }));
      $('adminCount').textContent = F.length;
    },

    renderList() {
      const list = F.map((f, i) => Object.assign({}, f, { num:i + 1 })).filter(f =>
        (this.category === 'Все' || f.cat === this.category) &&
        (!this.query || (f.name + ' ' + f.desc + ' ' + f.id).toLowerCase().includes(this.query))
      );
      $('adminList').innerHTML = list.length ? list.map((f, i) => `
        <button class="admin-item" data-fn="${f.id}" style="animation-delay:${Math.min(i * 25, 500)}ms">
          <span class="admin-item__top"><span class="admin-item__id">FN ${String(f.num).padStart(3,'0')}</span><span class="admin-item__icon">${f.icon}</span></span>
          <b>${esc(f.name)}</b><small>${esc(f.desc)}</small><span class="admin-item__run">ВЫПОЛНИТЬ →</span>
        </button>`).join('') : '<div class="admin-empty">Ничего не найдено.</div>';
      $('adminList').querySelectorAll('[data-fn]').forEach(btn => btn.addEventListener('click', () => this.run(btn.dataset.fn)));
      this.updateFoot();
    },

    updateFoot() { $('adminFootStat').textContent = A.state.stats.adminActions + ' выполнено'; },

    run(id) {
      const fn = F.find(f => f.id === id);
      if (!fn) return;
      if (!A.isAdmin()) { UI.toast('Недостаточно прав.'); return; }
      UI.closeModal();
      const marker = 'currentAdminFn';
      window[marker] = id;
      // done() reads id from the marker so all helpers report correctly
      fn.run();
    }
  };

  window.Admin = Admin;
})();
