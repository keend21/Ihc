ENLACE PARA VER LA WEB: https://keend21.github.io/Ihc/

# FORJA Fitness — Web de gimnasio

Web estática (HTML + CSS + JavaScript puro, sin dependencias ni servidor).

## Cómo abrirla
1. Descomprime el zip.
2. Abre `index.html` con doble clic (Chrome, Edge, Firefox o Safari).
   - Opcional: `python -m http.server` dentro de la carpeta y entra a http://localhost:8000
   - Para publicarla: sube la carpeta tal cual a Netlify, Vercel, GitHub Pages o Firebase Hosting.
3. abre el enlace https://keend21.github.io/Ihc/

## Flujo
| Página | Qué hace |
|---|---|
| `index.html` | Inicio / landing: funciones, cómo funciona, planes |
| `login.html` | Iniciar sesión y crear cuenta (+ botón de cuenta demo) |
| `examen.html` | **Primer inicio de sesión:** 5 pruebas guiadas con cronómetro (flexiones, sentadillas, plancha, flexibilidad, test del escalón) → asigna nivel Principiante / Intermedio / Avanzado / Élite |
| `app.html#mapa` | Mapa simulado (zoom con rueda/pellizco, arrastre, centrar) con tu ubicación, calles, parques, lugares cercanos y 18 gimnasios. Filtros: búsqueda, tipo, distancia, precio, valoración, abierto ahora, servicios y orden. Ficha con ruta trazada y "Registrar visita" |
| `app.html#actividad` | Avance real: días/minutos/calorías de la semana vs la anterior, racha, meta semanal, gráfico 7 días, tendencia 8 semanas, barra de XP hacia el siguiente nivel, registro e historial de entrenamientos, evolución del examen |
| `app.html#perfil` | Datos, IMC, última evaluación, repetir examen, cerrar sesión |

## Cuenta demo
`demo@forja.pe` / `demo123` (o el botón "Probar con cuenta demo"): ya tiene evaluación y ~3 semanas de actividad.
Para ver el examen físico, crea una cuenta nueva.

## Notas
- Los usuarios y la actividad se guardan en `localStorage` del navegador (es una demo; no hay backend).
  Para producción, reemplaza `Auth` y `Activity` de `js/common.js` por Firebase Auth + Firestore.
- El mapa y los gimnasios son simulados (`js/gyms.js`). Puedes editar nombres, precios, horarios y posiciones ahí.
- Nivel: cada prueba da 1–5 puntos (ajustado por sexo y edad); total 5–25. XP = minutos × intensidad (baja 0.8, media 1, alta 1.3).

## Estructura
```
index.html  login.html  examen.html  app.html
styles.css
   common.js   (almacenamiento, auth, niveles, puntajes, gráficos)
   gyms.js     (datos de gimnasios, calles, parques, lugares)
   map.js      (mapa SVG interactivo)
   exam.js     (examen físico)
   app.js      (panel: mapa+filtros, actividad, perfil)
```
