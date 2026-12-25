// app.js: ishga tushirish.
'use strict';
addEventListener('hashchange', render);
document.querySelector('.skip').onclick = e => { e.preventDefault(); $('#view').focus(); };
(async () => {
  await Promise.all([LANG_READY, loadMe(), loadSettings()]).catch(e => console.error(e));
  render();
  // boshqa oynada chiqib ketilsa yoki kirilsa, holat yangilanadi
  SB.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && ME) { ME = null; setTimeout(render, 0); } });
  setInterval(async () => { if (document.hidden || !ME) return; const a = ME.unread + '/' + ME.todo; await loadMe(); if (!ME || a !== ME.unread + '/' + ME.todo) chrome((location.hash.slice(1) || '/').split('?')[0]); }, 30000);
})();
