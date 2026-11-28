/* =========================================================
   settings.js — 25 side tabs, live theme & behaviour controls
   ========================================================= */
(function () {
  'use strict';
  const A = window.App;
  const $ = id => document.getElementById(id);
  const c = (label, path, type, opts) => Object.assign({ label, path, type }, opts || {});
  const sep = (label) => ({ type:'separator', label });

  const tabs = [
    { id:'appearance', icon:'01', title:'Внешний вид', desc:'Параметры интерфейса и общие размеры.', controls:[
      c('Фон страницы','appearance.bg','color'), c('Основной текст','appearance.fg','color'), c('Дополнительный текст','appearance.muted','color'),
      c('Линии','appearance.line','color'), c('Панели','appearance.panel','color'), c('Акцент','appearance.accent','color'),
      c('Шрифт','appearance.font','select',{options:[['sans','Санс-сериф'],['mono','Моноширинный'],['serif','СерИФ']]}),
      c('Размер шрифта','appearance.fontSize','range',{min:12,max:22,step:1,unit:'px'}),
      c('Межстрочный интервал','appearance.lineHeight','range',{min:1.2,max:2,step:.05}),
      c('Межбуквенный интервал','appearance.letterSpacing','range',{min:-1,max:3,step:.1,unit:'px'}),
      c('Радиус блоков','appearance.radius','range',{min:0,max:28,step:1,unit:'px'}),
      c('Плотность интерфейса','appearance.density','select',{options:[['1','Обычная'],['0.88','Компактная'],['1.14','Просторная']]}),
      c('Высота шапки','appearance.headerH','range',{min:56,max:110,step:2,unit:'px'}),
      c('Зазор навигации','appearance.navGap','range',{min:0,max:24,step:2,unit:'px'})
    ]},
    { id:'colors', icon:'02', title:'Цвета', desc:'Монохромная палитра: только оттенки серого.', controls:[
      c('Фон','appearance.bg','color'), c('Текст','appearance.fg','color'), c('Акцент','appearance.accent','color'),
      c('Линии','appearance.line','color'), c('Мutto','appearance.muted','color'), c('Панели','appearance.panel','color'),
      c('Инверсия эффектов','background.invertFx','toggle',{desc:'Инвертирует шум и сканлайны'}),
      { type:'action', label:'Сбросить палитру', desc:'Вернуть чёрно-белую палитру по умолчанию.', action:'resetPalette' }
    ]},
    { id:'typography', icon:'03', title:'Типографика', desc:'Шрифты, кегль и оформление заголовков.', controls:[
      c('Шрифт','appearance.font','select',{options:[['sans','Санс-сериф'],['mono','Моноширинный'],['serif','СерИФ']]}),
      c('Размер шрифта','appearance.fontSize','range',{min:12,max:22,step:1,unit:'px'}),
      c('Высота строки','appearance.lineHeight','range',{min:1.2,max:2,step:.05}),
      c('Трекинг','appearance.letterSpacing','range',{min:-1,max:3,step:.1,unit:'px'}),
      c('Вес заголовков','appearance.headingWeight','range',{min:400,max:800,step:50}),
      c('Заглавные заголовки','appearance.upperHeadings','toggle')
    ]},
    { id:'background', icon:'04', title:'Фон', desc:'Сетка, шум, сканлайны и виньетка.', controls:[
      c('Градиент фона','background.gradient','range',{min:0,max:100,step:5,unit:'%'}),
      c('Зерно / шум','background.noise','range',{min:0,max:10,step:.5,unit:'%'}),
      c('Сканлайны','background.scan','range',{min:0,max:10,step:.5,unit:'%'}),
      c('Сетка','background.grid','range',{min:0,max:10,step:.5,unit:'%'}),
      c('Виньетка','background.vignette','range',{min:0,max:100,step:5,unit:'%'}),
      c('Инверсия эффектов','background.invertFx','toggle')
    ]},
    { id:'animations', icon:'05', title:'Анимации', desc:'Главный переключатель и отдельные эффекты.', controls:[
      c('Анимации включены','animations.master','toggle',{desc:'Полностью отключает движение на сайте'}),
      c('Скорость','animations.speed','range',{min:.25,max:3,step:.25,unit:'x'}),
      c('Вступительная заставка','animations.intro','toggle'),
      c('Появление при прокрутке','animations.reveal','toggle'),
      c('Hover-эффекты','animations.hover','toggle'),
      c('След курсора','animations.cursor','toggle'),
      c('Частицы на фоне','animations.particles','toggle'),
      c('Печатающий текст','animations.typing','toggle'),
      c('Бегущая строка','animations.marquee','toggle'),
      c('Глитч','animations.glitch','toggle'),
      c('Сканлайны','animations.scanlines','toggle'),
      c('Задержка между элементами','animations.stagger','range',{min:0,max:200,step:10,unit:'мс'}),
      c('Кривая плавности','animations.easing','select',{options:[['smooth','Плавная'],['snap','Резкая'],['linear','Линейная']]})
    ]},
    { id:'cursor', icon:'06', title:'Курсор', desc:'Настройка следа и интерактивных эффектов.', controls:[
      c('Режим','cursor.style','select',{options:[['dot','Точка'],['ring','Кольцо'],['cross','Перекрестие']]}),
      c('Размер точки','cursor.size','range',{min:3,max:18,step:1,unit:'px'}),
      c('Длина следа','cursor.trail','range',{min:0,max:40,step:2}),
      c('Магнитные кнопки','cursor.magnetic','toggle')
    ]},
    { id:'effects', icon:'07', title:'Эффекты', desc:'Глитч, зерно и атмосферные слои.', controls:[
      c('Интенсивность глитча','effects.glitch','range',{min:0,max:3,step:.25,unit:'x'}),
      c('Зерно','effects.noise','range',{min:0,max:10,step:.5,unit:'%'}),
      c('Скорость сканлайнов','effects.scanSpeed','range',{min:4,max:30,step:2,unit:'с'}),
      c('Виньетка','effects.vignette','range',{min:0,max:100,step:5,unit:'%'}),
      c('Зернистость','effects.grain','toggle'),
      c('Инверсия','effects.invert','toggle')
    ]},
    { id:'header', icon:'08', title:'Шапка', desc:'Закрепление, прозрачность и логотип.', controls:[
      c('Закреплённая шапка','header.sticky','toggle'),
      c('Прозрачная шапка','header.transparent','toggle'),
      c('Показывать версию','header.badge','toggle'),
      c('Размер логотипа','header.logoSize','range',{min:24,max:56,step:2,unit:'px'}),
      c('Высота','appearance.headerH','range',{min:56,max:110,step:2,unit:'px'})
    ]},
    { id:'nav', icon:'09', title:'Навигация', desc:'Стиль вкладок и индикатора.', controls:[
      c('Стиль','nav.style','select',{options:[['solid','Заливка'],['underline','Подчёркивание'],['outline','Контур'],['minimal','Минимал']]}),
      c('Анимированный индикатор','nav.indicator','toggle'),
      c('Номера вкладок','nav.numbers','toggle'),
      c('Иконки вкладок','nav.icons','toggle'),
      c('ЗАГЛАВНЫЕ','nav.uppercase','toggle')
    ]},
    { id:'home', icon:'10', title:'Главная', desc:'Контент первого экрана.', controls:[
      c('Надзаголовок','heroEyebrow','text',{scope:'site'}),
      c('Заголовок строка 1','heroTitle','text',{scope:'site'}),
      c('Заголовок строка 2','heroTitleTwo','text',{scope:'site'}),
      c('Описание','heroText','textarea',{scope:'site'}),
      c('Статистика','home.showStats','toggle'),
      c('Подсказка прокрутки','home.showScroll','toggle'),
      c('Орбита-right','home.showRing','toggle'),
      c('Бегущая строка','home.showMarquee','toggle')
    ]},
    { id:'news', icon:'11', title:'Новости', desc:'Отображение ленты (записи добавляет админ).', controls:[
      c('Заголовок раздела','newsTitle','text',{scope:'site'}),
      c('Колонок в ряд','news.perRow','range',{min:1,max:4,step:1}),
      c('Показывать даты','news.showDates','toggle'),
      c('Показывать категории','news.showCategories','toggle'),
      c('Текст пустой ленты','news.emptyText','textarea'),
      c('Записей на странице','news.pageSize','range',{min:2,max:24,step:2}),
      c('Сортировка','news.sort','select',{options:[['newest','Сначала новые'],['oldest','Сначала старые'],['title','По названию']]})
    ]},
    { id:'about', icon:'12', title:'О нас', desc:'Информация о команде.', controls:[
      c('Заголовок','aboutHeadline','text',{scope:'site'}),
      c('Текст','aboutText','textarea',{scope:'site'}),
      c('Раскладка','about.layout','select',{options:[['grid','Две колонки'],['stack','Одна колонка']]}),
      c('Теги','about.showTags','toggle'),
      c('Факты','about.showFacts','toggle')
    ]},
    { id:'profile', icon:'13', title:'Профиль', desc:'Аватар и карточка пользователя.', controls:[
      c('Форма аватара','profile.avatarStyle','select',{options:[['square','Квадрат'],['circle','Круг'],['diamond','Скошенный']]}),
      c('Размер аватара','profile.avatarSize','range',{min:56,max:130,step:2,unit:'px'}),
      c('Статистика','profile.showStats','toggle'),
      c('Кольцо аватара','profile.ring','toggle'),
      c('Скрывать почту','privacy.hideEmail','toggle')
    ]},
    { id:'auth', icon:'14', title:'Вход', desc:'Формы входа и регистрации.', controls:[
      c('Индикатор пароля','auth.showStrength','toggle'),
      c('Запомнить меня по умолчанию','auth.rememberDefault','toggle'),
      c('Кнопка показа пароля','auth.showEye','toggle'),
      c('3D-наклон карточки','auth.tilt','toggle')
    ]},
    { id:'notifications', icon:'15', title:'Уведомления', desc:'Всплывающие сообщения системы.', controls:[
      c('Позиция','notifications.position','select',{options:[['bottom-right','Справа внизу'],['bottom-left','Слева внизу'],['top-right','Справа сверху'],['top-left','Слева сверху']]}),
      c('Время показа','notifications.duration','range',{min:1000,max:8000,step:500,unit:'мс'}),
      c('Анимация','notifications.animation','select',{options:[['slide','Сдвиг'],['fade','Проявление'],['scale','Масштаб']]}),
      c('Максимум','notifications.max','range',{min:1,max:10,step:1}),
      c('Звуковой импульс (визуальный)','notifications.sound','toggle')
    ]},
    { id:'buttons', icon:'16', title:'Кнопки', desc:'Форма и поведение кнопок.', controls:[
      c('Стиль','buttons.style','select',{options:[['solid','Заливка'],['outline','Контур'],['flat','Плоские']]}),
      c('Радиус','buttons.radius','range',{min:0,max:24,step:1,unit:'px'}),
      c('Hover','buttons.hover','select',{options:[['lift','Подъём'],['fill','Заливка'],['none','Выключен']]}),
      c('Тень','buttons.shadow','toggle'),
      c('ЗАГЛАВНЫЕ','buttons.uppercase','toggle'),
      c('Иконки стрелок','buttons.icons','toggle')
    ]},
    { id:'cards', icon:'17', title:'Карточки', desc:'Оформление карточек и блоков.', controls:[
      c('Толщина границы','cards.border','range',{min:0,max:3,step:1,unit:'px'}),
      c('Радиус','cards.radius','range',{min:0,max:28,step:1,unit:'px'}),
      c('Тень','cards.shadow','toggle'),
      c('Размытие фона','cards.blur','range',{min:0,max:20,step:2,unit:'px'}),
      c('Подъём при наведении','cards.hoverLift','toggle'),
      c('Угловой акцент','cards.corner','toggle')
    ]},
    { id:'modals', icon:'18', title:'Окна', desc:'Модальные окна и админ-панель.', controls:[
      c('Непрозрачность затемнения','modals.opacity','range',{min:40,max:100,step:2,unit:'%'}),
      c('Размытие фона','modals.blur','range',{min:0,max:24,step:2,unit:'px'}),
      c('Радиус окна','modals.radius','range',{min:0,max:32,step:2,unit:'px'}),
      c('Ширина окна','modals.width','range',{min:320,max:900,step:20,unit:'px'}),
      c('Закрытие по фону','modals.backdropClose','toggle'),
      c('Анимация','modals.animation','select',{options:[['scale','Масштаб'],['slide','Сдвиг'],['fade','Проявление']]})
    ]},
    { id:'motion', icon:'19', title:'Плавность', desc:'Скролл, кривые и появление блоков.', controls:[
      c('Прокрутка','motion.scroll','select',{options:[['smooth','Плавная'],['auto','Обычная']]}),
      c('Кривая','motion.easing','select',{options:[['smooth','Плавная'],['snap','Резкая'],['linear','Линейная']]}),
      c('Дистанция появления','motion.revealDistance','range',{min:0,max:80,step:4,unit:'px'}),
      c('Stagger','motion.stagger','range',{min:0,max:200,step:10,unit:'мс'}),
      c('Параллакс','motion.parallax','toggle')
    ]},
    { id:'mobile', icon:'20', title:'Мобильная версия', desc:'Переключение ПК / мобильного вида.', controls:[
      c('Режим отображения','mobile.force','select',{options:[['auto','Авто (по ширине)'],['desktop','ПК версия'],['mobile','Мобильная версия']]}),
      c('Нижняя навигация','mobile.bottomNav','toggle'),
      c('Свайпы вкладок','mobile.swipe','toggle'),
      c('Масштаб интерфейса','mobile.scale','range',{min:.75,max:1.25,step:.05,unit:'x'}),
      c('Точка переключения','mobile.breakpoint','range',{min:600,max:1400,step:20,unit:'px'})
    ]},
    { id:'security', icon:'21', title:'Безопасность', desc:'Правила «надёжного пароля» и вход.', controls:[
      c('Минимальная длина','security.minLength','range',{min:6,max:20,step:1}),
      c('Заглавные буквы','security.requireUpper','toggle'),
      c('Строчные буквы','security.requireLower','toggle'),
      c('Цифры','security.requireDigit','toggle'),
      c('Спецсимволы','security.requireSymbol','toggle'),
      c('Блокировать шаблоны','security.blockCommon','toggle'),
      c('Срок сессии','security.sessionDays','range',{min:1,max:60,step:1,unit:'дн.'}),
      c('Попыток входа','security.maxAttempts','range',{min:2,max:10,step:1}),
      c('Блокировка','security.lockMinutes','range',{min:1,max:60,step:1,unit:'мин.'}),
      c('Регистрация','security.registration','toggle'),
      c('Домен почты','security.emailDomain','text',{desc:'* — любой домен'})
    ]},
    { id:'privacy', icon:'22', title:'Приватность', desc:'Данные аккаунта и аналитика.', controls:[
      c('Запоминать сессию','privacy.remember','toggle'),
      c('Скрывать почту','privacy.hideEmail','toggle'),
      c('Анонимизировать почту','privacy.anonymize','toggle'),
      c('Скрывать статистику','privacy.hideStats','toggle'),
      c('Аналитика (выключена)','privacy.analytics','toggle',{desc:'Ничего не отправляется во внешние сервисы'}),
      { type:'action', label:'Выйти на всех устройствах', desc:'Удалить текущую сессию.', action:'logoutAll' }
    ]},
    { id:'language', icon:'23', title:'Язык', desc:'Язык интерфейса и формат дат.', controls:[
      c('Язык интерфейса','language.ui','select',{options:[['ru','Русский'],['en','English']]}),
      c('Формат даты','language.dateFormat','select',{options:[['ru','Русский'],['en','English']]})
    ]},
    { id:'data', icon:'24', title:'Данные', desc:'Резервные копии и сброс.', controls:[
      c('Автосохранение','data.autosave','toggle'),
      c('Напоминание о бэкапе','data.backupReminder','range',{min:1,max:90,step:1,unit:'дн.'}),
      c('Режим отладки','data.debug','toggle'),
      sep('Операции'),
      { type:'action', label:'Создать резервную копию', action:'backup' },
      { type:'action', label:'Восстановить из копии', action:'restore' },
      { type:'action', label:'Экспорт в JSON', action:'export' },
      { type:'action', label:'Импорт из JSON', action:'import' },
      { type:'action', label:'Сбросить настройки', action:'resetSettings', desc:'Контент и аккаунты останутся.' },
      { type:'action', label:'Полный сброс сайта', action:'resetAll', desc:'Удаляет все данные, включая аккаунты.' }
    ]},
    { id:'system', icon:'25', title:'Система', desc:'Версия, статус и диагностика.', controls:[
      c('Версия','system.version','text'),
      c('Сборка','system.build','text'),
      c('Режим обслуживания','system.maintenance','toggle'),
      c('Уведомление на сайте','notice','textarea',{scope:'site'}),
      sep('Диагностика'),
      { type:'action', label:'Проверить систему', action:'selfTest' },
      { type:'action', label:'Открыть админ-панель', action:'openAdmin' },
      { type:'action', label:'Перезагрузить интерфейс', action:'reload' }
    ]}
  ];

  const Settings = {
    tabs, active: 'appearance',

    init() {
      const nav = $('settingsNav');
      nav.innerHTML = tabs.map(t => `<button class="setting-tab${t.id === this.active ? ' is-active' : ''}" data-setting="${t.id}"><i>${t.icon}</i><span>${t.title}</span></button>`).join('');
      nav.addEventListener('click', e => {
        const btn = e.target.closest('[data-setting]');
        if (btn) this.select(btn.dataset.setting);
      });
      this.select(this.active);
    },

    select(id) {
      const tab = tabs.find(t => t.id === id);
      if (!tab) return;
      this.active = id;
      document.querySelectorAll('.setting-tab').forEach(b => b.classList.toggle('is-active', b.dataset.setting === id));
      const content = $('settingsContent');
      content.innerHTML = `
        <div class="settings-content__head"><div><h3>${A.escapeHtml(tab.title)}</h3><p>${A.escapeHtml(tab.desc)}</p></div><div class="settings-content__index">${tab.icon}</div></div>
        <div class="setting-controls">${tab.controls.map((ctrl, i) => this.controlHtml(ctrl, i)).join('')}</div>
        <div class="settings-foot"><span>NOTESTEAM / SETTINGS / ${tab.icon}</span><button class="setting-action" id="settingsResetTab">Сбросить раздел</button></div>`;
      $('settingsResetTab').addEventListener('click', () => this.resetTab(tab));
      this.bindControls(content, tab);
      UI.observeReveals(content);
    },

    get(ctrl) { return A.getPath(ctrl.scope === 'site' ? A.state.site : A.state.settings, ctrl.path); },
    set(ctrl, value) {
      A.setPath(ctrl.scope === 'site' ? A.state.site : A.state.settings, ctrl.path, value);
      A.save();
      this.apply();
      A.emit('settings', { path:ctrl.path, value });
    },

    controlHtml(ctrl, i) {
      if (ctrl.type === 'separator') return `<div class="setting-row"><div class="setting-row__label"><b style="font:10px/1 var(--font-mono);letter-spacing:2px;color:var(--muted)">${A.escapeHtml(ctrl.label)}</b></div></div>`;
      if (ctrl.type === 'action') return `<div class="setting-row"><div class="setting-row__label"><b>${A.escapeHtml(ctrl.label)}</b>${ctrl.desc ? `<span>${A.escapeHtml(ctrl.desc)}</span>` : ''}</div><div class="setting-input"><button class="setting-action" data-action="${ctrl.action}">Выполнить →</button></div></div>`;
      const value = this.get(ctrl);
      let input = '';
      if (ctrl.type === 'toggle') input = `<button class="switch${value ? ' is-on' : ''}" data-input="toggle" aria-pressed="${!!value}"></button>`;
      else if (ctrl.type === 'range') input = `<input type="range" data-input="range" min="${ctrl.min}" max="${ctrl.max}" step="${ctrl.step}" value="${value}"><span class="range-val">${value}${ctrl.unit || ''}</span>`;
      else if (ctrl.type === 'color') input = `<input type="color" data-input="color" value="${A.escapeHtml(value)}"><span class="range-val">${A.escapeHtml(String(value).toUpperCase())}</span>`;
      else if (ctrl.type === 'select') input = `<select data-input="select">${ctrl.options.map(o => `<option value="${o[0]}"${String(value) === String(o[0]) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`;
      else if (ctrl.type === 'textarea') input = `<textarea data-input="textarea">${A.escapeHtml(value || '')}</textarea>`;
      else input = `<input type="text" data-input="text" value="${A.escapeHtml(value || '')}">`;
      return `<div class="setting-row"><div class="setting-row__label"><b>${A.escapeHtml(ctrl.label)}</b>${ctrl.desc ? `<span>${A.escapeHtml(ctrl.desc)}</span>` : ''}</div><div class="setting-input">${input}</div></div>`;
    },

    bindControls(root, tab) {
      root.querySelectorAll('.setting-row').forEach((row, i) => {
        const ctrl = tab.controls[i];
        if (!ctrl || ctrl.type === 'separator') return;
        const el = row.querySelector('[data-input], [data-action]');
        if (!el) return;
        if (ctrl.type === 'action') {
          el.addEventListener('click', () => this.runAction(ctrl.action));
          return;
        }
        const type = el.dataset.input;
        if (type === 'toggle') el.addEventListener('click', () => { const v = !this.get(ctrl); el.classList.toggle('is-on', v); el.setAttribute('aria-pressed', v); this.set(ctrl, v); });
        else if (type === 'range') el.addEventListener('input', () => { row.querySelector('.range-val').textContent = el.value + (ctrl.unit || ''); this.set(ctrl, parseFloat(el.value)); });
        else if (type === 'color') el.addEventListener('input', () => { row.querySelector('.range-val').textContent = el.value.toUpperCase(); this.set(ctrl, el.value); });
        else if (type === 'select') el.addEventListener('change', () => this.set(ctrl, el.value));
        else el.addEventListener('change', () => this.set(ctrl, el.value));
      });
    },

    runAction(action) {
      const actions = {
        resetPalette: () => { const d = A.defaults.settings.appearance; ['bg','fg','muted','line','panel','accent'].forEach(k => A.state.settings.appearance[k] = d[k]); A.save(); this.apply(); this.select('colors'); UI.toast('Палитра сброшена.'); },
        logoutAll: () => { A.log('LOGOUT_ALL', 'session'); Auth.logout(); UI.toast('Сессия удалена.'); },
        backup: () => Admin.functions.find(f => f.id === 'data_backup').run(),
        restore: () => Admin.functions.find(f => f.id === 'data_restore').run(),
        export: () => Admin.functions.find(f => f.id === 'data_export').run(),
        import: () => Admin.functions.find(f => f.id === 'data_import').run(),
        resetSettings: () => UI.confirm('Сброс настроек', 'Все настройки вернутся к значениям по умолчанию. Контент и аккаунты останутся.', () => { A.state.settings = A.clone(A.defaults.settings); A.save(); this.apply(); this.select(this.active); UI.toast('Настройки сброшены.'); }, true),
        resetAll: () => UI.confirm('Полный сброс', 'Будут удалены все аккаунты, новости и настройки. Это нельзя отменить.', () => { localStorage.removeItem(A.K); sessionStorage.removeItem(A.SK); localStorage.removeItem(A.SK); location.reload(); }, true),
        selfTest: () => Admin.functions.find(f => f.id === 'diag_selftest').run(),
        openAdmin: () => Admin.open(),
        reload: () => location.reload()
      };
      if (actions[action]) actions[action]();
    },

    resetTab(tab) {
      UI.confirm('Сбросить раздел', 'Настройки раздела «' + tab.title + '» вернутся к значениям по умолчанию.', () => {
        tab.controls.forEach(ctrl => {
          if (!ctrl.path || ctrl.type === 'action') return;
          const def = A.getPath(ctrl.scope === 'site' ? A.defaults.site : A.defaults.settings, ctrl.path);
          if (def !== undefined) A.setPath(ctrl.scope === 'site' ? A.state.site : A.state.settings, ctrl.path, def);
        });
        A.save(); this.apply(); this.select(tab.id); UI.toast('Раздел сброшен.');
      }, true);
    },

    /* apply whole state to DOM/CSS */
    apply() {
      const s = A.state.settings, site = A.state.site;
      const root = document.documentElement.style;
      const lum = hex => { const h = String(hex).replace('#',''); const r=parseInt(h.slice(0,2),16)||0, g=parseInt(h.slice(2,4),16)||0, b=parseInt(h.slice(4,6),16)||0; return (r*299+g*587+b*114)/1000; };
      root.setProperty('--bg', s.appearance.bg);
      root.setProperty('--bg-color', s.appearance.bg);
      root.setProperty('--fg', s.appearance.fg);
      root.setProperty('--heading-weight', s.appearance.headingWeight || 650);
      root.setProperty('--muted', s.appearance.muted);
      root.setProperty('--line', s.appearance.line);
      root.setProperty('--panel', s.appearance.panel);
      root.setProperty('--accent', s.appearance.accent);
      root.setProperty('--accent-invert', lum(s.appearance.accent) > 128 ? '#000' : '#fff');
      root.setProperty('--font', s.appearance.font === 'mono' ? "var(--font-mono)" : s.appearance.font === 'serif' ? "Georgia,'Times New Roman',serif" : "'Inter','Segoe UI','Helvetica Neue',Arial,sans-serif");
      root.setProperty('--fs', (parseFloat(s.appearance.fontSize) * (A.state.settings.mobile.force === 'mobile' ? s.mobile.scale : 1)) + 'px');
      root.setProperty('--lh', s.appearance.lineHeight);
      root.setProperty('--letter', s.appearance.letterSpacing + 'px');
      root.setProperty('--radius', s.cards.radius + 'px');
      root.setProperty('--radius-btn', s.buttons.radius + 'px');
      root.setProperty('--header-h', s.appearance.headerH + 'px');
      root.setProperty('--nav-gap', s.appearance.navGap + 'px');
      root.setProperty('--noise-opacity', (s.effects.grain === false ? 0 : s.background.noise) / 100);
      root.setProperty('--scan-opacity', s.background.scan / 100);
      root.setProperty('--grid-opacity', s.background.grid / 100);
      root.setProperty('--vignette-opacity', s.background.vignette / 100);
      root.setProperty('--cursor-size', s.cursor.size + 'px');
      root.setProperty('--anim-speed', String(1 / s.animations.speed));
      root.setProperty('--reveal-distance', s.motion.revealDistance + 'px');
      root.setProperty('--stagger', s.animations.stagger + 'ms');
      root.setProperty('--overlay-opacity', s.modals.opacity / 100);
      root.setProperty('--overlay-blur', s.modals.blur + 'px');
      root.setProperty('--modal-max', s.modals.width + 'px');
      root.setProperty('--card-border', s.cards.border + 'px');
      root.setProperty('--card-shadow', s.cards.shadow ? '0 12px 32px rgba(0,0,0,.09)' : 'none');
      root.setProperty('--ease', s.motion.easing === 'linear' ? 'linear' : s.motion.easing === 'snap' ? 'cubic-bezier(.2,.9,.1,1)' : 'cubic-bezier(.22,.8,.24,1)');
      if (s.background.gradient) root.setProperty('--bg', `linear-gradient(160deg, ${s.appearance.bg} 0%, ${s.appearance.panel} ${s.background.gradient}%, ${s.appearance.bg} 100%)`);
      else root.setProperty('--bg', s.appearance.bg);
      root.setProperty('--scan-duration', s.effects.scanSpeed + 's');

      const body = document.body;
      body.classList.toggle('no-anim', !s.animations.master);
      body.classList.toggle('no-hover', !s.animations.hover);
      body.classList.toggle('headings-upper', !!s.appearance.upperHeadings);
      body.classList.toggle('no-particles', !s.animations.particles || !s.animations.master);
      body.classList.toggle('no-marquee', !s.animations.marquee || !s.home.showMarquee);
      body.classList.toggle('no-glitch', !s.animations.glitch);
      body.classList.toggle('no-scan', !s.animations.scanlines || !s.animations.master);
      body.classList.toggle('no-noise', !s.animations.master || !s.effects.grain);
      body.classList.toggle('effect-invert', !!(s.background.invertFx || s.effects.invert));
      body.classList.toggle('header-static', !s.header.sticky);
      body.classList.toggle('header-transparent', !!s.header.transparent);
      body.classList.toggle('nav-underline', s.nav.style === 'underline');
      body.classList.toggle('nav-outline', s.nav.style === 'outline');
      body.classList.toggle('nav-minimal', s.nav.style === 'minimal');
      body.classList.toggle('nav-no-indicator', !s.nav.indicator);
      body.classList.toggle('nav-no-numbers', !s.nav.numbers);
      body.classList.toggle('nav-uppercase', !!s.nav.uppercase);
      body.classList.toggle('btn-outline', s.buttons.style === 'outline');
      body.classList.toggle('btn-flat', s.buttons.style === 'flat');
      body.classList.toggle('btn-no-shadow', !s.buttons.shadow || s.buttons.hover === 'none');
      body.classList.toggle('btn-uppercase', !!s.buttons.uppercase);
      body.classList.toggle('card-no-hover', !s.cards.hoverLift);
      body.classList.toggle('card-corner', !!s.cards.corner);
      body.classList.toggle('blur-cards', s.cards.blur > 0);
      body.classList.toggle('debug', !!s.data.debug);
      body.dataset.density = s.appearance.density;
      body.dataset.speed = s.animations.speed > 1.4 ? 'fast' : s.animations.speed < .7 ? 'slow' : 'normal';
      body.dataset.anim = s.animations.master ? 'on' : 'off';
      document.documentElement.style.scrollBehavior = s.motion.scroll === 'smooth' ? 'smooth' : 'auto';
      const brandLogo = document.getElementById('brandLogo') || document.querySelector('.brand__mark');
      if (brandLogo) brandLogo.style.width = brandLogo.style.height = s.header.logoSize + 'px';
      const preLogo = document.getElementById('preloaderLogo');
      if (preLogo) preLogo.style.width = preLogo.style.height = Math.round(s.header.logoSize * 1.5) + 'px';
      $('buildBadge').style.display = s.header.badge ? '' : 'none';
      document.querySelector('.hero__side').style.display = s.home.showRing ? '' : 'none';
      $('scrollHint').style.display = s.home.showScroll && s.animations.master ? '' : 'none';
      document.querySelector('.about-tags').style.display = s.about.showTags ? '' : 'none';
      document.querySelector('.about-facts').style.display = s.about.showFacts ? '' : 'none';
      document.body.classList.toggle('about-stack', s.about.layout === 'stack');
      document.querySelectorAll('.hero__stats').forEach(el => el.style.display = s.home.showStats ? '' : 'none');
      const newsList = $('newsList');
      newsList.style.gridTemplateColumns = 'repeat(' + s.news.perRow + ',minmax(0,1fr))';

      $('brandName').textContent = site.brand;
      $('brandSub').textContent = site.brandSub;
      $('heroEyebrow').textContent = site.heroEyebrow;
      $('heroTitle').textContent = site.heroTitle;
      $('heroTitleTwo').textContent = site.heroTitleTwo;
      $('heroText').textContent = site.heroText;
      $('newsTitle').textContent = site.newsTitle;
      $('aboutHeadline').textContent = site.aboutHeadline;
      $('aboutText').textContent = site.aboutText;
      $('footerText').textContent = site.footerText;
      const notice = $('noticeBar');
      const noticeText = site.notice || (s.system.maintenance ? 'РЕЖИМ ОБСЛУЖИВАНИЯ / САЙТ НА РЕДАКТИРОВАНИИ' : '');
      $('noticeText').textContent = noticeText;
      notice.hidden = !noticeText;
      $('buildBadge').textContent = 'v' + s.system.version + ' · BETA';

      if (Auth) { Auth.applyAuthSettings(); Auth.renderProfile(A.currentUser() || { name:'', email:'', createdAt:new Date().toISOString(), statusText:'на связи', bio:'' }); }
      if (UI) { UI.applyLanguage(); UI.setParticlesEnabled(s.animations.particles && s.animations.master); UI.setView(s.mobile.force); }
      if (Admin) Admin.applySettings?.();
    }
  };

  window.Settings = Settings;
})();
