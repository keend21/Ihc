/* =========================================================
   FORJA — Panel principal: mapa + filtros, actividad, perfil
   ========================================================= */
(function () {
  'use strict';
  const F = window.Forja, G = window.GymData, M = window.MapView, D = F.date;
  let user = F.Auth.current();
  if (!user) { location.replace('login.html'); return; }
  if (!user.level) { location.replace('examen.html'); return; }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmtDist = d => d < 1000 ? d + ' m' : (d / 1000).toFixed(1).replace('.0', '') + ' km';
  const walkMin = d => Math.max(1, Math.round(d / 80));
  const lastExam = () => user.exams[user.exams.length - 1];
  const weight = () => (lastExam() && lastExam().data.weight) || 70;

  /* =================== Cabecera =================== */
  function header() {
    user = F.Auth.current();
    const lv = F.levelInfo(user.level);
    $('#userName').textContent = user.name.split(' ')[0];
    $('#userAvatar').textContent = F.initials(user.name);
    const b = $('#userLevel'); b.textContent = lv.name; b.style.setProperty('--lv', lv.color);
  }

  /* =================== Pestañas =================== */
  let mapReady = false;
  function showTab(name) {
    if (!['mapa', 'actividad', 'perfil'].includes(name)) name = 'mapa';
    $$('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + name));
    $$('.top-tabs [data-tab], .bottomnav [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    if (name === 'mapa') requestAnimationFrame(() => {
      if (!mapReady) { M.init($('#map'), $('#mapWrap'), openGym); mapReady = true; applyFilters(); }
      else M.resize();
    });
    if (name === 'actividad') renderActivity();
    if (name === 'perfil') renderProfile();
    if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    window.scrollTo(0, 0);
  }
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* =================== Filtros =================== */
  const st = { q: '', types: new Set(), maxDist: 3000, maxPrice: 300, minRating: 0, openNow: false, amen: new Set(), sort: 'dist' };
  let selectedId = null;

  $('#typeChips').innerHTML = Object.entries(G.TYPES).map(([k, t]) =>
    `<button class="chip" data-t="${k}"><span class="dot" style="background:${t.color}"></span>${t.name}</button>`).join('');
  $('#amenGrid').innerHTML = Object.entries(G.AMEN).map(([k, n]) =>
    `<label><input type="checkbox" value="${k}">${n}</label>`).join('');

  $('#typeChips').addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    const t = c.dataset.t; st.types.has(t) ? st.types.delete(t) : st.types.add(t);
    c.classList.toggle('active'); applyFilters();
  });
  $('#amenGrid').addEventListener('change', e => { const v = e.target.value; e.target.checked ? st.amen.add(v) : st.amen.delete(v); applyFilters(); });
  $('#q').addEventListener('input', e => { st.q = e.target.value; applyFilters(); });
  $('#dist').addEventListener('input', e => { st.maxDist = +e.target.value; applyFilters(); });
  $('#price').addEventListener('input', e => { st.maxPrice = +e.target.value; applyFilters(); });
  $('#rating').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#rating button').forEach(x => x.classList.toggle('active', x === b)); st.minRating = +b.dataset.v; applyFilters();
  });
  $('#openNow').addEventListener('click', e => { st.openNow = !st.openNow; e.currentTarget.classList.toggle('on', st.openNow); applyFilters(); });
  $('#sort').addEventListener('change', e => { st.sort = e.target.value; applyFilters(); });
  $('#filterToggle').addEventListener('click', () => $('#filters').classList.toggle('closed'));
  if (window.innerWidth <= 900) $('#filters').classList.add('closed');
  $('#resetF').addEventListener('click', () => {
    Object.assign(st, { q: '', maxDist: 3000, maxPrice: 300, minRating: 0, openNow: false }); st.types.clear(); st.amen.clear();
    $('#q').value = ''; $('#dist').value = 3000; $('#price').value = 300; $('#openNow').classList.remove('on');
    $$('#typeChips .chip').forEach(c => c.classList.remove('active'));
    $$('#amenGrid input').forEach(i => { i.checked = false; });
    $$('#rating button').forEach((x, i) => x.classList.toggle('active', i === 0));
    applyFilters();
  });

  function applyFilters() {
    $('#distOut').textContent = st.maxDist >= 3000 ? 'Sin límite' : 'hasta ' + fmtDist(st.maxDist);
    $('#priceOut').textContent = st.maxPrice >= 300 ? 'Sin límite' : 'hasta S/ ' + st.maxPrice;
    const q = st.q.trim().toLowerCase();
    let list = G.list.filter(g => {
      if (q && !(g.name.toLowerCase().includes(q) || g.addr.toLowerCase().includes(q) || g.tags.some(t => G.TYPES[t].name.toLowerCase().includes(q)))) return false;
      if (st.types.size && !g.tags.some(t => st.types.has(t))) return false;
      if (st.maxDist < 3000 && g.dist > st.maxDist) return false;
      if (g.price > st.maxPrice) return false;
      if (g.rating < st.minRating) return false;
      if (st.openNow && !G.isOpen(g)) return false;
      for (const a of st.amen) if (!g.amen.includes(a)) return false;
      return true;
    });
    const sorters = { dist: (a, b) => a.dist - b.dist, rating: (a, b) => b.rating - a.rating || a.dist - b.dist, price: (a, b) => a.price - b.price || a.dist - b.dist };
    list.sort(sorters[st.sort]);

    const nf = st.types.size + st.amen.size + (st.maxDist < 3000) + (st.maxPrice < 300) + (st.minRating > 0) + st.openNow;
    $('#fCount').textContent = nf ? nf : '';
    $('#resCount').textContent = list.length + (list.length === 1 ? ' gimnasio' : ' gimnasios') + ' cerca de ti';

    $('#gymList').innerHTML = list.length ? list.map(g => {
      const t = G.TYPES[g.type], open = G.isOpen(g);
      return `<article class="gym ${g.id === selectedId ? 'sel' : ''}" data-id="${g.id}">
        <div class="gym-ic" style="background:${t.color}">${t.ic}</div>
        <div>
          <h4>${F.esc(g.name)}</h4>
          <div class="meta"><span class="stars">★ ${g.rating.toFixed(1)}</span><span>(${g.reviews})</span><span>${g.tags.map(x => G.TYPES[x].name).join(' · ')}</span></div>
          <div class="meta" style="margin-top:3px"><span>${fmtDist(g.dist)} · ${walkMin(g.dist)} min a pie</span><span class="${open ? 'open' : 'closed-t'}">${g.h24 ? '24 h' : open ? 'Abierto' : 'Cerrado'}</span></div>
        </div>
        <div class="price">S/ ${g.price}<small>/mes</small></div>
      </article>`;
    }).join('') : `<div class="empty">No hay gimnasios con estos filtros.<br><button class="btn btn-ghost btn-sm" style="margin-top:12px" onclick="document.getElementById('resetF').click()">Limpiar filtros</button></div>`;

    if (mapReady) M.setVisible(new Set(list.map(g => g.id)));
    if (selectedId && !list.some(g => g.id === selectedId)) closeDetail();
  }
  $('#gymList').addEventListener('click', e => { const c = e.target.closest('.gym'); if (c) openGym(+c.dataset.id, 'list'); });

  /* =================== Ficha del gimnasio =================== */
  function openGym(id, from) {
    const g = G.list.find(x => x.id === id); if (!g) return;
    selectedId = id; M.select(id); M.clearRoute(); M.focus(g);
    $$('.gym').forEach(c => c.classList.toggle('sel', +c.dataset.id === id));
    if (from === 'map') { const c = $(`.gym[data-id="${id}"]`); if (c && window.innerWidth > 900) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (from === 'list' && window.innerWidth <= 900) window.scrollTo({ top: 0, behavior: 'smooth' });
    const open = G.isOpen(g);
    const d = $('#detail');
    d.innerHTML = `
      <button class="close" aria-label="Cerrar">✕</button>
      <div class="chips d-tags" style="margin-bottom:10px">${g.tags.map(t => `<span class="chip" style="padding:4px 10px;font-size:11.5px"><span class="dot" style="background:${G.TYPES[t].color}"></span>${G.TYPES[t].name}</span>`).join('')}</div>
      <h3>${F.esc(g.name)}</h3>
      <p class="addr">${g.addr}, Santiago de Surco</p>
      <p style="font-size:13.5px;margin-bottom:12px"><span style="color:#ffc83d;font-weight:800">★ ${g.rating.toFixed(1)}</span> <span class="muted">(${g.reviews} reseñas)</span> · <span class="${open ? 'open' : 'closed-t'}">${G.hoursText(g)}</span></p>
      <div class="d-stats">
        <div><b>S/ ${g.price}</b><small>por mes</small></div>
        <div><b>${fmtDist(g.dist)}</b><small>de ti</small></div>
        <div><b>${walkMin(g.dist)} min</b><small>a pie</small></div>
      </div>
      <div class="chips d-amen">${g.amen.map(a => `<span class="chip" style="padding:4px 10px;font-size:11.5px">${G.AMEN[a]}</span>`).join('')}</div>
      <div class="route-info" id="routeInfo" hidden>
        <span>🚶 ${walkMin(g.dist)} min</span><span>🚲 ${Math.max(1, Math.round(g.dist / 250))} min</span><span>🚗 ${Math.max(2, Math.round(g.dist / 400) + 2)} min</span>
      </div>
      <div class="d-actions">
        <button class="btn btn-primary btn-sm" id="btnRoute">Cómo llegar</button>
        <button class="btn btn-ghost btn-sm" id="btnCheck">Registrar visita</button>
      </div>`;
    d.classList.add('show');
    d.querySelector('.close').onclick = closeDetail;
    $('#btnRoute').onclick = () => { M.route(g); $('#routeInfo').hidden = false; $('#btnRoute').textContent = 'Ruta trazada ✓'; };
    $('#btnCheck').onclick = () => checkIn(g);
  }
  function closeDetail() {
    selectedId = null; M.select(null); M.clearRoute();
    $('#detail').classList.remove('show');
    $$('.gym.sel').forEach(c => c.classList.remove('sel'));
  }
  function checkIn(g) {
    const today = D.today();
    const note = 'Visita a ' + g.name;
    if (F.Activity.all().some(a => a.date === today && a.note === note)) { F.toast('Ya registraste tu visita de hoy a este gimnasio'); return; }
    const type = G.TYPES[g.type].workout;
    const a = { date: today, type, minutes: 60, intensity: 'media', kcal: F.kcal(type, 60, 'media', weight()), note };
    F.Activity.add(a);
    F.toast(`Visita registrada · +${F.xpOf(a)} XP`);
  }

  /* =================== Actividad =================== */
  function bars(data) {
    const W = 420, H = 210, pb = 30, pt = 24, pl = 48, max = Math.max(60, ...data.map(d => d.v)) * 1.1, bw = (W - pl - 6) / data.length;
    let s = `<svg viewBox="0 0 ${W} ${H}">`;
    [.5, 1].forEach(f => { const y = H - pb - (H - pb - pt) * f; s += `<line x1="${pl}" x2="${W - 6}" y1="${y}" y2="${y}" stroke="#232a25" stroke-dasharray="3 5"/><text x="${pl - 8}" y="${y + 4}" font-size="10" fill="#5f6b62" text-anchor="end" font-family="Inter">${Math.round(max * f)} min</text>`; });
    data.forEach((d, i) => {
      const h = Math.max(d.v ? 4 : 0, (d.v / max) * (H - pb - pt)), x = pl + i * bw + bw * .2, w = bw * .6, y = H - pb - h;
      s += `<rect x="${x}" y="${H - pb - 4}" width="${w}" height="4" rx="2" fill="#1f2521"/>`;
      if (d.v) s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${d.hi ? '#c6f432' : '#3d4a40'}"/><text x="${x + w / 2}" y="${y - 7}" font-size="11.5" font-weight="700" fill="${d.hi ? '#c6f432' : '#b9c4bb'}" text-anchor="middle" font-family="Inter">${d.v}</text>`;
      s += `<text x="${x + w / 2}" y="${H - 9}" font-size="11.5" fill="${d.hi ? '#eef3ef' : '#7d887f'}" font-weight="${d.hi ? 700 : 500}" text-anchor="middle" font-family="Inter">${d.l}</text>`;
    });
    return s + '</svg>';
  }
  function line(data) {
    const W = 420, H = 210, pb = 30, pt = 26, px = 22, max = Math.max(120, ...data.map(d => d.v)) * 1.15;
    const xs = i => px + i * (W - 2 * px) / (data.length - 1), ys = v => H - pb - (v / max) * (H - pb - pt);
    const p = data.map((d, i) => [xs(i), ys(d.v)]);
    let s = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c6f432" stop-opacity=".32"/><stop offset="1" stop-color="#c6f432" stop-opacity="0"/></linearGradient></defs>`;
    [.5, 1].forEach(f => { const y = ys(max * f); s += `<line x1="10" x2="${W - 10}" y1="${y}" y2="${y}" stroke="#232a25" stroke-dasharray="3 5"/>`; });
    s += `<path d="M${p[0][0]} ${H - pb} ${p.map(q => 'L' + q[0] + ' ' + q[1]).join(' ')} L${p[p.length - 1][0]} ${H - pb}Z" fill="url(#lg)"/>`;
    s += `<polyline points="${p.map(q => q.join(',')).join(' ')}" fill="none" stroke="#c6f432" stroke-width="2.5" stroke-linejoin="round"/>`;
    p.forEach((q, i) => {
      const last = i === p.length - 1;
      s += `<circle cx="${q[0]}" cy="${q[1]}" r="${last ? 5.5 : 3.5}" fill="${last ? '#c6f432' : '#151916'}" stroke="#c6f432" stroke-width="2"/>`;
      if (data[i].v && (last || i % 2 === 1)) s += `<text x="${q[0]}" y="${q[1] - 10}" font-size="11" font-weight="700" fill="#b9c4bb" text-anchor="middle" font-family="Inter">${data[i].v}</text>`;
      s += `<text x="${q[0]}" y="${H - 9}" font-size="10.5" fill="${last ? '#eef3ef' : '#7d887f'}" text-anchor="middle" font-family="Inter">${data[i].l}</text>`;
    });
    return s + '</svg>';
  }

  function renderActivity() {
    user = F.Auth.current();
    const acts = F.Activity.all();
    const now = new Date(), today = D.today();
    const ws = D.weekStart(now), wsS = D.dstr(ws);
    const lws = D.dstr(D.addDays(ws, -7)), lwe = D.dstr(D.addDays(ws, -1));
    const inRange = (a, b) => acts.filter(x => x.date >= a && x.date <= b);
    const tw = inRange(wsS, today), lw = inRange(lws, lwe);
    const sum = (l, k) => l.reduce((s, a) => s + (a[k] || 0), 0);
    const twMin = sum(tw, 'minutes'), lwMin = sum(lw, 'minutes'), twK = sum(tw, 'kcal'), lwK = sum(lw, 'kcal');
    const days = new Set(acts.map(a => a.date));
    let streak = 0, d = new Date(); if (!days.has(today)) d = D.addDays(d, -1);
    while (days.has(D.dstr(d))) { streak++; d = D.addDays(d, -1); }
    const delta = (a, b) => !b ? '<span class="sub">sin datos la semana pasada</span>' :
      `<span class="sub"><span class="${a >= b ? 'up' : 'down'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / b * 100))}%</span> vs semana pasada</span>`;
    const goal = user.weeklyGoal || 4, sessions = new Set(tw.map(a => a.date)).size;

    $('#weekLbl').textContent = 'Semana del ' + ws.getDate() + ' ' + D.MESES[ws.getMonth()];
    $('#kpis').innerHTML = `
      <div class="kpi"><small>Días entrenados (semana)</small><b>${sessions}<span style="font-size:24px;color:var(--muted)"> / ${goal}</span></b><span class="sub">${tw.length} sesiones registradas</span></div>
      <div class="kpi"><small>Minutos (semana)</small><b>${twMin}</b>${delta(twMin, lwMin)}</div>
      <div class="kpi"><small>Calorías estimadas (semana)</small><b>${twK.toLocaleString('es-PE')}</b>${delta(twK, lwK)}</div>
      <div class="kpi"><small>Racha actual</small><b>${streak} ${streak === 1 ? 'día' : 'días'}</b><span class="sub">${acts.length} entrenamientos en total</span></div>`;

    // Progreso de nivel
    const lv = F.levelInfo(user.level), p = F.progress(user, acts), li = F.LEVELS.findIndex(l => l.id === user.level);
    const lb = $('#lvBadge'); lb.textContent = lv.name; lb.style.setProperty('--lv', lv.color);
    $('#lvProgress').innerHTML = !p.next ? `
      <b class="display" style="font-size:52px">Nivel máximo</b>
      <div class="lvl-track" style="--lv:${lv.color}"><i style="width:100%"></i></div>
      <p class="muted" style="font-size:13.5px">Llevas ${p.xp} XP desde tu última evaluación. Mantén tu rendimiento y re-evalúate cada 2–3 meses.</p>` : `
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
        <b class="display" style="font-size:56px">${p.pct}%</b>
        <span class="muted" style="font-weight:600">${p.xp.toLocaleString('es-PE')} / ${p.need.toLocaleString('es-PE')} XP</span>
      </div>
      <div class="lvl-track" style="--lv:${lv.color}"><i style="width:${p.pct}%"></i></div>
      <p class="muted" style="font-size:13.5px">${p.pct >= 100
        ? `¡Completaste tu barra! Ya puedes re-evaluarte para subir a <b style="color:var(--text)">${p.next.name}</b>.`
        : `Te faltan <b style="color:var(--text)">${(p.need - p.xp).toLocaleString('es-PE')} XP</b> (≈ ${Math.ceil((p.need - p.xp) / 50)} entrenamientos de 50 min) para re-evaluarte y subir a <b style="color:var(--text)">${p.next.name}</b>.`}</p>
      ${p.pct >= 100 ? '<a href="examen.html?repetir=1" class="btn btn-primary btn-sm" style="margin-top:12px">Re-evaluarme ahora →</a>' : ''}
      <div class="lvl-steps">${F.LEVELS.map((l, i) => `<span class="${i <= li ? 'on' : ''}">${i < li ? '✓ ' : i === li ? '● ' : ''}${l.name}</span>`).join('')}</div>`;

    // Meta semanal
    const wd = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    $('#goal').innerHTML = `<div class="ring-wrap">
        ${F.ringSVG(Math.round(sessions / goal * 100), sessions >= goal ? '#c6f432' : '#4cc3ff', sessions + '/' + goal, 'días')}
        <div>
          <p style="font-weight:700;font-size:15px">${sessions >= goal ? '¡Meta cumplida esta semana! 🔥' : `Te ${goal - sessions === 1 ? 'falta 1 día' : 'faltan ' + (goal - sessions) + ' días'} para tu meta`}</p>
          <div style="display:flex;gap:6px;margin-top:12px">${wd.map((l, i) => { const ds = D.dstr(D.addDays(ws, i)), on = days.has(ds), fut = ds > today;
            return `<span title="${ds}" style="width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-size:12px;font-weight:700;${on ? 'background:#c6f432;color:#0b0d0c' : fut ? 'border:1px dashed #323b34;color:#5f6b62' : 'background:#1b201c;color:#8d998f'}">${l}</span>`; }).join('')}</div>
          <div class="goal-ctrl"><button id="gMinus">−</button><span style="font-size:13px" class="muted">Meta: <b style="color:var(--text)">${goal}</b> días/semana</span><button id="gPlus">+</button></div>
        </div></div>`;
    $('#gMinus').onclick = () => { F.Auth.update({ weeklyGoal: Math.max(1, goal - 1) }); renderActivity(); };
    $('#gPlus').onclick = () => { F.Auth.update({ weeklyGoal: Math.min(7, goal + 1) }); renderActivity(); };

    // Gráficos
    const dn = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    const last7 = []; for (let i = 6; i >= 0; i--) { const dd = D.addDays(now, -i), ds = D.dstr(dd); last7.push({ l: i === 0 ? 'Hoy' : dn[dd.getDay()], v: sum(acts.filter(a => a.date === ds), 'minutes'), hi: i === 0 }); }
    $('#chart7').innerHTML = bars(last7);
    const w8 = []; for (let i = 7; i >= 0; i--) { const s0 = D.addDays(ws, -7 * i), s1 = D.addDays(s0, 6); w8.push({ l: i === 0 ? 'Esta' : s0.getDate() + '/' + (s0.getMonth() + 1), v: sum(inRange(D.dstr(s0), D.dstr(s1)), 'minutes') }); }
    $('#chart8').innerHTML = line(w8);

    // Historial
    const sorted = acts.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1));
    $('#histSub').textContent = acts.length ? `${acts.length} registros · ${sum(acts, 'minutes').toLocaleString('es-PE')} min en total` : 'Aún no registras entrenamientos';
    $('#hist').innerHTML = sorted.length ? sorted.map(a => `
      <div class="hist-item">
        <div class="ic">${(F.WORKOUTS[a.type] || F.WORKOUTS.Otro).ic}</div>
        <div><b>${a.type}${a.note ? ' · <span style="font-weight:500;color:var(--muted)">' + F.esc(a.note) + '</span>' : ''}</b>
          <small>${D.fmtShort(a.date)} · ${a.minutes} min · ${F.INTENSITY[a.intensity].name} · ${a.kcal} kcal</small></div>
        <span class="xp">+${F.xpOf(a)} XP</span>
        <button class="del" data-del="${a.id}" title="Eliminar">✕</button>
      </div>`).join('') : `<div class="empty">Registra tu primer entrenamiento para empezar a ver tu avance real.</div>`;

    // Evolución del examen
    const ex = user.exams || [];
    const first = ex[0], last = ex[ex.length - 1];
    const fmtVal = (t, e) => t.id === 'flex' ? ((e.data.flex > 0 ? '+' : '') + e.data.flex + ' cm') : e.data[t.id] + ' ' + t.unit;
    $('#evoSub').textContent = ex.length > 1 ? `${ex.length} evaluaciones · primera el ${D.fmtDate(first.date)}` : `Evaluación inicial del ${D.fmtDate(first.date)}`;
    $('#evo').innerHTML = `<div class="grid-2" style="margin:0;align-items:center">
      <table class="cmp"><thead><tr><th>Prueba</th><th>${ex.length > 1 ? 'Inicial' : 'Resultado'}</th>${ex.length > 1 ? '<th>Última</th><th>Cambio</th>' : '<th>Puntaje</th>'}</tr></thead><tbody>
      ${F.TESTS.map(t => {
        if (ex.length < 2) return `<tr><td>${t.name}</td><td>${fmtVal(t, first)}</td><td>${first.scores[t.id]}/5</td></tr>`;
        const a = first.data[t.id], b = last.data[t.id], diff = b - a, good = t.better === 'high' ? diff > 0 : diff < 0;
        return `<tr><td>${t.name}</td><td>${fmtVal(t, first)}</td><td>${fmtVal(t, last)}</td><td class="${diff === 0 ? '' : good ? 'd-up' : 'd-down'}">${diff === 0 ? '=' : (diff > 0 ? '+' : '') + diff + ' ' + t.unit}</td></tr>`;
      }).join('')}
      <tr><td><b>Nivel</b></td><td><b>${F.levelInfo(first.level).name}</b></td>${ex.length > 1 ? `<td><b>${F.levelInfo(last.level).name}</b></td><td></td>` : `<td><b>${first.total}/25</b></td>`}</tr>
      </tbody></table>
      <div style="max-width:300px;margin:0 auto">${F.radarSVG(F.TESTS.map(t => last.scores[t.id]), F.TESTS.map(t => t.name), 300, ex.length > 1 ? F.TESTS.map(t => first.scores[t.id]) : null)}
      ${ex.length > 1 ? '<p class="muted" style="font-size:12px;text-align:center">Verde: última · Azul punteado: inicial</p>' : '<p class="muted" style="font-size:12px;text-align:center">Re-evalúate al completar tu barra de nivel para ver tu mejora.</p>'}</div>
    </div>`;
  }

  $('#hist').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!confirm('¿Eliminar este entrenamiento?')) return;
    F.Activity.remove(b.dataset.del); renderActivity(); F.toast('Entrenamiento eliminado');
  });

  /* ---- Formulario de registro ---- */
  $('#lType').innerHTML = Object.keys(F.WORKOUTS).map(k => `<option>${k}</option>`).join('');
  const lDate = $('#lDate'); lDate.value = D.today(); lDate.max = D.today();
  const lInt = () => ($('#lInt .active') || {}).dataset.v || 'media';
  $('#lInt').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#lInt button').forEach(x => x.classList.toggle('active', x === b)); est(); });
  function est() {
    const m = +$('#lMin').value || 0;
    $('#lEst').innerHTML = m ? `≈ <b style="color:var(--text)">${F.kcal($('#lType').value, m, lInt(), weight())} kcal</b> · <b class="accent">+${F.xpOf({ minutes: m, intensity: lInt() })} XP</b>` : '';
  }
  ['#lMin', '#lType'].forEach(s => $(s).addEventListener('input', est)); est();
  $('#logForm').addEventListener('submit', e => {
    e.preventDefault();
    const minutes = Math.round(+$('#lMin').value), date = lDate.value, type = $('#lType').value, intensity = lInt();
    if (!minutes || minutes < 5 || minutes > 300) return F.toast('La duración debe estar entre 5 y 300 minutos', true);
    if (!date || date > D.today()) return F.toast('Elige una fecha válida (no futura)', true);
    const a = F.Activity.add({ date, type, minutes, intensity, kcal: F.kcal(type, minutes, intensity, weight()), note: $('#lNote').value.trim() });
    $('#lNote').value = '';
    F.toast(`¡Guardado! +${F.xpOf(a)} XP`);
    renderActivity();
  });
  $('#goLog').addEventListener('click', e => { e.preventDefault(); $('#registrar').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => $('#lMin').focus(), 400); });

  /* =================== Perfil =================== */
  function renderProfile() {
    user = F.Auth.current();
    const e = lastExam(), lv = F.levelInfo(user.level), acts = F.Activity.all(), b = F.bmi(e.data.weight, e.data.height);
    $('#pAvatar').textContent = F.initials(user.name);
    $('#pName').textContent = user.name;
    $('#pEmail').textContent = user.email;
    const pl = $('#pLevel'); pl.textContent = 'Nivel ' + lv.name; pl.style.setProperty('--lv', lv.color);
    $('#pInfo').innerHTML = [
      ['Edad', e.data.age + ' años'], ['Peso', e.data.weight + ' kg'], ['Estatura', e.data.height + ' cm'], ['IMC', b ? b.toFixed(1) + ' · ' + F.bmiLabel(b) : '—'],
      ['Miembro desde', D.fmtDate(user.created)], ['Evaluaciones', user.exams.length], ['Entrenamientos', acts.length], ['XP total', acts.reduce((s, a) => s + F.xpOf(a), 0).toLocaleString('es-PE')]
    ].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
    $('#pExamDate').textContent = 'Realizada el ' + D.fmtDate(e.date) + ' · puntaje ' + e.total + '/25';
    $('#pScores').innerHTML = F.TESTS.map(t => `<div class="score-row"><span>${t.name}<br><small class="muted">${t.id === 'flex' ? ((e.data.flex > 0 ? '+' : '') + e.data.flex + ' cm') : e.data[t.id] + ' ' + t.unit}</small></span>
      <div class="score-bar"><i style="width:${e.scores[t.id] * 20}%"></i></div><b style="text-align:right">${e.scores[t.id]}/5</b></div>`).join('');
    $('#pRadar').innerHTML = F.radarSVG(F.TESTS.map(t => e.scores[t.id]), F.TESTS.map(t => t.name), 320);
  }
  $('#logout').onclick = () => { F.Auth.logout(); location.href = 'index.html'; };
  $('#wipe').onclick = () => { if (confirm('Se borrarán todos tus entrenamientos registrados. ¿Continuar?')) { F.Activity.clear(); F.toast('Actividad borrada'); renderProfile(); } };

  /* =================== Inicio =================== */
  header();
  showTab(location.hash.slice(1) || 'mapa');
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
})();
