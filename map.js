/* =========================================================
   FORJA — Mapa vectorial simulado (SVG) con zoom, arrastre,
   pellizco táctil, pines, ubicación del usuario y rutas.
   ========================================================= */
window.MapView = (function () {
  'use strict';
  const F = window.Forja, G = window.GymData;
  const W = 2400, H = 2400, C = 100, U = G.USER;
  let svg, wrap, rect, onPick = () => {};
  let vb = { x: 0, y: 0, w: 1000, h: 700 };
  let pinEls = [], poiEls = [], userEl = null, routeL = null, selected = null, anim = 0;

  const coastX = y => 210 + 55 * Math.sin(y / 280) + 22 * Math.sin(y / 95 + 1.3);
  const isAv = k => k % 4 === 0;
  const hwV = i => (i * C === 1800 ? 17 : isAv(i) ? 13 : 7);   // media calzada vertical
  const hwH = j => (isAv(j) ? 13 : 7);                          // media calzada horizontal
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- Construcción del mapa ---------------- */
  function build() {
    const R = F.rng(7);
    const parkSet = new Set(Object.keys(G.PARKS)), big = new Set(G.BIG_PARK.cells);
    let s = '', blocks = '', bld = '', parks = '', labels = '';
    const lab = (x, y, t, o = {}) => `<text class="lbl ${o.cls || ''}" x="${x}" y="${y}" fill="${o.fill || '#7a6f52'}" text-anchor="middle"${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''} style="font-size:calc(${o.size || 12}px * var(--k,1));${o.style || ''}">${t}</text>`;

    s += `<rect x="-600" y="-600" width="${W + 1200}" height="${H + 1200}" fill="#f1efea"/>`;
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="#fdfcfa"/>`;

    // Manzanas, edificios y parques
    for (let i = 0; i < W / C; i++) for (let j = 0; j < H / C; j++) {
      const x0 = i * C, y0 = j * C, key = i + ',' + j;
      let x = x0 + hwV(i), y = y0 + hwH(j), w = C - hwV(i) - hwV(i + 1), h = C - hwH(j) - hwH(j + 1);
      const cx = coastX(y0 + 50) + 64;
      if (x0 + C <= cx + 18) continue;
      if (x < cx) { w -= cx - x; x = cx; }
      if (big.has(key)) continue;
      if (parkSet.has(key)) {
        parks += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#c9e7bd"/>`;
        parks += `<path d="M${x + 6} ${y + h * .3} Q${x + w / 2} ${y + h * .7} ${x + w - 6} ${y + h * .45}" fill="none" stroke="#e9e4cf" stroke-width="2.5"/>`;
        for (let k = 0; k < 7; k++) parks += `<circle cx="${x + 8 + R() * (w - 16)}" cy="${y + 8 + R() * (h - 16)}" r="${3 + R() * 4}" fill="#afd79d"/>`;
        labels += lab(x + w / 2, y + h / 2 + 4, G.PARKS[key], { cls: 'minor', size: 10, fill: '#4b7a3b' });
        continue;
      }
      blocks += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#efece6"/>`;
      const cols = R() < .5 ? 2 : 3, rows = R() < .5 ? 2 : 3, cw = (w - 4) / cols, ch = (h - 4) / rows;
      for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
        if (R() > .84) continue;
        const bw = (cw - 3) * (.72 + R() * .28), bh = (ch - 3) * (.72 + R() * .28);
        const bx = x + 2 + a * cw + 1.5 + (R() < .5 ? 0 : cw - 3 - bw), by = y + 2 + b * ch + 1.5 + (R() < .5 ? 0 : ch - 3 - bh);
        bld += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${R() < .12 ? '#ddd7ce' : '#e5e1d9'}" stroke="#d7d1c6" stroke-width=".8"/>`;
      }
    }
    // Parque central (4 manzanas)
    const bp = { x: 1300 + 7, y: 1300 + 7, w: 200 - 14, h: 200 - 14 };
    parks += `<rect x="${bp.x}" y="${bp.y}" width="${bp.w}" height="${bp.h}" rx="10" fill="#c3e4b5"/>`;
    parks += `<path d="M${bp.x} ${bp.y + 40} C1360 1360 1440 1330 ${bp.x + bp.w} ${bp.y + 60} M${bp.x + 30} ${bp.y + bp.h} C1370 1420 1430 1460 ${bp.x + bp.w - 20} ${bp.y} M1400 ${bp.y} L1400 ${bp.y + bp.h}" fill="none" stroke="#ebe6d1" stroke-width="3"/>`;
    parks += `<ellipse cx="1350" cy="1440" rx="28" ry="16" fill="#aad3f2" stroke="#97c4e6"/>`;
    for (let k = 0; k < 22; k++) parks += `<circle cx="${bp.x + 10 + R() * (bp.w - 20)}" cy="${bp.y + 10 + R() * (bp.h - 20)}" r="${3 + R() * 5}" fill="#a7d293"/>`;
    labels += lab(1400, 1396, G.BIG_PARK.name, { size: 12, fill: '#3f6f31', style: 'font-weight:700' });

    // Avenidas (dos pasadas: borde y relleno)
    let avB = '', avF = '';
    for (let k = 0; k <= W / C; k++) {
      const isHw = k * C === 1800;
      if (isAv(k) || isHw) {
        const w = hwV(k), fill = isHw ? '#fcd58a' : '#fff3c9', st = isHw ? '#e3a94f' : '#ead38a';
        avB += `<rect x="${k * C - w - 1}" y="-20" width="${2 * w + 2}" height="${H + 40}" fill="${st}"/>`;
        avF += `<rect x="${k * C - w}" y="-20" width="${2 * w}" height="${H + 40}" fill="${fill}"/>`;
        if (isHw) avF += `<line x1="${k * C}" y1="-20" x2="${k * C}" y2="${H + 20}" stroke="#fff" stroke-width="1.6" stroke-dasharray="14 12"/>`;
      }
      if (isAv(k)) {
        const w = hwH(k);
        avB += `<rect x="-20" y="${k * C - w - 1}" width="${W + 40}" height="${2 * w + 2}" fill="#ead38a"/>`;
        avF += `<rect x="-20" y="${k * C - w}" width="${W + 40}" height="${2 * w}" fill="#fff3c9"/>`;
      }
    }
    // Avenida diagonal
    const dA = [380, 2380], dB = [2380, 640];
    const diag = `<line x1="${dA[0]}" y1="${dA[1]}" x2="${dB[0]}" y2="${dB[1]}" stroke="#ead38a" stroke-width="24"/><line x1="${dA[0]}" y1="${dA[1]}" x2="${dB[0]}" y2="${dB[1]}" stroke="#fff3c9" stroke-width="21"/>`;
    const dAng = Math.atan2(dB[1] - dA[1], dB[0] - dA[0]) * 180 / Math.PI;

    // Costa: acantilado verde, playa, mar y malecón
    let pts = []; for (let y = -40; y <= H + 40; y += 20) pts.push([coastX(y), y]);
    const off = d => pts.map(p => (p[0] + d).toFixed(1) + ',' + p[1]).join(' ');
    let coast = `<polyline points="${off(36)}" fill="none" stroke="#cfe3b8" stroke-width="22"/>`;
    coast += `<polyline points="${off(12)}" fill="none" stroke="#f2e3b6" stroke-width="26"/>`;
    coast += `<path d="M-600 -40 ${pts.map(p => 'L' + p[0].toFixed(1) + ' ' + p[1]).join(' ')} L-600 ${H + 40} Z" fill="#a9d3f2"/>`;
    coast += `<polyline points="${off(-14)}" fill="none" stroke="#bfe0f7" stroke-width="3" opacity=".8"/>`;
    coast += `<polyline points="${off(54)}" fill="none" stroke="#ddd6c6" stroke-width="15" stroke-linejoin="round"/>`;
    coast += `<polyline points="${off(54)}" fill="none" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>`;

    // Etiquetas
    for (let k = 4; k <= 20; k += 4) {
      [350, 1050, 1750].forEach(y => { labels += lab(k * C + 4, y, G.vName(k), { rot: -90, cls: 'lbl-av', size: 12.5 }); });
      [650, 1450, 2150].forEach(x => { if (x > coastX(k * C) + 120) labels += lab(x, k * C + 4, G.hName(k), { cls: 'lbl-av', size: 12.5 }); });
    }
    [650, 1550, 2250].forEach(y => { labels += lab(1804, y, 'Vía Expresa Sur', { rot: -90, cls: 'lbl-av', size: 13, fill: '#8a5a12' }); });
    for (let i = 1; i < 24; i++) {
      if (isAv(i) || i === 18) continue;
      const y = 150 + ((i * 7) % 20) * 100;
      if (i * C > coastX(y) + 110) labels += lab(i * C + 3.5, y, G.vName(i), { rot: -90, cls: 'minor', size: 9.5, fill: '#9a9385' });
    }
    for (let j = 1; j < 24; j++) {
      if (isAv(j)) continue;
      const x = 450 + ((j * 5) % 18) * 100;
      if (x > coastX(j * C) + 130) labels += lab(x, j * C + 3.5, G.hName(j), { cls: 'minor', size: 9.5, fill: '#9a9385' });
    }
    const mx = (dA[0] + dB[0]) / 2, my = (dA[1] + dB[1]) / 2;
    const dl = Math.hypot(dB[0] - dA[0], dB[1] - dA[1]), ux = (dB[0] - dA[0]) / dl, uy = (dB[1] - dA[1]) / dl;
    [-690, 520].map(t => [mx + ux * t, my + uy * t]).forEach(([x, y]) => { labels += lab(x, y + 4, 'Av. Los Héroes', { rot: dAng, cls: 'lbl-av', size: 12.5 }); });
    labels += lab(95, 700, 'Océano Pacífico', { rot: -82, size: 20, fill: '#5f93c0', style: 'font-style:italic;letter-spacing:4px;font-weight:500' });
    labels += lab(105, 1850, 'Océano Pacífico', { rot: -82, size: 20, fill: '#5f93c0', style: 'font-style:italic;letter-spacing:4px;font-weight:500' });
    labels += lab(coastX(1500) + 58, 1500, 'Malecón Costa Verde', { rot: -80, cls: 'minor', size: 10, fill: '#8d8576' });
    labels += lab(1750, 560, 'SANTIAGO DE SURCO', { size: 26, fill: '#b9b2a2', style: 'letter-spacing:6px;font-weight:700' });
    labels += lab(700, 420, 'SURQUILLO', { size: 22, fill: '#bdb6a7', style: 'letter-spacing:6px;font-weight:700' });
    labels += lab(640, 2120, 'BARRANCO', { size: 22, fill: '#bdb6a7', style: 'letter-spacing:6px;font-weight:700' });

    // Lugares
    let pois = '';
    G.POIS.forEach((p, k) => {
      const st = G.POI_STYLE[p.t];
      pois += `<g class="poi" data-k="${k}"><circle r="8.5" fill="${st.c}" stroke="#fff" stroke-width="2"/>
        <text y="3.6" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" font-family="Inter,Arial">${st.g}</text>
        <text class="lbl poi-name" x="13" y="4" font-size="11" fill="${st.c}" style="font-weight:700">${p.n}</text></g>`;
    });

    s += blocks + bld + parks + avB + avF + diag + coast + labels;
    s += `<g id="routeL"></g>`;
    s += `<circle cx="${U.x}" cy="${U.y}" r="70" fill="rgba(26,115,232,.10)" stroke="rgba(26,115,232,.35)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`;
    s += `<g id="poiL">${pois}</g><g id="pinL"></g>`;
    s += `<g id="userL"><circle r="10" fill="#1a73e8" opacity=".35"><animate attributeName="r" values="10;30" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".45;0" dur="2s" repeatCount="indefinite"/></circle>
      <circle r="11" fill="#fff" filter="url(#sh)"/><circle r="7.5" fill="#1a73e8"/></g>`;
    s = `<defs><filter id="sh" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-opacity=".35"/></filter></defs>` + s;
    svg.innerHTML = s;

    routeL = svg.querySelector('#routeL');
    userEl = svg.querySelector('#userL');
    poiEls = [...svg.querySelectorAll('.poi')].map(el => ({ el, p: G.POIS[+el.dataset.k] }));

    // Pines de gimnasios
    const pinL = svg.querySelector('#pinL');
    pinL.innerHTML = G.list.map(g => {
      const t = G.TYPES[g.type];
      return `<g class="pin" data-id="${g.id}">
        <ellipse cx="0" cy="0" rx="7" ry="2.6" fill="rgba(0,0,0,.25)"/>
        <path d="M0 0C-4-10-16-16-16-29A16 16 0 1 1 16-29C16-16 4-10 0 0Z" fill="${t.color}" stroke="#fff" stroke-width="2.5" filter="url(#sh)"/>
        <circle cy="-29" r="9.5" fill="#fff"/>
        <text y="-25" font-size="12" font-weight="800" fill="${t.color}" text-anchor="middle" font-family="Inter,Arial">${t.ic}</text>
        <text class="lbl pin-label" y="16" font-size="11.5" fill="#26302a" text-anchor="middle" style="font-weight:700">${F.esc(g.name)}</text>
      </g>`;
    }).join('');
    pinEls = [...pinL.querySelectorAll('.pin')].map(el => { const g = G.list.find(x => x.id === +el.dataset.id); return { el, g }; });
  }

  /* ---------------- Vista ---------------- */
  const minW = 320, maxW = 2900;
  function clampPos() {
    const pad = 300;
    vb.x = W + 2 * pad < vb.w ? (W - vb.w) / 2 : clamp(vb.x, -pad, W + pad - vb.w);
    vb.y = H + 2 * pad < vb.h ? (H - vb.h) / 2 : clamp(vb.y, -pad, H + pad - vb.h);
  }
  function apply() {
    if (!rect || !rect.width) return;
    svg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
    const u = vb.w / rect.width;
    pinEls.forEach(({ el, g }) => el.setAttribute('transform', `translate(${g.x} ${g.y}) scale(${(u * (g.id === selected ? 1.3 : 1)).toFixed(3)})`));
    poiEls.forEach(({ el, p }) => el.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${(u * .95).toFixed(3)})`));
    userEl.setAttribute('transform', `translate(${U.x} ${U.y}) scale(${u.toFixed(3)})`);
    svg.style.setProperty('--k', Math.min(1, u * 1.15).toFixed(3));
    svg.classList.toggle('far', u > 1.45);
    svg.classList.toggle('vfar', u > 2.6);
    // Escala
    const nice = [20, 50, 100, 200, 500, 1000, 2000]; let m = nice[0];
    nice.forEach(n => { if (n / u <= 120) m = n; });
    document.getElementById('scaleBar').style.width = (m / u).toFixed(0) + 'px';
    document.getElementById('scaleTxt').textContent = m < 1000 ? m + ' m' : (m / 1000) + ' km';
  }
  function setCenter(cx, cy, w) {
    vb.w = clamp(w, minW, maxW); vb.h = vb.w * rect.height / rect.width;
    vb.x = cx - vb.w / 2; vb.y = cy - vb.h / 2; clampPos(); apply();
  }
  function flyTo(cx, cy, w, dur = 550) {
    cancelAnimationFrame(anim);
    const s = { cx: vb.x + vb.w / 2, cy: vb.y + vb.h / 2, w: vb.w }; w = clamp(w, minW, maxW);
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setCenter(s.cx + (cx - s.cx) * e, s.cy + (cy - s.cy) * e, s.w + (w - s.w) * e);
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function zoomAt(clientX, clientY, f) {
    rect = svg.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width, ry = (clientY - rect.top) / rect.height;
    const px = vb.x + rx * vb.w, py = vb.y + ry * vb.h;
    const nw = clamp(vb.w * f, minW, maxW), nh = nw * rect.height / rect.width;
    vb.x = px - rx * nw; vb.y = py - ry * nh; vb.w = nw; vb.h = nh; clampPos(); apply();
  }
  const zoomCenter = f => { rect = svg.getBoundingClientRect(); cancelAnimationFrame(anim); flyTo(vb.x + vb.w / 2, vb.y + vb.h / 2, vb.w * f, 250); };
  // Desplaza el centro hacia abajo cuando la ficha tapa la parte inferior del mapa
  const offsetY = () => (window.innerWidth <= 900 ? .22 : .08);

  /* ---------------- Interacción ---------------- */
  function bind() {
    const pts = new Map(); let moved = 0, downPin = null;
    svg.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancelAnimationFrame(anim);
      try { svg.setPointerCapture(e.pointerId); } catch (x) { }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = 0; downPin = e.target.closest('.pin'); }
      else downPin = null;
      rect = svg.getBoundingClientRect();
      wrap.classList.add('dragging');
    });
    svg.addEventListener('pointermove', e => {
      const prev = pts.get(e.pointerId); if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      if (pts.size === 1) {
        const dx = cur.x - prev.x, dy = cur.y - prev.y; moved += Math.abs(dx) + Math.abs(dy);
        vb.x -= dx * vb.w / rect.width; vb.y -= dy * vb.h / rect.height; clampPos(); apply();
      } else if (pts.size === 2) {
        const other = [...pts.entries()].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
        if (d0 > 0 && d1 > 0) zoomAt((cur.x + other.x) / 2, (cur.y + other.y) / 2, d0 / d1);
        moved += 10;
      }
      pts.set(e.pointerId, cur);
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0) {
        wrap.classList.remove('dragging');
        if (moved < 6 && downPin) onPick(+downPin.dataset.id, 'map');
        downPin = null;
      }
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(anim); zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0016))); }, { passive: false });
    svg.addEventListener('dblclick', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, .55); });

    document.getElementById('zIn').onclick = () => zoomCenter(.6);
    document.getElementById('zOut').onclick = () => zoomCenter(1.6);
    document.getElementById('locate').onclick = () => locate();
    window.addEventListener('resize', resize);
  }

  /* ---------------- API ---------------- */
  function init(svgEl, wrapEl, pickCb) {
    svg = svgEl; wrap = wrapEl; onPick = pickCb || onPick;
    build(); bind();
    rect = svg.getBoundingClientRect();
    setCenter(U.x, U.y + 60, Math.max(700, rect.width * 1.05));
  }
  function resize() {
    if (!svg) return;
    const r = svg.getBoundingClientRect(); if (!r.width) return;
    const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2; rect = r; setCenter(cx, cy, vb.w);
  }
  function locate() { rect = svg.getBoundingClientRect(); flyTo(U.x, U.y, Math.max(600, rect.width * .9)); }
  function setVisible(ids) { pinEls.forEach(({ el, g }) => { el.style.display = ids.has(g.id) ? '' : 'none'; }); }
  function select(id) {
    selected = id;
    pinEls.forEach(({ el, g }) => { if (g.id === id) el.parentNode.appendChild(el); });
    apply();
  }
  function focus(g) {
    rect = svg.getBoundingClientRect();
    const w = Math.min(vb.w, Math.max(650, rect.width * .9));
    const h = w * rect.height / rect.width;
    flyTo(g.x, g.y + h * offsetY(), w);
  }
  function route(g) {
    const p = [[U.x, U.y]]; if (g.y !== U.y) p.push([U.x, g.y]); p.push([g.x, g.y]);
    const pts = p.map(q => q.join(',')).join(' ');
    const ne = 'vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" fill="none"';
    routeL.innerHTML = `<polyline points="${pts}" stroke="#ffffff" stroke-width="11" ${ne}/>
      <polyline points="${pts}" stroke="#1a73e8" stroke-width="6.5" ${ne}/>
      <polyline points="${pts}" stroke="#9fc5ff" stroke-width="2" stroke-dasharray="1 12" ${ne}>
        <animate attributeName="stroke-dashoffset" from="26" to="0" dur="1s" repeatCount="indefinite"/></polyline>`;
    rect = svg.getBoundingClientRect();
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), pad = 160;
    const minx = Math.min(...xs) - pad, maxx = Math.max(...xs) + pad, miny = Math.min(...ys) - pad, maxy = Math.max(...ys) + pad;
    const ar = rect.height / rect.width, extra = 1 + offsetY() * 2;
    const w = Math.max(maxx - minx, (maxy - miny) * extra / ar);
    flyTo((minx + maxx) / 2, (miny + maxy) / 2 + w * ar * offsetY(), w, 700);
  }
  function clearRoute() { if (routeL) routeL.innerHTML = ''; }

  return { init, resize, locate, setVisible, select, focus, route, clearRoute };
})();
