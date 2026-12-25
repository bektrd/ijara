// chat.js: suhbatlar ro'yxati va suhbat oynasi (egasi bilan, xonadosh bilan, admin bilan).
'use strict';
const PRIV = 'Xavfsizlik uchun administratorlar suhbatni ko‘ra oladi. Karta raqami, SMS kod va parol yubormang.';
const link = s => esc(sysT(s)).replace(/№(\d{1,9})/g, '<a href="#/uy/$1">№$1</a>');     // faqat o'z e'lonlarimizga havola
route(/^\/xabarlar$/, async ({ live }) => {
  if (!ME) return toLogin(); const load = async () => rpc('my_threads'); let t = await load(); if (!live()) return;
  const draw = () => {
    const inbox = t.filter(x => x.kind === 'inbox'), own = t.filter(x => x.kind !== 'inbox'), row = x => { const n = x.kind === 'support' ? 'Admin' : x.name || 'O‘chirilgan foydalanuvchi'; return `<a class="th" href="#/chat/${x.kind}${x.other ? '/' + x.other : ''}"><span class="ava${x.kind === 'support' ? ' adm' : ''}">${x.kind === 'support' ? ic('shield', 22) : initial(n)}</span><span class="tx"><span class="r1"><b>${esc(n)}</b><small>${when(x.last_at)}</small></span><span class="r1"><span class="mut el">${x.last_mine ? '<span>Siz:</span> ' : ''}<span data-raw>${esc(sysT(x.last_body))}</span></span>${x.unread ? `<b class="bdg">${x.unread}</b>` : ''}</span></span></a>`; };
    view(`<div class="page nar"><h1>Xabarlar</h1>${inbox.length ? `<h2>Foydalanuvchilardan adminga</h2><div class="card ths">${inbox.map(row).join('')}</div><h2>Shaxsiy suhbatlar</h2>` : ''}${own.length ? `<div class="card ths">${own.map(row).join('')}</div>` : '<div class="card empty"><h2>Hali suhbat yo‘q</h2><p class="mut">Uy sahifasida “Yozish” tugmasini bosing, suhbat shu yerda turadi.</p><a class="btn pri" href="#/">Uylarni ko‘rish</a></div>'}
      ${own.some(x => x.kind === 'support') ? '' : `<a class="btn sec" href="#/chat/support">${ic('shield', 20)}Adminga yozish</a>`}</div>`);
  }; draw();
  const iv = setInterval(async () => { if (document.hidden) return; try { const n = await load(); if (live() && JSON.stringify(n) !== JSON.stringify(t)) { t = n; draw(); } } catch { } }, 10000); onLeave(() => clearInterval(iv));
});
route(/^\/chat\/(dm|support|inbox)(?:\/([0-9a-f-]{36}))?$/, async ({ a: [kind, other], q, live }) => {
  if (!ME) return toLogin(); const lid = +q.get('l') || null, args = { p_kind: kind, p_other: other || null, p_listing: lid };
  let d = await rpc('get_thread', args); if (!live()) return; loadMe().then(() => live() && chrome('/chat'));
  const lastL = lid || [...d.messages].reverse().find(m => m.listing_id)?.listing_id, h = lastL ? await loadHomes().then(l => l.find(x => x.id === lastL)).catch(() => null) : null; if (!live()) return;
  const name = kind === 'support' ? 'Admin' : d.peer.name, sub = kind === 'support' ? 'Savol, shikoyat va reklama bo‘yicha' : kind === 'inbox' ? `<span data-raw>@${esc(d.peer.username)}, ${esc(phoneFmt(d.peer.phone))}</span>` : d.peer.kind === 'owner' ? 'Uy egasi' : 'Talaba';
  view(`<div class="chat"><div class="chh"><a class="icb" href="#/xabarlar" aria-label="Orqaga">${ic('back')}</a><div class="tx"><h1>${esc(name)}</h1><span class="mut">${sub}</span></div>${kind === 'dm' ? `<button class="icb" id="mn" aria-label="Amallar">${ic('dots')}</button>` : kind === 'inbox' ? `<a class="btn sm sec" href="#/admin/odam/${other}">Profil</a>` : ''}</div>
    ${h ? `<a class="chl" href="#/uy/${h.id}"><span class="ph">${cover(h)}</span><span><b>${money(h.price)} so‘m</b><span class="mut">${esc(h.street)}, ${fam(h) ? 'butun uy' : h.places_free + ' ta joy'}</span></span>${ic('next', 20)}</a>` : ''}
    <p class="note cn">${ic('shield', 20)}<span>${PRIV}</span></p><div class="msgs" id="ms" aria-live="polite"></div>
    <form class="cmp" id="cf"${d.can_send ? '' : ' hidden'}><textarea class="inp" name="b" rows="1" maxlength="2000" placeholder="Xabar yozing" aria-label="Xabar" required></textarea><button class="btn acc" aria-label="Yuborish">${ic('send')}</button></form>${d.can_send ? '' : `<p class="cmp mut">${d.peer?.blocked_by_me ? 'Siz bu odamni bloklagansiz.' : 'Bu suhbatga yozib bo‘lmaydi.'}</p>`}</div>`);
  const ms = $('#ms'); const draw = first => {
    const near = first || ms.scrollHeight - ms.scrollTop - ms.clientHeight < 120; let last = '';
    ms.innerHTML = d.messages.map(m => { const dd = day(m.at), sep = dd !== last ? `<span class="dsep">${dd}</span>` : ''; last = dd; return `${sep}<div class="ms ${m.mine ? 'me' : ''}">${m.by ? `<small>${esc(m.by)}</small>` : ''}<span data-raw>${link(m.body)}</span><time>${hm(m.at)}${m.mine && m.read ? ', o‘qildi' : ''}</time></div>`; }).join('') || `<p class="mut cen">${kind === 'dm' ? 'Salom bering va savolingizni yozing: joy hali bo‘shmi, qachon ko‘rish mumkin?' : 'Savolingizni yozing, admin javob beradi.'}</p>`;
    if (near) ms.scrollTop = ms.scrollHeight;
  }; draw(true);
  const pull = async () => { const n = await rpc('get_thread', args); if (live() && JSON.stringify(n.messages) !== JSON.stringify(d.messages)) { d = n; draw(); } };
  const iv = setInterval(() => { if (!document.hidden) pull().catch(() => { }); }, 4000); onLeave(() => clearInterval(iv));
  const f = $('#cf'), ta = f.b; ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; }; ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = e => { e.preventDefault(); const b = ta.value.trim(); if (!b) return; busy($('.btn', f), async () => { await rpc('send_message', { p_to: kind === 'support' ? null : other, p_body: b, p_support: kind !== 'dm', p_listing: lastL || null }); ta.value = ''; ta.style.height = 'auto'; await pull(); ms.scrollTop = ms.scrollHeight; ta.focus(); }); };
  if ($('#mn')) $('#mn').onclick = () => sheet(`<div class="shh"><h2>${esc(name)}</h2><button class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><div class="col"><button class="btn sec" id="rb">${ic('flag', 20)}Shikoyat qilish</button><button class="btn ${d.peer.blocked_by_me ? 'sec' : 'dan'}" id="bb">${d.peer.blocked_by_me ? 'Blokdan chiqarish' : 'Bloklash: menga yozolmasin'}</button></div>`, s => {
    $('#rb', s).onclick = () => { s.close(); reportSheet('user', { p_a: other }); }; $('#bb', s).onclick = e => busy(e.currentTarget, async () => { await rpc('set_user_block', { p_id: other, p_on: !d.peer.blocked_by_me }); s.close(); render(); });
  });
});
