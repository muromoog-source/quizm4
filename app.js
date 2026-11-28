(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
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

  let meta = null;
  let state = null; // идэвхтэй тоглолт
  let lastMode = null;

  // ───── API ─────
  // Supabase RPC дуудлага (config.js доторх SUPABASE_URL, SUPABASE_KEY)
  const CFG = window.SORIL_CONFIG || {};
  const configured = CFG.SUPABASE_URL && CFG.SUPABASE_KEY && !CFG.SUPABASE_URL.includes('YOUR-');
  async function rpc(fn, args = {}) {
    if (!configured) throw new Error('config.js дотор Supabase-ийн URL болон түлхүүрээ оруулна уу.');
    const headers = { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY };
    if (!CFG.SUPABASE_KEY.startsWith('sb_')) headers.Authorization = 'Bearer ' + CFG.SUPABASE_KEY;
    const res = await fetch(CFG.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error((data && data.message) || 'Алдаа гарлаа'), { status: res.status });
    return data;
  }
  function decode(b64, keyB64) {
    const key = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= key[i % key.length];
    return new TextDecoder().decode(bytes);
  }

  // ───── Дэлгэц ─────
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }
  let toastT;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.className = 'toast'), 2600);
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ───── Canvas дээр текст зурах (хуулах боломжгүй) ─────
  function drawText(canvas, text, { size = 28, min = 14, weight = 800, color = '#f3f1ff', align = 'center', noise = false } = {}) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (noise) {
      // OCR-д саад болох бүдэг шугам, цэгүүд
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = `rgba(${150 + Math.random() * 100},${120 + Math.random() * 100},255,${0.05 + Math.random() * 0.06})`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
        ctx.stroke();
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
    }
    let fs = size, lines;
    const font = (s) => `${weight} ${s}px Nunito, system-ui, sans-serif`;
    while (true) {
      ctx.font = font(fs);
      lines = wrap(ctx, text, w - 8);
      const lh = fs * 1.28;
      if (lines.length * lh <= h - 4 || fs <= min) break;
      fs -= 1;
    }
    const lh = fs * 1.28;
    const total = lines.length * lh;
    let y = (h - total) / 2 + lh / 2;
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
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const word of words) {
      const t = cur ? cur + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = word; }
      else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // ───── Нүүр хуудас ─────
  async function loadMeta() {
    try {
      meta = await rpc('game_meta');
      $('#stat-total').textContent = meta.total;
      $('#stat-cats').textContent = meta.categories.length;
      $('#cat-grid').innerHTML = meta.categories.map((c) => {
        const [ic, col] = catStyle(c.name);
        return `<button class="cat-btn" style="--c:${col}" data-cat="${esc(c.name)}"><i>${ic}</i><span><b>${esc(c.name)}</b><small>${c.count} асуулт</small></span></button>`;
      }).join('');
    } catch (e) { toast(configured ? 'Сервертэй холбогдож чадсангүй' : e.message, true); }
  }
  async function loadLeaderboard() {
    try {
      const lb = await rpc('get_leaderboard');
      const me = (localStorage.getItem('quiz-name') || '').toLowerCase();
      $('#lb-empty').hidden = lb.length > 0;
      const medals = ['🥇', '🥈', '🥉'];
      const top = [lb[1], lb[0], lb[2]];
      $('#podium').innerHTML = lb.length ? top.map((e, i) => {
        const p = [2, 1, 3][i];
        return e ? `<div class="pod p${p}"><span class="medal">${medals[p - 1]}</span><span class="n" title="${esc(e.name)}">${esc(e.name)}</span><span class="s">${e.score.toLocaleString()}</span></div>` : '<div></div>';
      }).join('') : '';
      $('#lb-list').innerHTML = lb.slice(3).map((e) =>
        `<li class="${e.name.toLowerCase() === me ? 'me' : ''}"><span class="r">${e.rank}</span><span class="nm">${esc(e.name)}<small>${e.correct}/20 · ${(e.avgMs / 1000).toFixed(1)}с</small></span><span class="sc">${e.score.toLocaleString()}</span></li>`
      ).join('');
    } catch { /* чимээгүй */ }
  }

  // ───── Тоглолт ─────
  async function startGame(category) {
    const name = $('#name').value.trim();
    $('#start-error').textContent = '';
    if (!category && name.length < 2) { $('#start-error').textContent = 'Ранкд орохын тулд нэрээ (2-20 тэмдэгт) оруулна уу.'; $('#name').focus(); return; }
    if (name) localStorage.setItem('quiz-name', name);
    try {
      await document.fonts.load('800 28px Nunito');
      const s = await rpc('start_game', { p_name: name, p_category: category || null });
      lastMode = category || null;
      state = { id: s.sessionId, total: s.total, limit: s.timeLimit, ranked: s.ranked, active: false, locked: false, timer: null, blurredThisQ: false, streak: 0 };
      $('#score').textContent = '0';
      $('#streak').hidden = true;
      show('game');
      nextQuestion();
    } catch (e) {
      $('#start-error').textContent = e.message;
      toast(e.message, true);
    }
  }

  async function nextQuestion() {
    if (!state) return;
    let q;
    try { q = await rpc('next_question', { p_session: state.id }); }
    catch (e) { toast(e.message, true); return; }
    if (q.done) return finish();
    state.q = q;
    state.blurredThisQ = false;
    state.locked = false;
    const [ic, col] = catStyle(q.category);
    document.documentElement.style.setProperty('--cat', col);
    const pill = $('#cat-pill');
    pill.style.animation = 'none'; void pill.offsetWidth; pill.style.animation = '';
    $('#cat-icon').textContent = ic;
    $('#cat-name').textContent = q.category;
    $('#q-index').textContent = q.index;
    $('#q-total').textContent = q.total;
    $('#progress-bar').style.width = ((q.index - 1) / q.total) * 100 + '%';

    const text = decode(q.t, q.k);
    const opts = q.o.map((o) => decode(o, q.k));
    drawText($('#q-canvas'), text, { size: window.innerWidth < 560 ? 24 : 30, min: 15, noise: true });
    document.querySelectorAll('.opt').forEach((btn, i) => {
      btn.className = 'opt';
      btn.disabled = false;
      drawText(btn.querySelector('canvas'), opts[i], { size: 19, min: 12, weight: 700, align: 'left' });
    });
    state.start = performance.now();
    state.active = true;
    tick();
  }

  function tick() {
    cancelAnimationFrame(state.timer);
    const ring = $('#timer-ring'), num = $('#timer-num'), tm = $('#timer');
    const loop = () => {
      if (!state || !state.active) return;
      const left = Math.max(0, state.limit - (performance.now() - state.start));
      const frac = left / state.limit;
      ring.style.strokeDashoffset = String(119.4 * (1 - frac));
      num.textContent = Math.ceil(left / 1000);
      tm.classList.toggle('warn', frac < 0.5 && frac >= 0.25);
      tm.classList.toggle('danger', frac < 0.25);
      if (left <= 0) return answer(-1);
      state.timer = requestAnimationFrame(loop);
    };
    loop();
  }

  async function answer(choice) {
    if (!state || !state.active || state.locked) return;
    state.locked = true;
    state.active = false;
    cancelAnimationFrame(state.timer);
    document.querySelectorAll('.opt').forEach((b) => (b.disabled = true));
    let r;
    try { r = await rpc('submit_answer', { p_session: state.id, p_choice: choice }); }
    catch (e) { toast(e.message, true); setTimeout(nextQuestion, 1200); return; }
    reveal(choice, r.correctIndex, r.correct);
    $('#score').textContent = r.score.toLocaleString();
    state.streak = r.streak;
    const st = $('#streak');
    st.hidden = r.streak < 2;
    st.querySelector('b').textContent = '×' + r.streak;
    const fp = $('#float-points');
    fp.className = 'float-points';
    void fp.offsetWidth;
    if (r.correct) { fp.textContent = '+' + r.points; fp.style.color = '#4ade80'; }
    else { fp.textContent = r.reason === 'timeout' ? '⏱ Хугацаа дууслаа' : '✗'; fp.style.color = '#f87171'; }
    fp.classList.add('show');
    setTimeout(nextQuestion, r.correct ? 1100 : 1700);
  }

  function reveal(choice, correctIndex, correct) {
    document.querySelectorAll('.opt').forEach((b, i) => {
      if (i === correctIndex) b.classList.add('correct');
      else if (i === choice && !correct) b.classList.add('wrong');
      else b.classList.add('dim');
    });
  }

  // Өөр таб/апп руу шилжих = асуулт алдагдана (ChatGPT-ээс асуухаас сэргийлнэ)
  async function onLeave() {
    if (!state) return;
    $('#cover').hidden = false;
    if (!state.active || state.blurredThisQ) return;
    state.blurredThisQ = true;
    state.active = false;
    state.locked = true;
    cancelAnimationFrame(state.timer);
    try {
      const r = await rpc('report_blur', { p_session: state.id });
      if (r.forfeited) {
        document.querySelectorAll('.opt').forEach((b) => (b.disabled = true));
        reveal(-1, r.correctIndex, false);
        const warn = r.blurs > r.maxBlurs ? ' Энэ тоглолт ранкд орохгүй.' : ` (${r.blurs}/${r.maxBlurs})`;
        state.pendingToast = 'Цонхноос гарсан тул асуулт алдагдлаа.' + warn;
        state.resumeNext = true;
      }
    } catch { /* */ }
  }
  function onReturn() {
    if (!state) { $('#cover').hidden = true; return; }
    $('#cover').hidden = true;
    if (state.pendingToast) { toast(state.pendingToast, true); state.pendingToast = null; }
    if (state.resumeNext) { state.resumeNext = false; setTimeout(nextQuestion, 1500); }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? onLeave() : onReturn()));
  window.addEventListener('blur', onLeave);
  window.addEventListener('focus', onReturn);

  async function finish() {
    const id = state.id;
    state = null;
    $('#progress-bar').style.width = '100%';
    let r;
    try { r = await rpc('finish_game', { p_session: id }); }
    catch (e) { toast(e.message, true); show('home'); return; }
    $('#res-mode').textContent = r.ranked ? 'Ранк тоглолт' : 'Дасгал · ' + (lastMode || '');
    animateNum($('#res-score'), r.score);
    $('#res-correct').textContent = `${r.correct}/${r.total}`;
    $('#res-avg').textContent = (r.avgMs / 1000).toFixed(1) + 'с';
    $('#res-streak').textContent = r.bestStreak;
    $('#res-rank').textContent = r.rank ? (r.rank <= 100 ? `🎉 Та Топ 100-д ${r.rank}-р байрт байна!` : `Таны байр: ${r.rank}`) : '';
    const note = $('#res-note');
    note.hidden = !r.note;
    note.textContent = r.note || '';
    show('result');
    if (r.rank && r.rank <= 100) confetti();
    loadLeaderboard();
  }

  function animateNum(el, to) {
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 1200);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function confetti() {
    const box = $('#confetti');
    box.innerHTML = '';
    const cols = ['#22d3ee', '#7c5cff', '#ff4fa3', '#fbbf24', '#4ade80'];
    for (let i = 0; i < 80; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(c);
    }
  }

  // ───── Үйл явдлууд ─────
  $('#start-form').addEventListener('submit', (e) => { e.preventDefault(); startGame(null); });
  $('#cat-grid').addEventListener('click', (e) => {
    const b = e.target.closest('.cat-btn');
    if (b) startGame(b.dataset.cat);
  });
  $('#options').addEventListener('click', (e) => {
    const b = e.target.closest('.opt');
    if (b && !b.disabled) answer(Number(b.dataset.i));
  });
  $('#quit').addEventListener('click', () => {
    if (!confirm('Тоглолтыг дуусгах уу? Оноо хадгалагдахгүй.')) return;
    if (state) cancelAnimationFrame(state.timer);
    state = null;
    show('home');
    loadLeaderboard();
  });
  $('#again').addEventListener('click', () => startGame(lastMode));
  $('#home-btn').addEventListener('click', () => { show('home'); loadLeaderboard(); });
  $('#lb-refresh').addEventListener('click', loadLeaderboard);

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName !== 'INPUT' && (e.ctrlKey || e.metaKey) && ['c', 'u', 's', 'p', 'a'].includes(e.key.toLowerCase())) e.preventDefault();
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) e.preventDefault();
    if (!state || !state.active) return;
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    const k = map[e.key.toLowerCase()];
    if (k !== undefined && !e.ctrlKey && !e.metaKey) answer(k);
  });
  ['contextmenu', 'copy', 'cut', 'dragstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }));
  window.addEventListener('resize', () => {
    if (!state || !state.q) return;
    const q = state.q;
    drawText($('#q-canvas'), decode(q.t, q.k), { size: window.innerWidth < 560 ? 24 : 30, min: 15, noise: true });
    document.querySelectorAll('.opt canvas').forEach((c, i) => drawText(c, decode(q.o[i], q.k), { size: 19, min: 12, weight: 700, align: 'left' }));
  });

  $('#name').value = localStorage.getItem('quiz-name') || '';
  loadMeta();
  loadLeaderboard();
  setInterval(() => { if (!state && $('#home').classList.contains('active')) loadLeaderboard(); }, 30000);
})();
