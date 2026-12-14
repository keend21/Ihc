/* =========================================================
   FORJA — Evaluación física (primer inicio de sesión)
   ========================================================= */
(function () {
  'use strict';
  const F = window.Forja;
  const user = F.Auth.current();
  const retake = new URLSearchParams(location.search).has('repetir');
  if (!user) { location.replace('login.html'); return; }
  if (user.level && !retake) { location.replace('app.html'); return; }

  const stage = document.getElementById('stage');
  const prevExam = (user.exams || [])[user.exams.length - 1];
  const d = Object.assign({ age: '', sex: 'M', weight: '', height: '', activity: 'baja', pushups: '', squats: '', plank: '', flex: 0, cardio: '' },
    prevExam ? { age: prevExam.data.age, sex: prevExam.data.sex, weight: prevExam.data.weight, height: prevExam.data.height, activity: prevExam.data.activity } : {});
  let step = 0; let timer = null;
  const TOTAL = 6;

  document.getElementById('exitBtn').onclick = e => {
    e.preventDefault();
    if (retake) { location.href = 'app.html'; return; }
    if (confirm('Tu evaluación no se guardará. Necesitas completarla para usar la app. ¿Cerrar sesión?')) { F.Auth.logout(); location.href = 'index.html'; }
  };

  /* ---------- Sonido ---------- */
  let actx = null;
  function beep(freq = 880, dur = .18, times = 1) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < times; i++) {
        const o = actx.createOscillator(), g = actx.createGain(); const t = actx.currentTime + i * (dur + .1);
        o.frequency.value = freq; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        o.start(t); o.stop(t + dur + .02);
      }
    } catch (e) { /* sin audio */ }
    if (navigator.vibrate) navigator.vibrate(200);
  }
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

  /* ---------- Componentes ---------- */
  const C = 2 * Math.PI * 76;
  const timerHTML = (id, label) => `
    <div class="timer" id="${id}">
      <svg viewBox="0 0 170 170"><circle cx="85" cy="85" r="76" fill="none" stroke="#232a25" stroke-width="10"/>
      <circle class="arc" cx="85" cy="85" r="76" fill="none" stroke="#c6f432" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
      <div class="t"><div><b class="num">--</b><small>${label}</small></div></div>
    </div>`;
  function setTimer(el, text, frac) {
    el.querySelector('.num').textContent = text;
    el.querySelector('.arc').setAttribute('stroke-dashoffset', C * (1 - frac));
  }
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  function countdown(el, secs, btn, onEnd) {
    stopTimer();
    let left = 3; btn.disabled = true;
    setTimer(el, left, 1); el.querySelector('small').textContent = 'prepárate';
    beep(520, .12);
    timer = setInterval(() => {
      left--;
      if (left > 0) { setTimer(el, left, 1); beep(520, .12); return; }
      clearInterval(timer);
      beep(1000, .3);
      const end = Date.now() + secs * 1000;
      el.querySelector('small').textContent = 'restante';
      const tick = () => {
        const r = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        setTimer(el, secs >= 60 && secs > 60 ? mmss(r) : r, r / secs);
        if (r <= 0) { stopTimer(); beep(1000, .25, 3); el.querySelector('small').textContent = '¡tiempo!'; btn.disabled = false; btn.textContent = 'Repetir cronómetro'; onEnd && onEnd(); }
      };
      tick(); timer = setInterval(tick, 200);
    }, 1000);
  }

  /* ---------- Pasos ---------- */
  const steps = [
    // 0 — Intro
    () => `
      <div class="exam-step">
        <span class="eyebrow">${retake ? 'Re-evaluación' : 'Primer inicio de sesión'}</span>
        <h1 class="display">${retake ? 'Midamos tu avance' : 'Hola, ' + F.esc(user.name.split(' ')[0]) + '.<br><span class="accent">Veamos tu nivel</span>'}</h1>
        <p class="lead">Harás 5 pruebas rápidas (unos 12 minutos). Con tus resultados te asignamos un nivel y armamos tu punto de partida para medir tu progreso real.</p>
        <div class="test-list">
          <div class="test-item"><span class="n">1</span><div><b>Flexiones</b><small>Fuerza superior · 60 s</small></div></div>
          <div class="test-item"><span class="n">2</span><div><b>Sentadillas</b><small>Fuerza inferior · 60 s</small></div></div>
          <div class="test-item"><span class="n">3</span><div><b>Plancha</b><small>Core · al máximo</small></div></div>
          <div class="test-item"><span class="n">4</span><div><b>Flexibilidad</b><small>Sentado y alcance</small></div></div>
          <div class="test-item"><span class="n">5</span><div><b>Cardio</b><small>Test del escalón · 3 min</small></div></div>
        </div>
        <p class="muted" style="font-size:14px"><b style="color:var(--text)">Necesitas:</b> ropa cómoda, un escalón o banco de ~30 cm y una regla o cinta métrica.</p>
        <div class="notice"><span>⚠</span><span>Si tienes alguna lesión o condición médica, o si durante una prueba sientes dolor, mareo o falta de aire, detente. Puedes escribir el resultado que alcanzaste hasta ese momento.</span></div>
        <div class="exam-nav"><span></span><button class="btn btn-primary btn-lg" data-next>Comenzar evaluación →</button></div>
      </div>`,

    // 1 — Datos
    () => `
      <div class="exam-step">
        <span class="eyebrow">Paso 1 de 6</span>
        <h1 class="display">Tus datos</h1>
        <p class="lead">Los usamos para ajustar los puntajes a tu edad y sexo, y para estimar tus calorías.</p>
        <div class="card" style="padding:22px">
          <div class="row">
            <div class="field"><label>Edad</label><input class="input" type="number" min="14" max="90" id="age" value="${d.age}" placeholder="años"></div>
            <div class="field"><label>Sexo</label><div class="seg" id="sex"><button type="button" data-v="M" class="${d.sex === 'M' ? 'active' : ''}">Hombre</button><button type="button" data-v="F" class="${d.sex === 'F' ? 'active' : ''}">Mujer</button></div></div>
          </div>
          <div class="row">
            <div class="field"><label>Peso (kg)</label><input class="input" type="number" min="30" max="250" step="0.1" id="weight" value="${d.weight}" placeholder="kg"></div>
            <div class="field"><label>Estatura (cm)</label><input class="input" type="number" min="120" max="230" id="height" value="${d.height}" placeholder="cm"></div>
          </div>
          <div class="field" style="margin-bottom:0"><label>¿Cuánto entrenas hoy en día?</label>
            <div class="seg" id="activity">
              <button type="button" data-v="baja" class="${d.activity === 'baja' ? 'active' : ''}">Casi nada</button>
              <button type="button" data-v="media" class="${d.activity === 'media' ? 'active' : ''}">1–3 días/sem</button>
              <button type="button" data-v="alta" class="${d.activity === 'alta' ? 'active' : ''}">4+ días/sem</button>
            </div>
          </div>
        </div>
        <div class="form-error" id="err" style="margin-top:12px"></div>
        <div class="exam-nav"><button class="btn btn-ghost" data-prev>← Atrás</button><button class="btn btn-primary" data-next>Continuar →</button></div>
      </div>`,

    // 2 — Flexiones
    () => repTest('Paso 2 de 6', 'Flexiones', 'pushups', 60, [
      'Manos al ancho de hombros, cuerpo recto de cabeza a talones.',
      'Baja hasta que el pecho quede a ~5 cm del suelo y sube completamente.',
      d.sex === 'F' ? 'Puedes apoyar las rodillas si lo necesitas (versión modificada).' : 'Si no puedes seguir, descansa en posición alta y continúa.',
      'Cuenta solo las repeticiones completas en 60 segundos.'
    ]),

    // 3 — Sentadillas
    () => repTest('Paso 3 de 6', 'Sentadillas', 'squats', 60, [
      'Pies al ancho de hombros, brazos al frente.',
      'Baja hasta que los muslos queden paralelos al suelo, con la espalda recta.',
      'Sube hasta extender completamente las piernas.',
      'Cuenta las repeticiones completas en 60 segundos.'
    ]),

    // 4 — Plancha
    () => `
      <div class="exam-step">
        <span class="eyebrow">Paso 4 de 6</span>
        <h1 class="display">Plancha</h1>
        <div class="howto"><ol>
          <li>Apoya antebrazos (codos bajo los hombros) y puntas de los pies.</li>
          <li>Cuerpo en línea recta: no subas ni bajes la cadera.</li>
          <li>Inicia el cronómetro y detenlo cuando pierdas la postura.</li>
        </ol></div>
        <div class="timer-box">
          ${timerHTML('tm', 'segundos')}
          <div class="timer-ctrl">
            <button class="btn btn-primary btn-block" id="tmBtn">Iniciar cronómetro</button>
            <div class="field" style="margin:16px 0 0"><label>Tiempo aguantado (segundos)</label><input class="input big-input" type="number" min="0" max="900" id="val" value="${d.plank}" placeholder="0"></div>
          </div>
        </div>
        <div class="form-error" id="err"></div>
        <div class="exam-nav"><button class="btn btn-ghost" data-prev>← Atrás</button><button class="btn btn-primary" data-next>Continuar →</button></div>
      </div>`,

    // 5 — Flexibilidad
    () => `
      <div class="exam-step">
        <span class="eyebrow">Paso 5 de 6</span>
        <h1 class="display">Flexibilidad</h1>
        <div class="howto"><ol>
          <li>Siéntate en el suelo con las piernas estiradas y las plantas contra una pared o caja.</li>
          <li>Con una mano sobre la otra, estírate lentamente hacia adelante sin rebotar.</li>
          <li>Mide la distancia entre la punta de tus dedos y la punta de tus pies.</li>
          <li><b>0</b> = tocas la punta de los pies · <b>negativo</b> = no llegas · <b>positivo</b> = la pasas.</li>
        </ol></div>
        <div class="card" style="padding:24px;text-align:center">
          <div class="display" style="font-size:84px" id="flexOut">${d.flex > 0 ? '+' : ''}${d.flex} cm</div>
          <input type="range" min="-25" max="30" step="1" id="val" value="${d.flex}" style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;font-size:12px" class="muted"><span>-25 cm (no llego)</span><span>0</span><span>+30 cm (paso)</span></div>
        </div>
        <div class="exam-nav"><button class="btn btn-ghost" data-prev>← Atrás</button><button class="btn btn-primary" data-next>Continuar →</button></div>
      </div>`,

    // 6 — Cardio
    () => `
      <div class="exam-step">
        <span class="eyebrow">Paso 6 de 6</span>
        <h1 class="display">Cardio: test del escalón</h1>
        <div class="howto"><ol>
          <li>Sube y baja de un escalón de ~30 cm a ritmo constante (arriba-arriba-abajo-abajo), unas 24 subidas por minuto, durante <b>3 minutos</b>.</li>
          <li>Al terminar, siéntate y toma tu pulso (muñeca o cuello) durante <b>60 segundos</b>.</li>
          <li>Escribe tus latidos por minuto. Menos latidos = mejor recuperación.</li>
        </ol></div>
        <div class="timer-box">
          ${timerHTML('tm', 'restante')}
          <div class="timer-ctrl">
            <button class="btn btn-primary btn-block" id="tmBtn">1) Iniciar 3 min de escalón</button>
            <button class="btn btn-ghost btn-block" id="tmBtn2" style="margin-top:8px">2) Contar pulso 60 s</button>
            <div class="field" style="margin:16px 0 0"><label>Pulsaciones en 1 minuto (lpm)</label><input class="input big-input" type="number" min="40" max="220" id="val" value="${d.cardio}" placeholder="lpm"></div>
          </div>
        </div>
        <div class="form-error" id="err"></div>
        <div class="exam-nav"><button class="btn btn-ghost" data-prev>← Atrás</button><button class="btn btn-primary" data-next>Ver mi resultado →</button></div>
      </div>`
  ];

  function repTest(eb, title, key, secs, howto) {
    return `
      <div class="exam-step">
        <span class="eyebrow">${eb}</span>
        <h1 class="display">${title}</h1>
        <div class="howto"><ol>${howto.map(h => `<li>${h}</li>`).join('')}</ol></div>
        <div class="timer-box">
          ${timerHTML('tm', 'segundos')}
          <div class="timer-ctrl">
            <button class="btn btn-primary btn-block" id="tmBtn">Iniciar ${secs} segundos</button>
            <div class="field" style="margin:16px 0 0"><label>Repeticiones completas</label><input class="input big-input" type="number" min="0" max="200" id="val" value="${d[key]}" placeholder="0"></div>
          </div>
        </div>
        <div class="form-error" id="err"></div>
        <div class="exam-nav"><button class="btn btn-ghost" data-prev>← Atrás</button><button class="btn btn-primary" data-next>Continuar →</button></div>
      </div>`;
  }

  /* ---------- Validación ---------- */
  const val = id => document.getElementById(id);
  const err = m => { const e = val('err'); if (e) e.textContent = m; return false; };
  const segVal = id => (val(id).querySelector('.active') || {}).dataset?.v;
  const validators = {
    1() {
      const age = +val('age').value, w = +val('weight').value, h = +val('height').value;
      if (!age || age < 14 || age > 90) return err('Ingresa una edad entre 14 y 90 años.');
      if (!w || w < 30 || w > 250) return err('Ingresa un peso válido en kg.');
      if (!h || h < 120 || h > 230) return err('Ingresa tu estatura en cm.');
      Object.assign(d, { age, weight: w, height: h, sex: segVal('sex'), activity: segVal('activity') }); return true;
    },
    2() { const v = val('val').value; if (v === '' || +v < 0) return err('Escribe cuántas flexiones hiciste (puede ser 0).'); d.pushups = +v; return true; },
    3() { const v = val('val').value; if (v === '' || +v < 0) return err('Escribe cuántas sentadillas hiciste.'); d.squats = +v; return true; },
    4() { const v = val('val').value; if (v === '' || +v < 0) return err('Escribe cuántos segundos aguantaste.'); d.plank = +v; return true; },
    5() { d.flex = +val('val').value; return true; },
    6() { const v = +val('val').value; if (!v || v < 40 || v > 220) return err('Escribe tus pulsaciones (entre 40 y 220 lpm).'); d.cardio = v; return true; }
  };

  /* ---------- Render ---------- */
  function render() {
    stopTimer();
    document.getElementById('bar').style.width = (step / TOTAL * 100) + '%';
    document.getElementById('stepLbl').textContent = step === 0 ? '' : step <= TOTAL ? `Prueba ${step} / ${TOTAL}` : 'Resultado';
    if (step > TOTAL) return showResult();
    stage.innerHTML = steps[step]();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    stage.querySelectorAll('.seg').forEach(s => s.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      s.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    }));
    const nx = stage.querySelector('[data-next]'), pv = stage.querySelector('[data-prev]');
    if (nx) nx.onclick = () => { if (validators[step] && !validators[step]()) return; step++; render(); };
    if (pv) pv.onclick = () => { step--; render(); };

    const tm = val('tm'), btn = val('tmBtn');
    if (step === 2 || step === 3) { setTimer(tm, 60, 1); btn.onclick = () => countdown(tm, 60, btn, () => val('val').focus()); }
    if (step === 4) {
      setTimer(tm, 0, 0); tm.querySelector('small').textContent = 'segundos';
      let running = false, start = 0;
      btn.onclick = () => {
        if (!running) {
          running = true; start = Date.now(); btn.textContent = 'Detener'; beep(1000, .2);
          timer = setInterval(() => { const s = Math.floor((Date.now() - start) / 1000); setTimer(tm, s, (s % 60) / 60); val('val').value = s; }, 200);
        } else {
          running = false; stopTimer(); btn.textContent = 'Reiniciar cronómetro'; beep(700, .2, 2);
          const s = Math.floor((Date.now() - start) / 1000); val('val').value = s; setTimer(tm, s, 1);
        }
      };
    }
    if (step === 5) { const r = val('val'); r.oninput = () => { val('flexOut').textContent = (r.value > 0 ? '+' : '') + r.value + ' cm'; }; }
    if (step === 6) {
      setTimer(tm, '3:00', 1);
      btn.onclick = () => countdown(tm, 180, btn, () => { val('tmBtn2').classList.replace('btn-ghost', 'btn-primary'); });
      const b2 = val('tmBtn2');
      b2.onclick = () => countdown(tm, 60, b2, () => val('val').focus());
    }
  }

  /* ---------- Resultado ---------- */
  const RECOS = {
    principiante: ['Entrena 3 días por semana, cuerpo completo, 40–50 min.', 'Prioriza la técnica: sentadilla, empuje, jalón y bisagra de cadera.', 'Camina 20–30 min los días de descanso para mejorar tu cardio.'],
    intermedio: ['Pasa a 4 días por semana con rutina dividida (torso / pierna).', 'Añade 2 sesiones de cardio por intervalos de 20 min.', 'Trabaja la movilidad 10 min al final de cada sesión.'],
    avanzado: ['Periodiza: bloques de 4–6 semanas de fuerza, hipertrofia y potencia.', 'Incluye trabajo de core específico y unilateral.', 'Controla la recuperación: sueño de 7–9 h y días de descarga.'],
    elite: ['Mantén un programa periodizado con objetivos de rendimiento.', 'Considera trabajar con un entrenador para afinar detalles.', 'Monitorea tu carga semanal para evitar el sobreentrenamiento.']
  };

  function showResult() {
    document.getElementById('bar').style.width = '100%';
    stage.innerHTML = `<div class="exam-step" style="text-align:center"><div class="loader"></div><p class="muted">Calculando tu nivel…</p></div>`;
    const ev = F.evaluate(d);
    const exam = { date: Date.now(), data: Object.assign({}, d), scores: ev.scores, total: ev.total, level: ev.level };
    const exams = (user.exams || []).concat(exam);
    const prevLevel = user.level;
    F.Auth.update({ level: ev.level, exams });

    setTimeout(() => {
      const lv = F.levelInfo(ev.level); const b = F.bmi(d.weight, d.height);
      const labels = F.TESTS.map(t => t.name); const sc = F.TESTS.map(t => ev.scores[t.id]);
      const unitTxt = t => t.id === 'flex' ? ((d.flex > 0 ? '+' : '') + d.flex + ' cm') : d[t.id] + ' ' + t.unit;
      let change = '';
      if (retake && prevLevel) {
        const i0 = F.LEVELS.findIndex(l => l.id === prevLevel), i1 = F.LEVELS.findIndex(l => l.id === ev.level);
        change = i1 > i0 ? `<p style="margin-top:10px;font-weight:700;color:#5be38a">¡Subiste de nivel! (${F.levelInfo(prevLevel).name} → ${lv.name})</p>`
          : i1 < i0 ? `<p style="margin-top:10px;font-weight:700;color:var(--orange)">Bajaste a ${lv.name}. Ajustaremos tu meta para retomar.</p>`
          : `<p class="muted" style="margin-top:10px">Mantienes tu nivel. Tu nueva barra de progreso empieza hoy.</p>`;
      }
      stage.innerHTML = `
        <div class="exam-step">
          <div class="result-hero" style="--lv:${lv.color}">
            <span class="eyebrow">Tu nivel asignado</span>
            <div class="display lvl" style="margin-top:14px">${lv.name}</div>
            <p class="muted">Puntaje total <b style="color:var(--text)">${ev.total} / 25</b></p>
            ${change}
          </div>
          <div class="result-grid">
            <div class="panel">
              <h3 style="margin-bottom:16px">Resultados por prueba</h3>
              ${F.TESTS.map(t => `<div class="score-row"><span>${t.name}<br><small class="muted">${unitTxt(t)}</small></span>
                <div class="score-bar"><i style="width:${ev.scores[t.id] * 20}%"></i></div><b style="text-align:right">${ev.scores[t.id]}/5</b></div>`).join('')}
              <div style="display:flex;gap:10px;margin-top:18px">
                <div class="kpi" style="flex:1;padding:14px"><small>IMC</small><b style="font-size:34px">${b ? b.toFixed(1) : '—'}</b><span class="sub">${F.bmiLabel(b)}</span></div>
                <div class="kpi" style="flex:1;padding:14px"><small>Siguiente nivel</small><b style="font-size:34px">${F.nextLevel(ev.level) ? F.nextLevel(ev.level).name : '—'}</b><span class="sub">${lv.xpNext ? lv.xpNext + ' XP para re-evaluarte' : 'Nivel máximo'}</span></div>
              </div>
            </div>
            <div class="panel">
              <h3>Tu perfil físico</h3>
              <div style="max-width:330px;margin:0 auto">${F.radarSVG(sc, labels, 330, retake && prevExam ? F.TESTS.map(t => prevExam.scores[t.id]) : null)}</div>
              ${retake && prevExam ? '<p class="muted" style="font-size:12px;text-align:center">Línea punteada azul: evaluación anterior</p>' : ''}
            </div>
          </div>
          <div class="panel" style="margin-top:18px">
            <h3 style="margin-bottom:12px">Recomendaciones para ti</h3>
            <ul class="recos">${RECOS[ev.level].map(r => `<li>${r}</li>`).join('')}</ul>
          </div>
          <div class="exam-nav" style="justify-content:center"><a href="app.html" class="btn btn-primary btn-lg">Ir a mi panel →</a></div>
        </div>`;
      document.getElementById('stepLbl').textContent = 'Resultado';
    }, 1400);
  }

  render();
})();
