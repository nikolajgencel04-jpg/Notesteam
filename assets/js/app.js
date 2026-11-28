/* =========================================================
   app.js — bootstrap
   ========================================================= */
(function () {
  'use strict';
  const A = window.App;

  function boot() {
    A.load();
    A.state.stats.launches++;
    A.save();

    UI.init();
    Auth.init();
    Settings.init();
    Admin.init();
    Settings.apply();
    Auth.render();

    if (window.API) {
      API.init().then(online => {
        if (!online) return;
        UI.refreshAll();
        Auth.render();
        A.emit('backend', { online:true });
        console.log('%cNotesTeam backend', 'color:#0a0a0a', '— connected to server API.');
      }).catch(e => console.warn('[NotesTeam] backend init:', e.message));
    }

    document.addEventListener('keydown', e => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') { e.preventDefault(); Admin.open(); }
    });

    window.addEventListener('error', e => {
      A.state.stats.errors++;
      A.log('JS_ERROR', String(e.message || 'unknown'));
    });

    const preloader = document.getElementById('preloader');
    const hide = () => {
      if (!A.setting('animations.intro')) { preloader.style.display = 'none'; return; }
      preloader.classList.add('is-done');
      setTimeout(() => { preloader.style.display = 'none'; }, 800);
    };
    if (document.readyState === 'complete') setTimeout(hide, 650);
    else window.addEventListener('load', () => setTimeout(hide, 650));

    console.log('%cNotesTeam', 'font-size:20px;font-weight:bold', '— site loaded. Welcome.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
