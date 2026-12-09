// player_anims.js — decide QUÉ animación de player1 se reproduce y CUÁNDO.
// Se carga con <script src="player_anims.js"></script> DESPUÉS de manifest.js
// y ANTES del script principal del juego.
//
// Separación de responsabilidades:
//   manifest.js     -> el arte: hoja, filas, frames y mapa de direcciones.
//   player_anims.js -> el comportamiento: estados, prioridades y tiempos.
//   index.html      -> llama a PlayerAnims.resolve(...) al dibujar al jugador.
//
// Hoja: 'player1' (assets/players/player1.png) con 8 direcciones dibujadas.
// Estados: idle, move y dance (8 direcciones) + smoke, drink, fall y celebrate (acciones).

(function () {
  'use strict';

  const SHEET = 'player1';

  // Ventana de movimiento tras cada paso (debe coincidir con playerFx.moveUntil del juego).
  const MOVE_WINDOW_MS = 160;

  // Las 8 direcciones. "down" = hacia abajo en pantalla (fila + 1).
  const DIRS = ['down', 'down_right', 'right', 'up_right', 'up', 'up_left', 'left', 'down_left'];

  // ---------------------------------------------------------------------------
  // ESTADOS
  //   anim    : nombre base en manifest.js (las direccionales se expanden a anim_dir)
  //   dirs    : true si la animación existe en 8 direcciones
  //   clock   : 'beat'   -> un frame por beat de la música
  //             'window' -> un ciclo completo dentro de MOVE_WINDOW_MS (cada paso)
  //             'time'   -> un frame cada frameMs
  //   once    : acción de una sola vez; se queda en el último frame y devuelve done:true
  //   frameMs : ms por frame (solo acciones / clock 'time')
  // ---------------------------------------------------------------------------
  const STATES = {
    idle:      { anim: 'idle',      dirs: true,  clock: 'beat' },
    move:      { anim: 'move',      dirs: true,  clock: 'window' },
    dance:     { anim: 'dance',     dirs: true,  clock: 'beat' },
    smoke:     { anim: 'smoke',     dirs: false, clock: 'time', frameMs: 220, once: true },
    drink:     { anim: 'drink',     dirs: false, clock: 'time', frameMs: 200, once: true },
    fall:      { anim: 'fall',      dirs: false, clock: 'time', frameMs: 200, once: true },
    celebrate: { anim: 'celebrate', dirs: false, clock: 'time', frameMs: 150, once: true }
  };

  // Reglas en orden de prioridad (la primera que cumple gana).
  // ctx.action ('smoke' | 'drink' | 'fall' | 'celebrate') gana sobre todo lo demás.
  const RULES = [
    { state: null,    when: (c) => !!(c.action && STATES[c.action] && STATES[c.action].once), pick: (c) => c.action },
    { state: 'dance', when: (c) => !!c.dancing },
    { state: 'move',  when: (c) => !!c.moving },
    { state: 'idle',  when: () => true }
  ];

  // ---------------------------------------------------------------------------
  // Preparación de la hoja
  // ---------------------------------------------------------------------------
  const M = window.SPRITE_MANIFEST || null;
  const sheet = (M && M.sheets && M.sheets[SHEET]) || null;

  // Expande las animaciones direccionales: idle -> idle_down, idle_down_right, ...
  // para que el juego pueda pedirlas por nombre con SPRITES.sheetFrame.
  if (sheet && !sheet._expanded) {
    Object.keys(sheet.anims).forEach((name) => {
      const a = sheet.anims[name];
      if (!a.dirs) return;
      DIRS.forEach((d) => {
        const def = sheet.dirs && sheet.dirs[d];
        if (def) sheet.anims[name + '_' + d] = { row: a.row + def.o, n: a.n };
      });
    });
    sheet._expanded = true;
  }

  // ---------------------------------------------------------------------------
  // Utilidades
  // ---------------------------------------------------------------------------
  // Convierte un desplazamiento de casillas (dx, dy) en nombre de dirección.
  function dirFromDelta(dx, dy) {
    const sx = Math.sign(dx || 0), sy = Math.sign(dy || 0);
    if (!sx && !sy) return null;
    if (!sx) return sy > 0 ? 'down' : 'up';
    if (!sy) return sx > 0 ? 'right' : 'left';
    return (sy > 0 ? 'down' : 'up') + '_' + (sx > 0 ? 'right' : 'left');
  }

  // ---------------------------------------------------------------------------
  // Resolución
  // ctx: { now, moving, moveStart, beatCount, dir, dancing, action, actionStart }
  // Devuelve: { sheet, anim, frameIdx, flip, state, done }
  // ---------------------------------------------------------------------------
  function resolve(ctx) {
    const dir = DIRS.indexOf(ctx.dir) >= 0 ? ctx.dir : 'down';

    let stateName = 'idle';
    for (let i = 0; i < RULES.length; i++) {
      if (RULES[i].when(ctx)) { stateName = RULES[i].pick ? RULES[i].pick(ctx) : RULES[i].state; break; }
    }
    let st = STATES[stateName];
    let key = st.dirs ? st.anim + '_' + dir : st.anim;
    let a = sheet && sheet.anims[key];
    if (!a) {                        // animación sin arte en el manifest: usa idle en esa dirección
      stateName = 'idle'; st = STATES.idle; key = 'idle_' + dir; a = sheet && sheet.anims[key];
    }
    const n = a ? a.n : 1;

    let frameIdx = 0, done = false;
    if (st.once) {
      const elapsed = Math.max(0, ctx.now - (ctx.actionStart != null ? ctx.actionStart : ctx.now));
      const idx = Math.floor(elapsed / st.frameMs);
      done = idx >= n;
      frameIdx = Math.min(idx, n - 1);
    } else if (st.clock === 'window') {
      const t = Math.max(0, (ctx.now - ctx.moveStart) / MOVE_WINDOW_MS);
      frameIdx = Math.min(n - 1, Math.floor(t * n));
    } else if (st.clock === 'time') {
      frameIdx = Math.floor(Math.max(0, ctx.now) / st.frameMs);
    } else {
      frameIdx = Math.max(0, ctx.beatCount);
    }

    const def = sheet && sheet.dirs && sheet.dirs[dir];
    const flip = st.dirs ? !!(def && def.flip) : false;
    return { sheet: SHEET, anim: key, frameIdx: frameIdx, flip: flip, state: stateName, done: done };
  }

  window.PlayerAnims = {
    sheet: SHEET,
    moveWindowMs: MOVE_WINDOW_MS,
    dirs: DIRS,
    states: STATES,
    rules: RULES,
    dirFromDelta: dirFromDelta,
    resolve: resolve
  };
})();
