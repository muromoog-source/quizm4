(() => {
  'use strict';
  // ───── Дуу: хөгжим + эффект (Web Audio, файлгүй) ─────
  const Sound = (() => {
    let ctx, master, music, sfx, noiseBuf, timer, step = 0, next = 0, playing = false, tempo = 1;
    let on = true;
    try { on = localStorage.getItem('soril-sound') !== 'off'; } catch {}
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    function init() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.connect(master);
      music = ctx.createGain(); music.gain.value = 0.10; music.connect(comp);
      sfx = ctx.createGain(); sfx.gain.value = 0.32; sfx.connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    function tone(freq, t, dur, type = 'triangle', vol = 1, dest = sfx, glideTo) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function hat(t, vol = 0.25) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(f); f.connect(g); g.connect(music);
      src.start(t); src.stop(t + 0.06);
    }
    function kick(t) { tone(150, t, 0.18, 'sine', 1.2, music, 45); }
    // C – Am – F – G, гоё хөгжилтэй арпеджио
    const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
    const melody = [72, null, 76, null, 79, 77, 76, null, 74, null, 72, null, 69, 71, 72, null,
                    77, null, 76, null, 74, 72, 74, null, 76, null, 74, null, 71, null, 67, null];
    function schedule() {
      while (next < ctx.currentTime + 0.2) {
        const dur = 0.15 / tempo;
        const bar = Math.floor(step / 8) % 4, s = step % 8, ch = chords[bar];
        tone(mtof(ch[pattern[s]] + 12), next, dur * 1.6, 'triangle', 0.35, music);
        if (s % 4 === 0) { tone(mtof(ch[0] - 24), next, dur * 3.5, 'sine', 0.9, music); kick(next); }
        if (s % 2 === 1) hat(next, 0.15);
        const m = melody[step % 32];
        if (m && step % 64 >= 32) tone(mtof(m), next, dur * 1.8, 'square', 0.12, music);
        next += dur; step++;
      }
    }
    return {
      unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
      startMusic() { this.unlock(); if (!ctx || playing) return; playing = true; step = 0; tempo = 1; next = ctx.currentTime + 0.08; timer = setInterval(schedule, 50); },
      stopMusic() { playing = false; clearInterval(timer); },
      setLevel(n) { tempo = 1 + Math.min(n, 40) * 0.012; },
      correct() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.18, 'square', 0.35)); tone(mtof(96), t + 0.24, 0.3, 'sine', 0.25); },
      wrong() { if (!ctx) return; const t = ctx.currentTime; tone(320, t, 0.45, 'sawtooth', 0.4, sfx, 90); tone(220, t + 0.05, 0.45, 'square', 0.2, sfx, 70); },
      gameOver() { if (!ctx) return; const t = ctx.currentTime + 0.25; [67, 66, 65, 64].forEach((m, i) => tone(mtof(m), t + i * 0.28, i === 3 ? 0.9 : 0.3, 'triangle', 0.45)); },
      fanfare() { if (!ctx) return; const t = ctx.currentTime + 0.2; [60, 64, 67, 72, 67, 72].forEach((m, i) => tone(mtof(m), t + i * 0.12, i === 5 ? 0.8 : 0.16, 'square', 0.3)); },
      tick(urgent) { if (!ctx) return; tone(urgent ? 1200 : 900, ctx.currentTime, 0.06, 'square', urgent ? 0.3 : 0.18); },
      levelUp() { if (!ctx) return; const t = ctx.currentTime; [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.22, 'square', 0.28)); tone(mtof(88), t + 0.5, 0.6, 'triangle', 0.3); },
      click() { if (!ctx) return; tone(660, ctx.currentTime, 0.05, 'triangle', 0.25); },
      start() { if (!ctx) return; const t = ctx.currentTime; tone(220, t, 0.5, 'sawtooth', 0.15, sfx, 880); [72, 79].forEach((m, i) => tone(mtof(m), t + 0.35 + i * 0.1, 0.25, 'square', 0.25)); },
      toggle() { on = !on; try { localStorage.setItem('soril-sound', on ? 'on' : 'off'); } catch {} this.unlock(); if (master) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05); return on; },
      get on() { return on; },
    };
  })();

  for (const k of Object.keys(Sound)) {
    const d = Object.getOwnPropertyDescriptor(Sound, k);
    if (d && typeof d.value === 'function') { const f = d.value; Sound[k] = function (...a) { try { return f.apply(Sound, a); } catch (e) { /* дуу алдаа гаргасан ч тоглоом үргэлжилнэ */ } }; }
  }

  // ───── Тохиргоо, туслахууд ─────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const CFG = window.SORIL_CONFIG || {};
  const configured = CFG.SUPABASE_URL && CFG.SUPABASE_KEY && !CFG.SUPABASE_URL.includes('YOUR-');
  const store = {
    get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  const CAT_STYLE = {
    'Танин мэдэхүй': ['🧠', '#a855f7'],
    'Математик': ['➗', '#3b82f6'],
    'Монгол хэл, уран зохиол': ['📜', '#f97316'],
    'Түүх': ['🏯', '#eab308'],
    'Газарзүй': ['🌍', '#10b981'],
    'Биологи': ['🧬', '#22c55e'],
    'Физик': ['⚛️', '#06b6d4'],
    'Хими': ['🧪', '#ec4899'],
    'Англи хэл': ['🔤', '#6366f1'],
    'Мэдээлэл зүй': ['💻', '#14b8a6'],
    'Нийгэм судлал': ['🏛️', '#f43f5e'],
  };
  const catStyle = (c) => CAT_STYLE[c] || ['📘', '#7c5cff'];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Давтан дуудахад аюулгүй функцууд (төлөв өөрчлөхгүй) — сүлжээ тасарвал автоматаар дахин оролдоно
  const SAFE_RETRY = { game_meta: 2, get_leaderboard: 2, game_result: 3 };
  async function rpcOnce(fn, args) {
    if (!configured) throw new Error('config.js дотор Supabase-ийн URL болон түлхүүрээ оруулна уу.');
    const headers = { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY };
    if (!CFG.SUPABASE_KEY.startsWith('sb_')) headers.Authorization = 'Bearer ' + CFG.SUPABASE_KEY;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000); // хариу 10 секундэд ирэхгүй бол таслана (унжихгүй)
    let res;
    try {
      res = await fetch(CFG.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args), signal: ctrl.signal });
    } catch {
      throw Object.assign(new Error('Интернэт холболтоо шалгана уу.'), { network: true });
    } finally { clearTimeout(timer); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data && data.message) || 'Алдаа гарлаа');
    return data;
  }
  async function rpc(fn, args = {}) {
    const tries = SAFE_RETRY[fn] || 0;
    for (let i = 0; ; i++) {
      try { return await rpcOnce(fn, args); }
      catch (e) { if (!e.network || i >= tries) throw e; await sleep(700 * (i + 1)); }
    }
  }
  function decode(b64, keyB64) {
    const key = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= key[i % key.length];
    return new TextDecoder().decode(bytes);
  }

  let toastT;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.className = 'toast'), 2800);
  }

  // ───── Навигаци ─────
  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    document.body.classList.toggle('in-game', id === 'game');
    document.body.classList.toggle('in-result', id === 'result');
    $$('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.go === id));
    window.scrollTo(0, 0);
    if (id === 'leaderboard') loadLeaderboard();
    if (id === 'home') { renderBest(); loadLeaderboard(); }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    Sound.unlock(); Sound.click();
    if (b.dataset.go === 'play') startGame();
    else show(b.dataset.go);
  });

  // ───── Canvas дээр текст зурах (хуулах боломжгүй) ─────
  function drawText(canvas, text, { size = 28, min = 14, weight = 800, color = '#f3f1ff', align = 'center', noise = false } = {}) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (noise) {
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = `rgba(${150 + Math.random() * 100},${120 + Math.random() * 100},255,${0.05 + Math.random() * 0.06})`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
        ctx.stroke();
      }
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
    }
    let fs = size, lines;
    while (true) {
      ctx.font = `${weight} ${fs}px Nunito, system-ui, sans-serif`;
      lines = wrap(ctx, text, w - 6);
      if (lines.length * fs * 1.28 <= h - 4 || fs <= min) break;
      fs -= 1;
    }
    const lh = fs * 1.28;
    let y = (h - lines.length * lh) / 2 + lh / 2;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    const x = align === 'center' ? w / 2 : 2;
    for (const line of lines) {
      ctx.fillText(line, x + (noise ? (Math.random() - 0.5) * 2 : 0), y);
      y += lh;
    }
  }
  function wrap(ctx, text, maxW) {
    const lines = [];
    let cur = '';
    for (const word of text.split(' ')) {
      const t = cur ? cur + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = word; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // ───── Нүүр, ранк ─────
  let board = [];
  let classFilter = 'Бүгд';
  function renderBest() {
    const b = Number(store.get('soril-best', '0'));
    $('#my-best').textContent = b ? fmt(b) : '—';
  }
  async function loadMeta() {
    try {
      const meta = await rpc('game_meta');
      $('#stat-total').textContent = meta.total;
      $('#stat-cats').textContent = meta.categories.length;
      $('#cats-count').textContent = `${meta.categories.length} төрөл · ${meta.total} асуулт`;
      const chip = (c, i) => {
        const [ic, col] = catStyle(c.name);
        return `<span class="cat-chip" style="--c:${col}"><i class="ic shine" style="--c:${col};--d:${(i * 0.37) % 3}s">${ic}</i><span><b>${esc(c.name)}</b><small>${c.count} асуулт</small></span></span>`;
      };
      const cats = meta.categories;
      const half = Math.ceil(cats.length / 2);
      const row = (list, off) => { const h = list.map((c, i) => chip(c, i + off)).join(''); return h + h; }; // давхарласнаар тасралтгүй гүйнэ
      $('#cat-row1').innerHTML = row(cats.slice(0, half), 0);
      $('#cat-row2').innerHTML = row(cats.slice(half), half);
    } catch (e) { toast(e.message, true); }
  }
  async function loadLeaderboard() {
    try { board = await rpc('get_leaderboard'); } catch { return; }
    renderHomeTop3();
    renderBoard();
  }
  const isMe = (e) => e.name.toLowerCase() === store.get('soril-name').toLowerCase() && (e.class || '').toLowerCase() === store.get('soril-class').toLowerCase();
  const clsBadge = (c) => (c ? `<span class="cls-badge">${esc(c)}</span>` : '');
  function renderHomeTop3() {
    const e = board[0];
    $('#leader-txt').innerHTML = e
      ? `🥇 ${esc(e.name)}${e.class ? ' · ' + esc(e.class) : ''} — <b>${fmt(e.score)}</b>`
      : 'Анхны аварга нь та болоорой!';
  }
  function renderBoard() {
    const classes = [...new Set(board.map((e) => e.class).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'mn', { numeric: true }));
    if (classFilter !== 'Бүгд' && !classes.includes(classFilter)) classFilter = 'Бүгд';
    $('#class-filter').innerHTML = classes.length
      ? ['Бүгд', ...classes].map((c) => `<button class="${c === classFilter ? 'on' : ''}" data-cls="${esc(c)}">${c === 'Бүгд' ? 'Бүгд' : esc(c) + ' анги'}</button>`).join('')
      : '';
    const list = classFilter === 'Бүгд' ? board : board.filter((e) => e.class === classFilter);
    $('#lb-empty').hidden = list.length > 0;
    const medals = ['🥇', '🥈', '🥉'];
    const top = [list[1], list[0], list[2]];
    $('#podium').innerHTML = list.length ? top.map((e, i) => {
      const p = [2, 1, 3][i];
      return e ? `<div class="pod p${p}"><span class="medal">${medals[p - 1]}</span><span class="n">${esc(e.name)}</span><span class="c">${esc(e.class || '')}</span><span class="s">${fmt(e.score)}</span></div>` : '<div></div>';
    }).join('') : '';
    $('#lb-list').innerHTML = list.slice(3).map((e) =>
      `<li class="${isMe(e) ? 'me' : ''}"><span class="r">${e.rank}</span><span class="nm"><span class="t">${esc(e.name)}${clsBadge(e.class)}</span><small>${e.correct} зөв · ${(e.avgMs / 1000).toFixed(1)}с</small></span><span class="sc">${fmt(e.score)}</span></li>`
    ).join('');
  }
  $('#class-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cls]');
    if (!b) return;
    classFilter = b.dataset.cls;
    renderBoard();
  });
  $('#lb-refresh').addEventListener('click', loadLeaderboard);

  // ───── Тоглолт ─────
  let state = null;
  let starting = false;

  async function startGame() {
    if (starting) return;
    starting = true;
    $('#start-error').textContent = '';
    Sound.unlock();
    try {
      await document.fonts.load('800 28px Nunito').catch(() => {});
      const s = await rpc('start_game', {});
      state = { id: s.sessionId, active: false, locked: false, raf: null, correct: 0, level: 1, score: 0, endReason: null };
      resetGameUI();
      show('game');
      Sound.start();
      Sound.startMusic();
      if (s.first) showQuestion(s.first); else nextQuestion();
    } catch (e) {
      $('#start-error').textContent = e.message;
      toast(e.message, true);
    } finally { starting = false; }
  }

  // Өмнөх тоглолтын асуулт, өнгө, оноог бүрэн арилгана
  function resetGameUI() {
    $('#score').textContent = '0';
    $('#lvl-num').textContent = '1';
    $('#streak').hidden = true;
    $('#speed-tag').textContent = '';
    $('#q-index').textContent = '1';
    $('#cat-name').textContent = '…';
    $('#cat-icon').textContent = '⏳';
    $('#q-card').classList.remove('shake');
    $('#levelup').hidden = true;
    $('#cover').hidden = true;
    $('#float-points').className = 'float-points';
    $('#timebar-fill').style.transform = 'scaleX(1)';
    $('.timebar').classList.remove('warn', 'danger');
    const clear = (c) => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); };
    clear($('#q-canvas'));
    $$('.opt').forEach((b) => { b.className = 'opt'; b.disabled = true; b.style.transform = ''; clear(b.querySelector('canvas')); });
  }

  function paintQuestion() {
    const q = state.q;
    drawText($('#q-canvas'), q.text, { size: window.innerWidth < 420 ? 25 : 29, min: 15, noise: true });
    $$('.opt').forEach((btn, i) => drawText(btn.querySelector('canvas'), q.opts[i], { size: 19, min: 12, weight: 800, align: 'left' }));
  }

  async function nextQuestion() {
    if (!state) return;
    let q;
    for (let i = 0; i < 3; i++) {
      try { q = await rpc('next_question', { p_session: state.id }); break; }
      catch (e) {
        if (!state) return;
        if (!e.network || i === 2) return recover(e.message);
        await sleep(800 * (i + 1));
      }
    }
    showQuestion(q);
  }

  // Ямар нэг алдаанаас болж тоглолт "унжвал" серверээс бодит төлөвийг шалгаад зөв газар нь шилжүүлнэ
  let recovering = false;
  async function recover(msg) {
    if (!state || recovering) return;
    recovering = true;
    const id = state.id;
    if (msg) toast(msg, true);
    try {
      for (let i = 0; i < 4 && state && state.id === id; i++) {
        try {
          await rpcOnce('game_result', { p_session: id }); // дууссан бол → үр дүн
          recovering = false;
          return finish();
        } catch (e) {
          if (!e.network && /дуусаагүй/.test(e.message)) {
            // Тоглолт үргэлжилж байна → дараагийн асуулт (хариулаагүй асуулт байвал хугацаа нь дуусахыг хүлээнэ)
            try {
              const q = await rpcOnce('next_question', { p_session: id });
              recovering = false;
              return showQuestion(q);
            } catch (e2) {
              if (/хариулна уу/.test(e2.message)) await sleep(Math.max(2000, (state && state.limit) || 15000));
              else await sleep(1500);
            }
          } else if (!e.network) {
            break; // тоглолт олдсонгүй
          } else await sleep(1500);
        }
      }
    } finally { recovering = false; }
    if (state && state.id === id) finish(true);
  }

  // Хамгаалалт: тоглолт 12 секундээс удаан хөдөлгөөнгүй гацвал автоматаар сэргээнэ
  setInterval(() => {
    if (!state || state.active || state.inFlight || recovering || document.hidden) return;
    if (!$('#game').classList.contains('active')) return;
    if (state.gameOver && state.idleSince && Date.now() - state.idleSince > 4500) { finish(); return; }
    if (state.idleSince && Date.now() - state.idleSince > 9000) { state.idleSince = Date.now(); recover(); }
  }, 1500);

  function showQuestion(q) {
    if (!state) return;
    if (!q || q.done) return finish();
    state.q = { ...q, text: q.text || decode(q.t, q.k), opts: q.opts || q.o.map((o) => decode(o, q.k)) };
    state.limit = q.timeLimit;
    state.locked = false;
    state.blurred = false;
    const [ic, col] = catStyle(q.category);
    document.documentElement.style.setProperty('--cat', col);
    const pill = $('#cat-pill');
    pill.style.animation = 'none'; void pill.offsetWidth; pill.style.animation = '';
    $('#cat-icon').textContent = ic;
    $('#cat-name').textContent = q.category;
    $('#q-index').textContent = q.index;
    $('#speed-tag').textContent = '';
    $('#q-card').classList.remove('shake');
    $$('.opt').forEach((b) => { b.className = 'opt'; b.disabled = false; });
    paintQuestion();
    Sound.setLevel(state.correct);
    state.start = performance.now();
    state.lastSec = null;
    state.active = true;
    state.idleSince = 0;
    $('#cover').hidden = true;
    tick();
  }

  function tick() {
    cancelAnimationFrame(state.raf);
    const fill = $('#timebar-fill'), num = $('#timer-num'), bar = $('.timebar');
    const loop = () => {
      if (!state || !state.active) return;
      const left = Math.max(0, state.limit - (performance.now() - state.start));
      const frac = left / state.limit;
      fill.style.transform = `scaleX(${frac})`;
      const sec = Math.ceil(left / 1000);
      num.textContent = sec;
      if (sec <= 5 && sec > 0 && sec !== state.lastSec) Sound.tick(sec <= 2);
      state.lastSec = sec;
      bar.classList.toggle('warn', frac < 0.5 && frac >= 0.25);
      bar.classList.toggle('danger', frac < 0.25);
      if (left <= 0) { state.idleSince = Date.now(); return answer(-1); }
      state.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  function reveal(choice, correctIndex, correct) {
    $$('.opt').forEach((b, i) => {
      b.disabled = true;
      if (i === correctIndex) b.classList.add('correct');
      else if (i === choice && !correct) b.classList.add('wrong');
      else b.classList.add('dim');
    });
  }

  function floatText(text, color) {
    const fp = $('#float-points');
    fp.className = 'float-points';
    void fp.offsetWidth;
    fp.textContent = text;
    fp.style.color = color;
    fp.classList.add('show');
  }

  async function answer(choice) {
    if (!state || !state.active || state.locked) return;
    state.locked = true;
    state.active = false;
    const clickAt = performance.now();
    state.idleSince = Date.now();
    cancelAnimationFrame(state.raf);
    $$('.opt').forEach((b) => (b.disabled = true));
    if (choice >= 0) $$('.opt')[choice].classList.add('pending');
    let r;
    state.inFlight = true;
    try {
      try { r = await rpcOnce('submit_answer', { p_session: state.id, p_choice: choice }); }
      catch (e1) {
        if (!e1.network || !state) throw e1;
        await sleep(500); // сүлжээ тасарсан → хариултыг нэг удаа дахин илгээнэ
        r = await rpcOnce('submit_answer', { p_session: state.id, p_choice: choice });
      }
      if (!state) return;
    }
    catch (e) { setTimeout(() => recover(e.network ? 'Холболт тасарлаа, сэргээж байна…' : e.message), 600); return; }
    finally { $$('.opt').forEach((b) => b.classList.remove('pending')); if (state) { state.inFlight = false; state.idleSince = Date.now(); } }
    if (state) state.score = r.score;
    if (r.next && !r.next.done) {
      // Дараагийн асуулт хариутай хамт ирсэн — урьдчилан тайлна
      r.next.text = decode(r.next.t, r.next.k);
      r.next.opts = r.next.o.map((o) => decode(o, r.next.k));
    }
    if (!state) return;
    reveal(choice, r.correctIndex, r.correct);
    $('#score').textContent = fmt(r.score);
    const st = $('#streak');
    st.hidden = r.streak < 2;
    st.querySelector('b').textContent = '×' + r.streak;

    if (r.correct) {
      state.correct++;
      const sid = state.id;
      if (r.last) setTimeout(() => { if (state && state.id === sid) finish(); }, 1300);
      else {
        // Сервер асуултын цагийг яг 1с (түвшин ахихад 1.8с)-ийн дараанаас тоолдог — бид ч яг тэр үед харуулна
        const wait = Math.max(0, clickAt + (r.levelUp ? 1800 : 1000) - performance.now());
        setTimeout(() => { if (state && state.id === sid) (r.next ? showQuestion(r.next) : nextQuestion()); }, wait);
      }
      floatText('+' + fmt(r.points), '#4ade80');
      $('#speed-tag').textContent = r.elapsed < 3000 ? '⚡ Аянга шиг!' : r.elapsed < 6000 ? '🚀 Хурдан!' : '';
      Sound.correct();
      vibrate(25);
      if (r.levelUp) {
        state.level = r.level;
        setTimeout(() => levelUp(r.level), 350);
      }
    } else {
      state.endReason = r.reason === 'timeout' ? 'Хугацаа дууссан' : 'Буруу хариулсан';
      state.gameOver = true;
      const sid = state.id;
      setTimeout(() => { if (state && state.id === sid) finish(); }, 2000);
      try {
        floatText(r.reason === 'timeout' ? '⏱ Хугацаа дууслаа' : '✗ Буруу', '#f87171');
        $('#q-card').classList.add('shake');
      } catch {}
      Sound.wrong();
      Sound.stopMusic();
      vibrate([80, 60, 160]);
    }
  }

  function levelUp(n) {
    $('#lvl-num').textContent = n;
    const l = $('#lvl');
    l.classList.remove('bump'); void l.offsetWidth; l.classList.add('bump');
    $('#levelup-num').textContent = n;
    const ov = $('#levelup');
    ov.hidden = false;
    ov.style.animation = 'none'; void ov.offsetWidth; ov.style.animation = '';
    Sound.levelUp();
    vibrate([30, 40, 30]);
    setTimeout(() => (ov.hidden = true), 1600);
  }

  // Өөр таб/апп руу шилжвэл тоглоом дуусна (ChatGPT-ээс асуухаас сэргийлнэ)
  async function onLeave() {
    if (!state || !$('#game').classList.contains('active')) return;
    $('#cover').hidden = false;
    if (!state.active || state.blurred) return;
    state.blurred = true;
    state.active = false;
    state.locked = true;
    state.idleSince = Date.now();
    cancelAnimationFrame(state.raf);
    Sound.stopMusic();
    try {
      const r = await rpc('report_blur', { p_session: state.id });
      if (r.forfeited && state) {
        reveal(-1, r.correctIndex, false);
        state.endReason = 'Өөр цонх руу шилжсэн';
        // Хариу ирэхээс өмнө буцаж ирсэн байж болно → тэр тохиолдолд шууд дуусгана
        if (!document.hidden && document.hasFocus()) { state.endOnReturn = true; onReturn(); }
        else state.endOnReturn = true;
      } else if (state && !document.hidden) {
        $('#cover').hidden = true;
      }
    } catch { if (state) recover(); }
  }
  function onReturn() {
    $('#cover').hidden = true;
    if (state && state.endOnReturn && !state.ending) {
      state.endOnReturn = false;
      state.ending = true;
      toast('Цонхноос гарсан тул тоглоом дууслаа.', true);
      Sound.wrong();
      setTimeout(finish, 1600);
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? onLeave() : onReturn()));
  $('#cover').addEventListener('click', onReturn);
  window.addEventListener('blur', onLeave);
  window.addEventListener('focus', onReturn);

  // ───── Тоглоом дууслаа ─────
  let result = null;
  async function finish(offline) {
    if (!state) return;
    const id = state.id, reason = state.endReason, local = state;
    state = null;
    Sound.stopMusic();
    $('#cover').hidden = true;
    let r = null;
    if (!offline) { try { r = await rpc('game_result', { p_session: id }); } catch {} }
    if (!r) {
      // Сервертэй холбогдож чадаагүй ч үр дүнгийн дэлгэц рүү заавал шилжинэ (гацахгүй)
      r = { score: local.score || 0, correct: local.correct || 0, reached: (local.q && local.q.index) || 0, avgMs: 0,
            bestStreak: 0, level: local.level || 1, eligible: false,
            note: 'Сервертэй холбогдож чадсангүй — интернэтээ шалгаад дахин тоглоорой.' };
    }
    result = { id, ...r };
    try { renderResult(r, reason); } catch (e) { console.error(e); }
    show('result');
    try {
      if (r.eligible && r.projectedRank <= 3) { confetti(); Sound.fanfare(); }
      else Sound.gameOver();
    } catch {}
  }

  function renderResult(r, reason) {

    $('#res-reason').textContent = reason ? `${reason} · ${r.reached}-р асуулт` : '';
    animateNum($('#res-score'), r.score);
    $('#res-level').textContent = r.level;
    $('#res-correct').textContent = r.correct;
    $('#res-avg').textContent = (r.avgMs / 1000).toFixed(1) + 'с';
    $('#res-streak').textContent = r.bestStreak;
    $('#saved-box').hidden = true;
    $('#save-error').textContent = '';
    const note = $('#res-note');
    note.hidden = !r.note;
    note.textContent = r.note || '';

    const prevBest = Number(store.get('soril-best', '0'));
    if (r.score > prevBest) store.set('soril-best', String(r.score));

    const form = $('#save-form');
    form.hidden = !r.eligible;
    if (r.eligible) {
      $('#save-head').innerHTML = r.projectedRank <= 100
        ? `🎯 Та ойролцоогоор <b>${r.projectedRank}</b>-р байрт орно!`
        : `💪 Таны оноо ойролцоогоор <b>${r.projectedRank}</b>-р байр`;
      $('#name').value = store.get('soril-name');
      $('#class').value = store.get('soril-class');
      $('#save-btn').disabled = false;
    }
  }

  $('#name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#class').focus(); } });
  $('#save-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!result) return;
    const name = $('#name').value.trim().replace(/\s+/g, ' ');
    const cls = $('#class').value.trim().replace(/\s+/g, '').toUpperCase();
    const err = $('#save-error');
    if (name.length < 2) { err.textContent = 'Нэрээ бичнэ үү (2-20 тэмдэгт).'; $('#name').focus(); return; }
    if (!cls) { err.textContent = 'Ангиа бичнэ үү (жишээ нь 8А).'; $('#class').focus(); return; }
    err.textContent = '';
    $('#save-btn').disabled = true;
    document.activeElement && document.activeElement.blur();
    try {
      const r = await rpc('finish_game', { p_session: result.id, p_name: name, p_class: cls });
      store.set('soril-name', name);
      store.set('soril-class', cls);
      $('#save-form').hidden = true;
      const box = $('#saved-box');
      box.hidden = false;
      box.innerHTML = r.improved
        ? `✅ Хадгалагдлаа! Та <b>${r.rank}</b>-р байрт байна.${r.rank <= 100 ? ' 🎉' : ''}<small>${esc(name)} · ${esc(cls)} анги</small>`
        : `✅ Таны өмнөх оноо (${fmt(r.best)}) илүү өндөр тул хэвээр үлдлээ. Байр: <b>${r.rank}</b><small>${esc(name)} · ${esc(cls)} анги</small>`;
      if (r.improved && r.rank <= 100) { confetti(); Sound.fanfare(); }
      result = null;
      loadLeaderboard();
    } catch (ex) {
      err.textContent = ex.message;
      $('#save-btn').disabled = false;
    }
  });

  function animateNum(el, to) {
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 1200);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function confetti() {
    const box = $('#confetti');
    box.innerHTML = '';
    const cols = ['#22d3ee', '#7c5cff', '#ff4fa3', '#fbbf24', '#4ade80'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = 2 + Math.random() * 2 + 's';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(c);
    }
    setTimeout(() => (box.innerHTML = ''), 5000);
  }

  // ───── Бусад үйлдлүүд ─────
  $('#play-btn').addEventListener('click', startGame);
  $('#again').addEventListener('click', startGame);
  $('#quit').addEventListener('click', () => {
    if (!confirm('Тоглолтоос гарах уу? Оноо хадгалагдахгүй.')) return;
    if (state) cancelAnimationFrame(state.raf);
    state = null;
    Sound.stopMusic();
    show('home');
  });
  $('#options').addEventListener('click', (e) => {
    const b = e.target.closest('.opt');
    if (b && !b.disabled) answer(Number(b.dataset.i));
  });
  document.addEventListener('keydown', (e) => {
    const inInput = e.target.tagName === 'INPUT';
    if (!inInput && (e.ctrlKey || e.metaKey) && ['c', 'u', 's', 'p', 'a'].includes(e.key.toLowerCase())) e.preventDefault();
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) e.preventDefault();
    if (!state || !state.active || inInput) return;
    const k = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 }[e.key.toLowerCase()];
    if (k !== undefined && !e.ctrlKey && !e.metaKey) answer(k);
  });
  ['contextmenu', 'copy', 'cut', 'dragstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }));
  // Давхар товшилтоор томрохоос сэргийлнэ (iOS)
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouch < 350 && e.target.tagName !== 'INPUT') e.preventDefault();
    lastTouch = now;
  }, { passive: false });
  window.addEventListener('resize', () => { if (state && state.q) paintQuestion(); });

  const sb = $('#sound-btn');
  sb.textContent = Sound.on ? '🔊' : '🔇';
  sb.addEventListener('click', () => { sb.textContent = Sound.toggle() ? '🔊' : '🔇'; Sound.click(); });

  // Лого: logo.webp байхгүй бол "?" тэмдэг харуулна
  const logo = $('#logo-img');
  const logoFail = () => { logo.hidden = true; $('.logo-fallback').hidden = false; };
  logo.addEventListener('error', logoFail);
  if (logo.complete && !logo.naturalWidth) logoFail();
  if (CFG.SCHOOL_NAME) { const sn = $('#school-name'); sn.textContent = CFG.SCHOOL_NAME; sn.hidden = false; }

  if (!configured) toast('config.js дотор Supabase-ийн URL болон түлхүүрээ оруулна уу.', true);
  renderBest();
  loadMeta();
  loadLeaderboard();
  setInterval(() => { if (!state && !document.hidden && ($('#home').classList.contains('active') || $('#leaderboard').classList.contains('active'))) loadLeaderboard(); }, 30000);
})();
