/* =========================================================
   FORJA Fitness — utilidades compartidas
   Datos guardados en localStorage del navegador (demo sin servidor)
   ========================================================= */
(function (global) {
  'use strict';

  /* ---------- Almacenamiento seguro ---------- */
  const mem = {};
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }
  };
  const Store = {
    get(k, d) { const v = ls.get(k); if (v == null) return d; try { return JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { ls.set(k, JSON.stringify(v)); },
    del(k) { ls.del(k); }
  };

  const K_USERS = 'forja_users', K_SESSION = 'forja_session';

  function hash(s) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
  }

  /* ---------- Autenticación ---------- */
  const Auth = {
    users() { return Store.get(K_USERS, {}); },
    saveUsers(u) { Store.set(K_USERS, u); },
    register(name, email, pass) {
      email = String(email).trim().toLowerCase();
      if (!name.trim()) throw new Error('Ingresa tu nombre');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Correo no válido');
      if (pass.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');
      const u = this.users();
      if (u[email]) throw new Error('Ese correo ya está registrado');
      u[email] = { name: name.trim(), email, pass: hash(pass), created: Date.now(), level: null, exams: [], weeklyGoal: 4, logins: 1 };
      this.saveUsers(u);
      Store.set(K_SESSION, email);
      return u[email];
    },
    login(email, pass) {
      email = String(email).trim().toLowerCase();
      const u = this.users();
      if (!u[email] || u[email].pass !== hash(pass)) throw new Error('Correo o contraseña incorrectos');
      u[email].logins = (u[email].logins || 0) + 1;
      u[email].lastLogin = Date.now();
      this.saveUsers(u);
      Store.set(K_SESSION, email);
      return u[email];
    },
    current() { const e = Store.get(K_SESSION, null); return e ? (this.users()[e] || null) : null; },
    update(patch) {
      const u = this.users(); const e = Store.get(K_SESSION, null);
      if (!e || !u[e]) return null;
      Object.assign(u[e], patch); this.saveUsers(u); return u[e];
    },
    logout() { Store.del(K_SESSION); }
  };

  /* ---------- Fechas ---------- */
  const pad = n => String(n).padStart(2, '0');
  const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dstr(new Date());
  const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const weekStart = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const fmtDate = s => { const d = typeof s === 'string' ? parseD(s) : new Date(s); return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear(); };
  const fmtShort = s => { const d = parseD(s); return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()]; };

  /* ---------- Entrenamientos ---------- */
  const WORKOUTS = {
    Fuerza: { met: 5, ic: 'FU' }, Cardio: { met: 7.5, ic: 'CA' }, Funcional: { met: 8, ic: 'FN' },
    Yoga: { met: 3, ic: 'YO' }, Boxeo: { met: 9, ic: 'BX' }, 'Natación': { met: 7, ic: 'NA' },
    Caminata: { met: 3.5, ic: 'CM' }, Otro: { met: 5, ic: '··' }
  };
  const INTENSITY = { baja: { mult: .8, xp: .8, name: 'Baja' }, media: { mult: 1, xp: 1, name: 'Media' }, alta: { mult: 1.25, xp: 1.3, name: 'Alta' } };
  const kcal = (type, minutes, intensity, weight) => Math.round((WORKOUTS[type] || WORKOUTS.Otro).met * INTENSITY[intensity].mult * (weight || 70) * minutes / 60);
  const xpOf = a => Math.round(a.minutes * (INTENSITY[a.intensity] || INTENSITY.media).xp);

  const Activity = {
    key() { return 'forja_act_' + Store.get(K_SESSION, 'anon'); },
    all() { return Store.get(this.key(), []); },
    save(l) { Store.set(this.key(), l); },
    add(a) { const l = this.all(); a.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); l.push(a); this.save(l); return a; },
    remove(id) { this.save(this.all().filter(a => a.id !== id)); },
    clear() { this.save([]); }
  };

  /* ---------- Niveles y examen ---------- */
  const LEVELS = [
    { id: 'principiante', name: 'Principiante', color: '#4cc3ff', xpNext: 1200 },
    { id: 'intermedio', name: 'Intermedio', color: '#c6f432', xpNext: 2400 },
    { id: 'avanzado', name: 'Avanzado', color: '#ff9f1c', xpNext: 3600 },
    { id: 'elite', name: 'Élite', color: '#ff4d8d', xpNext: null }
  ];
  const levelInfo = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const nextLevel = id => { const i = LEVELS.findIndex(l => l.id === id); return LEVELS[i + 1] || null; };

  const TESTS = [
    { id: 'pushups', name: 'Flexiones', unit: 'reps', better: 'high', th: { M: [10, 20, 30, 40], F: [5, 12, 20, 30] } },
    { id: 'squats', name: 'Sentadillas', unit: 'reps', better: 'high', th: { M: [20, 30, 40, 50], F: [15, 25, 35, 45] } },
    { id: 'plank', name: 'Plancha', unit: 's', better: 'high', th: { M: [30, 60, 90, 120], F: [30, 60, 90, 120] } },
    { id: 'flex', name: 'Flexibilidad', unit: 'cm', better: 'high', th: { M: [-5, 0, 5, 10], F: [-2, 3, 8, 13] } },
    { id: 'cardio', name: 'Cardio', unit: 'lpm', better: 'low', th: { M: [125, 110, 100, 90], F: [130, 115, 105, 95] } }
  ];
  function scoreTest(t, val, sex, age) {
    let v = Number(val); const th = t.th[sex] || t.th.M; let p = 1;
    if (t.better === 'high') {
      if (age >= 40 && (t.id === 'pushups' || t.id === 'squats')) v *= 1.2;
      th.forEach(x => { if (v >= x) p++; });
    } else {
      if (age >= 40) v -= 5;
      th.forEach(x => { if (v <= x) p++; });
    }
    return p; // 1..5
  }
  function levelFromTotal(total) {
    if (total <= 10) return 'principiante';
    if (total <= 15) return 'intermedio';
    if (total <= 20) return 'avanzado';
    return 'elite';
  }
  function evaluate(data) {
    const scores = {}; let total = 0;
    TESTS.forEach(t => { const s = scoreTest(t, data[t.id], data.sex, data.age); scores[t.id] = s; total += s; });
    return { scores, total, level: levelFromTotal(total) };
  }
  const bmi = (w, h) => w && h ? w / Math.pow(h / 100, 2) : null;
  const bmiLabel = b => b == null ? '—' : b < 18.5 ? 'Bajo peso' : b < 25 ? 'Normal' : b < 30 ? 'Sobrepeso' : 'Obesidad';

  /* ---------- Progreso real ---------- */
  function progress(user, acts) {
    const lv = levelInfo(user.level);
    const last = (user.exams || [])[user.exams.length - 1];
    const since = last ? last.date : 0;
    const xp = acts.filter(a => parseD(a.date).getTime() >= new Date(since).setHours(0, 0, 0, 0)).reduce((s, a) => s + xpOf(a), 0);
    const need = lv.xpNext;
    return { xp, need, pct: need ? Math.min(100, Math.round(xp / need * 100)) : 100, next: nextLevel(user.level) };
  }

  /* ---------- Gráficos SVG ---------- */
  function radarSVG(scores, labels, size, compare) {
    const n = scores.length, cx = size / 2, cy = size / 2 + 6, R = size / 2 - 58;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v / 5, cy + Math.sin(a) * R * v / 5]; };
    let s = `<svg viewBox="0 0 ${size} ${size + 12}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">`;
    for (let r = 1; r <= 5; r++) s += `<polygon points="${labels.map((_, i) => pt(i, r).join(',')).join(' ')}" fill="none" stroke="#2c342e" stroke-width="1"/>`;
    labels.forEach((l, i) => {
      const [x, y] = pt(i, 5); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#2c342e"/>`;
      const [lx, ly] = pt(i, 6.3);
      s += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" font-size="12" font-weight="600" fill="#8d998f" font-family="Inter,sans-serif">${l}</text>`;
    });
    if (compare) s += `<polygon points="${compare.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="rgba(76,195,255,.12)" stroke="#4cc3ff" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    s += `<polygon points="${scores.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="rgba(198,244,50,.22)" stroke="#c6f432" stroke-width="2.5" stroke-linejoin="round"/>`;
    scores.forEach((v, i) => { const [x, y] = pt(i, v); s += `<circle cx="${x}" cy="${y}" r="4" fill="#c6f432"/>`; });
    return s + '</svg>';
  }
  function ringSVG(pct, color, label, sub) {
    const r = 52, c = 2 * Math.PI * r, off = c * (1 - Math.min(1, pct / 100));
    return `<svg class="ring" style="overflow:visible" viewBox="0 0 130 130"><circle cx="65" cy="65" r="${r}" fill="none" stroke="#232a25" stroke-width="12"/>
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 65 65)" style="transition:stroke-dashoffset .8s ease"/>
      <text x="65" y="68" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="36" fill="#eef3ef">${label}</text>
      <text x="65" y="88" text-anchor="middle" font-family="Inter,sans-serif" font-size="11" fill="#8d998f">${sub || ''}</text></svg>`;
  }

  /* ---------- Varios ---------- */
  function toast(msg, err) {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
    w.appendChild(t); setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = '0'; }, 2600); setTimeout(() => t.remove(), 3000);
  }
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- Cuenta demo ---------- */
  function createDemo() {
    const email = 'demo@forja.pe';
    const u = Auth.users();
    const examDate = addDays(new Date(), -24); examDate.setHours(9, 0, 0, 0);
    const data = { age: 24, sex: 'M', weight: 72, height: 172, activity: 'media', pushups: 22, squats: 34, plank: 70, flex: 2, cardio: 108 };
    const ev = evaluate(data);
    u[email] = { name: 'Usuario Demo', email, pass: hash('demo123'), created: examDate.getTime(), level: ev.level, weeklyGoal: 4, logins: 12,
      exams: [{ date: examDate.getTime(), data, scores: ev.scores, total: ev.total, level: ev.level }] };
    Auth.saveUsers(u);
    Store.set(K_SESSION, email);
    const R = rng(11); const types = ['Fuerza', 'Fuerza', 'Cardio', 'Funcional', 'Boxeo', 'Yoga', 'Natación'];
    const ints = ['media', 'media', 'alta', 'baja']; const list = [];
    for (let i = 23; i >= 0; i--) {
      const d = addDays(new Date(), -i);
      if (R() < (d.getDay() === 0 ? .15 : .62)) {
        const type = types[Math.floor(R() * types.length)]; const minutes = [40, 45, 50, 60, 60, 75, 90][Math.floor(R() * 7)];
        const intensity = ints[Math.floor(R() * ints.length)];
        list.push({ id: 'd' + i, date: dstr(d), type, minutes, intensity, kcal: kcal(type, minutes, intensity, 72), note: '' });
      }
    }
    Store.set('forja_act_' + email, list);
    return u[email];
  }

  global.Forja = { Store, Auth, Activity, WORKOUTS, INTENSITY, LEVELS, TESTS, levelInfo, nextLevel, scoreTest, evaluate, levelFromTotal,
    bmi, bmiLabel, progress, kcal, xpOf, radarSVG, ringSVG, toast, initials, esc, rng, createDemo,
    date: { dstr, today, parseD, addDays, weekStart, fmtDate, fmtShort, DIAS, MESES } };
})(window);
