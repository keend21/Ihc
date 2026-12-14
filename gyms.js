/* =========================================================
   FORJA — Datos de gimnasios, calles y lugares (simulados)
   Coordenadas en metros sobre un plano de 2400 × 2400 m.
   El usuario está en (1200, 1200).
   ========================================================= */
window.GymData = (function () {
  'use strict';

  const TYPES = {
    pesas: { name: 'Pesas', color: '#ff6b35', ic: 'P', workout: 'Fuerza' },
    crossfit: { name: 'CrossFit', color: '#e63946', ic: 'C', workout: 'Funcional' },
    funcional: { name: 'Funcional', color: '#2a9d8f', ic: 'F', workout: 'Funcional' },
    yoga: { name: 'Yoga / Pilates', color: '#9b5de5', ic: 'Y', workout: 'Yoga' },
    boxeo: { name: 'Boxeo / MMA', color: '#d6336c', ic: 'B', workout: 'Boxeo' },
    natacion: { name: 'Natación', color: '#0096c7', ic: 'N', workout: 'Natación' },
    spinning: { name: 'Spinning', color: '#e09f00', ic: 'S', workout: 'Cardio' },
    baile: { name: 'Baile', color: '#c2185b', ic: 'D', workout: 'Cardio' }
  };

  const AMEN = {
    ducha: 'Duchas', estac: 'Estacionamiento', piscina: 'Piscina', sauna: 'Sauna',
    coach: 'Entrenador personal', clases: 'Clases grupales', h24: 'Abierto 24 h'
  };

  /* ---- Calles ---- */
  const V_AV = { 4: 'Av. Los Próceres', 8: 'Av. El Polo', 12: 'Av. Primavera', 16: 'Av. Caminos del Inca', 20: 'Av. La Encalada' };
  const H_AV = { 4: 'Av. Benavides', 8: 'Av. Velasco Astete', 12: 'Av. Tomás Marsano', 16: 'Av. Higuereta', 20: 'Av. Manuel Olguín' };
  const MINOR = ['Jr. Los Cedros', 'Calle Las Begonias', 'Jr. Monte Rosa', 'Calle Los Pinos', 'Jr. Las Gardenias', 'Calle Los Álamos',
    'Jr. Las Orquídeas', 'Calle Monte Bello', 'Jr. Los Laureles', 'Calle Las Magnolias', 'Jr. El Retablo', 'Calle Los Nogales',
    'Jr. Las Acacias', 'Calle El Mirador', 'Jr. Los Sauces', 'Calle La Floresta', 'Jr. Los Geranios', 'Calle Las Camelias', 'Jr. Batallón Callao'];
  const vName = i => i === 18 ? 'Vía Expresa Sur' : (V_AV[i] || MINOR[(i * 3 + 1) % MINOR.length]);
  const hName = j => H_AV[j] || MINOR[(j * 5 + 7) % MINOR.length];

  /* ---- Parques y lugares ---- */
  const PARKS = {
    '14,9': 'Parque Los Olivos', '7,15': 'Parque Las Flores', '18,6': 'Parque Monterrico', '10,5': 'Parque Las Begonias',
    '5,9': 'Parque del Mar', '19,18': 'Parque Higuereta', '21,13': 'Parque San Ignacio', '9,20': 'Parque El Retablo'
  };
  const BIG_PARK = { cells: ['13,13', '14,13', '13,14', '14,14'], name: 'Parque Central' };

  const POIS = [
    { x: 1350, y: 1250, n: 'Café Aroma', t: 'cafe' },
    { x: 1150, y: 1150, n: 'Botica Salud+', t: 'farmacia' },
    { x: 1050, y: 1250, n: 'Banco Andino', t: 'banco' },
    { x: 1350, y: 950, n: 'Supermercado Fresco', t: 'super' },
    { x: 950, y: 850, n: 'Colegio San Martín', t: 'colegio' },
    { x: 1650, y: 1150, n: 'Clínica Miraflor', t: 'clinica' },
    { x: 450, y: 1050, n: 'Cevichería El Muelle', t: 'resto' },
    { x: 1050, y: 1450, n: 'Pollería La Brasa', t: 'resto' },
    { x: 1850, y: 1550, n: 'C.C. Mirador Sur', t: 'mall' },
    { x: 750, y: 1250, n: 'Café del Barrio', t: 'cafe' },
    { x: 1550, y: 850, n: 'Universidad del Sur', t: 'colegio' },
    { x: 2150, y: 1050, n: 'Grifo Andino', t: 'grifo' },
    { x: 650, y: 650, n: 'Mercado Surco', t: 'super' },
    { x: 1250, y: 1650, n: 'Botica Vida', t: 'farmacia' },
    { x: 1950, y: 750, n: 'Restaurante Nikkei 31', t: 'resto' }
  ];
  const POI_STYLE = {
    cafe: { c: '#a0613a', g: 'C' }, farmacia: { c: '#2e9d5b', g: '+' }, banco: { c: '#5c6bc0', g: '$' },
    super: { c: '#ef7d00', g: 'S' }, colegio: { c: '#7d6a5d', g: 'E' }, clinica: { c: '#e53935', g: 'H' },
    resto: { c: '#e5701b', g: 'R' }, mall: { c: '#3d7cc9', g: 'M' }, grifo: { c: '#546e7a', g: 'G' }
  };

  /* ---- Gimnasios ---- */
  const RAW = [
    { id: 1, name: 'Titan Strength Club', type: 'pesas', tags: ['pesas', 'funcional'], i: 13, j: 11, price: 150, rating: 4.7, reviews: 812, open: '05:00', close: '23:00', amen: ['ducha', 'estac', 'coach', 'sauna'] },
    { id: 2, name: 'Barrio Box CrossFit', type: 'crossfit', tags: ['crossfit', 'funcional'], i: 9, j: 13, price: 180, rating: 4.8, reviews: 356, open: '05:30', close: '22:00', amen: ['ducha', 'coach', 'clases'] },
    { id: 3, name: 'Zen Flow Studio', type: 'yoga', tags: ['yoga'], i: 14, j: 15, price: 120, rating: 4.9, reviews: 241, open: '07:00', close: '21:00', amen: ['ducha', 'clases'] },
    { id: 4, name: 'Golpe Boxing Gym', type: 'boxeo', tags: ['boxeo'], i: 11, j: 8, price: 130, rating: 4.6, reviews: 198, open: '06:00', close: '22:00', amen: ['ducha', 'coach', 'clases'] },
    { id: 5, name: 'AquaFit Center', type: 'natacion', tags: ['natacion', 'funcional'], i: 17, j: 16, price: 220, rating: 4.5, reviews: 430, open: '06:00', close: '21:30', amen: ['ducha', 'piscina', 'estac', 'sauna', 'clases'] },
    { id: 6, name: 'Pulse 24/7', type: 'pesas', tags: ['pesas', 'spinning'], i: 12, j: 14, price: 99, rating: 4.2, reviews: 1205, h24: true, amen: ['ducha', 'h24', 'estac'] },
    { id: 7, name: 'Spin House', type: 'spinning', tags: ['spinning'], i: 8, j: 10, price: 110, rating: 4.4, reviews: 167, open: '06:00', close: '22:00', amen: ['ducha', 'clases'] },
    { id: 8, name: 'Oxígeno Funcional', type: 'funcional', tags: ['funcional', 'crossfit'], i: 15, j: 7, price: 140, rating: 4.6, reviews: 289, open: '05:30', close: '22:30', amen: ['ducha', 'coach', 'clases'] },
    { id: 9, name: 'Iron Garage', type: 'pesas', tags: ['pesas'], i: 6, j: 14, price: 79, rating: 3.9, reviews: 142, open: '06:00', close: '22:00', amen: ['ducha'] },
    { id: 10, name: 'Kaizen MMA', type: 'boxeo', tags: ['boxeo', 'funcional'], i: 19, j: 11, price: 160, rating: 4.7, reviews: 221, open: '07:00', close: '22:00', amen: ['ducha', 'coach', 'clases'] },
    { id: 11, name: 'Costa Verde Running & Gym', type: 'funcional', tags: ['funcional', 'spinning'], i: 3, j: 12, price: 125, rating: 4.3, reviews: 174, open: '05:00', close: '21:00', amen: ['ducha', 'estac', 'clases'] },
    { id: 12, name: 'Lotus Pilates & Yoga', type: 'yoga', tags: ['yoga'], i: 13, j: 18, price: 170, rating: 4.8, reviews: 133, open: '07:00', close: '20:30', amen: ['ducha', 'clases', 'coach'] },
    { id: 13, name: 'Atlas Fitness Premium', type: 'pesas', tags: ['pesas', 'natacion', 'spinning'], i: 17, j: 9, price: 260, rating: 4.8, reviews: 964, open: '05:00', close: '23:00', amen: ['ducha', 'estac', 'piscina', 'sauna', 'coach', 'clases'] },
    { id: 14, name: 'Fénix CrossFit', type: 'crossfit', tags: ['crossfit'], i: 10, j: 17, price: 165, rating: 4.6, reviews: 204, open: '05:30', close: '21:30', amen: ['ducha', 'coach', 'clases'] },
    { id: 15, name: 'Smart Gym Express', type: 'pesas', tags: ['pesas'], i: 12, j: 10, price: 69, rating: 4.0, reviews: 788, h24: true, amen: ['h24', 'ducha'] },
    { id: 16, name: 'Ritmo Dance & Fit', type: 'baile', tags: ['baile', 'funcional'], i: 7, j: 19, price: 95, rating: 4.5, reviews: 119, open: '08:00', close: '22:00', amen: ['clases', 'ducha'] },
    { id: 17, name: 'Cumbre Climbing & Fitness', type: 'funcional', tags: ['funcional'], i: 20, j: 20, price: 190, rating: 4.7, reviews: 152, open: '07:00', close: '22:00', amen: ['ducha', 'estac', 'coach', 'clases'] },
    { id: 18, name: 'Sparta Pesas Club', type: 'pesas', tags: ['pesas'], i: 21, j: 4, price: 110, rating: 4.3, reviews: 310, open: '05:00', close: '22:00', amen: ['ducha', 'estac', 'coach'] }
  ];

  const USER = { x: 1200, y: 1200 };
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const list = RAW.map(g => {
    const x = g.i * 100 + 50, y = g.j * 100;
    return Object.assign({}, g, {
      x, y,
      dist: Math.abs(x - USER.x) + Math.abs(y - USER.y),
      addr: hName(g.j) + ' ' + (g.i * 100 + 40 + (g.id * 7) % 50),
      o: g.h24 ? 0 : toMin(g.open), c: g.h24 ? 1440 : toMin(g.close)
    });
  });

  function isOpen(g, d) {
    if (g.h24) return true;
    d = d || new Date(); const m = d.getHours() * 60 + d.getMinutes();
    return m >= g.o && m < g.c;
  }
  function hoursText(g) {
    if (g.h24) return 'Abierto 24 horas';
    const d = new Date(); const m = d.getHours() * 60 + d.getMinutes();
    if (isOpen(g, d)) return (g.c - m <= 60 ? 'Cierra pronto · ' : 'Abierto · cierra ') + g.close;
    return 'Cerrado · abre ' + g.open;
  }

  return { TYPES, AMEN, PARKS, BIG_PARK, POIS, POI_STYLE, list, USER, vName, hName, isOpen, hoursText };
})();
