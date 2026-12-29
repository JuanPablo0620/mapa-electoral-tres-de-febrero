'use strict';
// Gráficos en filas (una por circuito) y resumen de la pantalla principal.
// Usa las funciones y el estado que define app.js; se cargan antes, se ejecutan después.

const esc_ = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function mezcla(a, b, t) {
  const v = (h, i) => parseInt(h.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map(i => Math.round(v(a, i) * (1 - t) + v(b, i) * t).toString(16).padStart(2, '0')).join('');
}
function esOscuro(h) {
  const l = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] < 0.2;
}
const ptsTxt = d => d == null ? 's/d' : Math.abs(d) < 0.05 ? '0,0 pts' : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} pts`;
const ptsClase = d => d == null || Math.abs(d) < 0.05 ? '' : d > 0 ? 'var-sube' : 'var-baja';
const vacio = t => el('p', { class: 'vacio', text: t });

// ---------------------------------------------------------------- piezas
function etiquetaFila(ci) {
  const b = el('button', { type: 'button', class: 'lb', 'aria-label': `Abrir circuito ${ci}, ${locCorta(ci) || 'sin localidad asignada'}` },
    el('b', { text: ci }), el('small', { text: locCorta(ci) || 'Sin localidad' }));
  b.addEventListener('click', () => abrirCircuito(ci));
  return b;
}
function filaCirc(ci, pista, valor, clase, tipFilas) {
  const f = el('div', { class: 'fila-c' }, etiquetaFila(ci), pista, el('span', { class: 'vl ' + (clase || '') }, valor));
  return conTip(f, 'Circuito ' + ci, tipFilas);
}
function pistaDiv(v, max) {
  const i = el('i');
  i.style.cssText = `${v >= 0 ? 'left' : 'right'}:50%;width:${Math.abs(v) / max * 49}%;background:${v >= 0 ? 'var(--pos)' : 'var(--neg)'}`;
  return el('div', { class: 'pista div' }, i);
}
function pistaPar(a, b, lo, hi) {
  const x = v => 3 + (v - lo) / (hi - lo || 1) * 94;
  const i = el('i'), u = el('u'), w = el('u', { class: 'b' });
  i.style.cssText = `left:${Math.min(x(a), x(b))}%;width:${Math.abs(x(a) - x(b))}%`;
  u.style.left = x(a) + '%'; w.style.left = x(b) + '%';
  return el('div', { class: 'pista par' }, i, u, w);
}
function pistaBarra(p, col) {
  const i = el('i');
  i.style.cssText = `left:0;width:${Math.max(0, Math.min(100, p))}%;background:${col}`;
  return el('div', { class: 'pista' }, i);
}
function leyendaPar(a, b) {
  const s = (c, t) => { const i = el('i', { class: 'sw' }); i.style.cssText = `border-radius:50%;background:${c}`; return el('span', {}, i, t); };
  return [s('#e0b69e', a), s('var(--navy)', b)];
}

// ---------------------------------------------------------------- participación: PASO contra generales
function pintarPartPaso() {
  const cont = $('#part-paso'); cont.innerHTML = '';
  const ind = indicador(), a = S.anio;
  const hay = (e, c) => D.filas.some(f => f.a === a && f.e === e && f.c === c);
  const cargo = hay('PASO', S.cargo) && hay('GENERAL', S.cargo) ? S.cargo : 'Diputado Nacional';
  if (!hay('PASO', cargo) || !hay('GENERAL', cargo)) {
    $('#part-paso-nota').textContent = '';
    cont.appendChild(vacio(`En ${a} no hubo PASO, así que no hay contra qué comparar. Elegí otro año en los filtros.`));
    return;
  }
  const fp = filasDe(a + '|PASO', cargo), fg = filasDe(a + '|GENERAL', cargo);
  const datos = circuitos.map(ci => {
    const p = fp.find(x => x.ci === ci), g = fg.find(x => x.ci === ci);
    return p && g && p[ind] != null && g[ind] != null ? { ci, vp: p[ind], vg: g[ind], dif: g[ind] - p[ind] } : null;
  }).filter(Boolean).sort((x, y) => y.dif - x.dif);
  if (!datos.length) { cont.appendChild(vacio('Sin datos.')); return; }
  const v = datos.flatMap(d => [d.vp, d.vg]), lo = Math.min(...v), hi = Math.max(...v);
  cont.appendChild(el('div', { class: 'filas' }, datos.map(d => filaCirc(d.ci, pistaPar(d.vp, d.vg, lo, hi), ptsTxt(d.dif), ptsClase(d.dif),
    () => [['PASO', fmt(d.vp) + ' %'], ['Generales', fmt(d.vg) + ' %'], ['Cambio', ptsTxt(d.dif)], ['Localidades', compoCorta(d.ci)]]))));
  cont.appendChild(el('div', { class: 'leyenda' }, leyendaPar('PASO', 'Generales')));
  const tp = totalInd(fp, ind), tg = totalInd(fg, ind);
  $('#part-paso-nota').textContent = `${a}, ${cargo}. En el partido, ${IND[ind].corto} pasó de ${fmt(tp)} % a ${fmt(tg)} % (${ptsTxt(tg - tp)}).`
    + (ind === 'part' ? ' Donde menos sube, el electorado está menos movilizado.' : '');
}

// ---------------------------------------------------------------- corte de boleta
function pintarCorte() {
  const cont = $('#corte'); cont.innerHTML = '';
  $('#corte-leyenda').innerHTML = '';
  const par = parCorte();
  $('#corte-tit').textContent = `${par.local} menos ${par.ref}, ${NOM[S.espacio]}`;
  $('#corte-aviso').textContent = `La diferencia, en puntos porcentuales, entre lo que sacó una fuerza en ${par.local} y lo que sacó en ${par.ref} el mismo día y en el mismo circuito. Positivo: la lista local rindió por encima de su marca ${par.nivel}. Cambiá la fuerza en los filtros.`;
  const datos = [];
  par.anios.forEach(a => circuitos.forEach(ci => {
    const fi = D.filas.find(f => f.a === a && f.e === 'GENERAL' && f.c === par.local && f.ci === ci);
    const fp = D.filas.find(f => f.a === a && f.e === 'GENERAL' && f.c === par.ref && f.ci === ci);
    if (!fi || !fp) return;
    ESPACIOS.forEach(([k]) => {
      const vi = fi.sp[k] || 0, vp = fp.sp[k] || 0;
      if (vi >= 5 || vp >= 5) datos.push({ a, ci, k, dif: vi - vp, vi, vp });
    });
  }));
  EXP.corte = { nombre: `corte_${par.id}`, cols: ['anio', 'circuito', 'fuerza', par.local, par.ref, 'diferencia_pts'],
    filas: datos.map(d => [d.a, d.ci, NOM[d.k], d.vi, d.vp, d.dif]) };
  const mios = datos.filter(d => d.k === S.espacio);
  $('#corte-nota').textContent = 'Generales. Solo donde la fuerza sacó 5 % o más en alguna de las dos categorías. El CSV trae todas las fuerzas.';
  if (!mios.length) { cont.appendChild(vacio(`${NOM[S.espacio]} no llegó al 5 % en estas categorías. Elegí otra fuerza.`)); return; }
  const max = Math.max(...mios.map(d => Math.abs(d.dif)), 1);
  const grilla = el('div', { class: 'anios' });
  [...par.anios].reverse().forEach(a => {
    const gr = mios.filter(d => d.a === a).sort((x, y) => y.dif - x.dif);
    if (!gr.length) return;
    grilla.appendChild(el('div', {}, el('h3', { text: String(a) }), el('div', { class: 'filas' }, gr.map(d => filaCirc(d.ci, pistaDiv(d.dif, max), ptsTxt(d.dif), ptsClase(d.dif),
      () => [[par.local, fmt(d.vi) + ' %'], [par.ref, fmt(d.vp) + ' %'], ['Diferencia', ptsTxt(d.dif)], ['Localidades', compoCorta(d.ci)]])))));
  });
  cont.appendChild(grilla);
}

// ---------------------------------------------------------------- padrón
function pintarPadronPeso() {
  const cont = $('#padron-peso'), lg = $('#padron-peso-leyenda'); cont.innerHTML = ''; lg.innerHTML = '';
  const [a0, a1] = padronAnios(), t0 = padronTotal(a0), t1 = padronTotal(a1);
  const datos = circuitos.filter(ci => padronDe(a0, ci) && padronDe(a1, ci)).map(ci => {
    const s0 = 100 * padronDe(a0, ci) / t0, s1 = 100 * padronDe(a1, ci) / t1;
    return { ci, s0, s1, d: s1 - s0 };
  }).sort((x, y) => y.d - x.d);
  $('#padron-peso-nota').textContent = `Porcentaje del padrón del partido en cada circuito, ${a0} contra ${a1}. Ordenado por cuánto peso ganó.`;
  if (!datos.length || a0 === a1) { cont.appendChild(vacio('Elegí dos años distintos.')); return; }
  const top = Math.max(...datos.flatMap(d => [d.s0, d.s1]));
  cont.appendChild(el('div', { class: 'filas' }, datos.map(d => filaCirc(d.ci, pistaPar(d.s0, d.s1, 0, top), ptsTxt(d.d), ptsClase(d.d),
    () => [[`Peso ${a0}`, fmt(d.s0) + ' %'], [`Peso ${a1}`, fmt(d.s1) + ' %'], [`Electores ${a0}`, fmtN(padronDe(a0, d.ci))], [`Electores ${a1}`, fmtN(padronDe(a1, d.ci))]]))));
  leyendaPar(String(a0), String(a1)).forEach(x => lg.appendChild(x));
}
function pintarPadronCrec() {
  const cont = $('#padron-crec'); cont.innerHTML = '';
  const [a0, a1] = padronAnios();
  const datos = circuitos.filter(ci => padronDe(a0, ci) && padronDe(a1, ci))
    .map(ci => ({ ci, e0: padronDe(a0, ci), e1: padronDe(a1, ci), c: 100 * (padronDe(a1, ci) / padronDe(a0, ci) - 1) })).sort((x, y) => y.c - x.c);
  const tot = 100 * (padronTotal(a1) / padronTotal(a0) - 1);
  $('#padron-crec-nota').textContent = `Variación de electores entre ${a0} y ${a1}. En el partido fue de ${signo(tot)} %; en color intenso, los circuitos que crecieron más que eso.`;
  if (!datos.length || a0 === a1) { cont.appendChild(vacio('Elegí dos años distintos.')); return; }
  const max = Math.max(...datos.map(d => Math.abs(d.c)), 1), hayBaja = datos.some(d => d.c < 0);
  cont.appendChild(el('div', { class: 'filas' }, datos.map(d => filaCirc(d.ci,
    hayBaja ? pistaDiv(d.c, max) : pistaBarra(d.c / max * 100, d.c >= tot ? 'var(--navy)' : '#d5a081'), signo(d.c) + ' %', '',
    () => [[`Electores ${a0}`, fmtN(d.e0)], [`Electores ${a1}`, fmtN(d.e1)], ['Localidades', compoCorta(d.ci)]]))));
}

// ---------------------------------------------------------------- serie histórica
function pintarSerie() {
  const cont = $('#serie'); cont.innerHTML = ''; $('#serie-leyenda').innerHTML = '';
  const as = [...new Set(D.filas.filter(f => f.c === S.cargo && f.e === 'GENERAL').map(f => f.a))].sort();
  const val = (a, ci) => D.filas.find(x => x.a === a && x.e === 'GENERAL' && x.c === S.cargo && x.ci === ci)?.sp[S.espacio];
  const cis = circuitos.filter(ci => as.some(a => val(a, ci) != null));
  const vals = cis.flatMap(ci => as.map(a => val(a, ci))).filter(v => v != null);
  EXP.serie = { nombre: `serie_${S.cargo}_${S.espacio}`.replace(/\s+/g, '_'), cols: ['circuito', 'localidades', ...as],
    filas: cis.map(ci => [ci, compoCorta(ci), ...as.map(a => val(a, ci) ?? null)]) };
  $('#serie-nota').textContent = `${NOM[S.espacio]} en ${S.cargo}, elecciones generales. Más intenso, mayor porcentaje.`;
  if (!vals.length) { cont.appendChild(vacio('Esta fuerza no tiene datos en esta categoría.')); return; }
  const lo = Math.min(...vals), hi = Math.max(...vals), base = color(S.espacio);
  const celda = v => {
    if (v == null) return el('td', { class: 'sd', text: 's/d' });
    const c = mezcla('#f6f2ef', base, (v - lo) / (hi - lo || 1) * 0.92), td = el('td', { text: fmt(v) });
    td.style.background = c; td.style.color = esOscuro(c) ? '#fff' : '#2f190b';
    return td;
  };
  const t = el('table', { class: 'tabla calor' }, el('thead', {}, el('tr', {}, el('th', { text: 'Circuito' }), as.map(a => el('th', { text: a })))),
    el('tbody', {}, cis.map(ci => el('tr', {}, el('td', {}, etiquetaFila(ci)), as.map(a => celda(val(a, ci)))))));
  cont.appendChild(el('div', { class: 'tabla-wrap' }, t));
}

// ---------------------------------------------------------------- cuánto varió
const listaAnios = as => as.length > 1 ? as.slice(0, -1).join(', ') + ' y ' + as.at(-1) : String(as[0] ?? '');
// Valor de la fila con el cambio (último año menos el primero) debajo.
const conCambio = (valor, s, extra) => [].concat(valor, el('small', {}, 'cambio ', el('b', { class: ptsClase(s.cambio), text: ptsTxt(s.cambio) }), extra));
const filaSinSerie = s => filaCirc(s.ci, el('div'), el('span', { class: 'badge sin', text: SIN_SERIE }), '',
  () => [['Elecciones con datos', listaAnios(s.anios) || 'ninguna']]);
const vacioVolat = st => vacio(`${SIN_SERIE[0].toUpperCase() + SIN_SERIE.slice(1)}. Hacen falta al menos ${MIN_VOLAT} elecciones generales con datos, y de ${nomVolat()} en ${S.cargo} hay: ${listaAnios(aniosVolat(st)) || 'ninguna'}. Elegí otra fuerza o categoría en los filtros.`);
// Con "Sumados", Juntos y Libertario se leen como una sola fuerza en toda esta página.
const conSuma = () => S.suma && EN_SUMA.includes(S.espacio);
const nomVolat = () => conSuma() ? NOM_SUMA : NOM[S.espacio];
const nomGan = k => k === 'suma' ? NOM_SUMA : k === 'juntos' ? 'Juntos' : NOM[k] || k;
function ganadorVolat(sp) {
  if (!S.suma || sumaDe(sp) == null) return ganadorDe(sp);
  const otras = Object.fromEntries(Object.entries(sp).filter(([k]) => !EN_SUMA.includes(k)));
  return ganadorDe({ ...otras, suma: sumaDe(sp) });
}
function ganadoresDe(ci) {
  const filas = D.filas.filter(f => f.c === S.cargo && f.e === 'GENERAL' && f.ci === ci).sort((a, b) => a.a - b.a);
  const gan = filas.map(f => { const [k, v] = ganadorVolat(f.sp); return { a: f.a, k, v }; });
  const clave = conSuma() ? 'suma' : S.espacio;
  return { gan, gano: gan.filter(g => g.k === clave).length,
    compitio: filas.filter(f => (conSuma() ? sumaDe(f.sp) : f.sp[S.espacio]) != null).length,
    cambios: gan.filter((g, i) => i && g.k !== gan[i - 1].k).length };
}
const txtGano = g => g.compitio ? `${g.gano} de ${g.compitio}` : 's/d';
function pintarGanadores() {
  const cont = $('#ganadores'); cont.innerHTML = '';
  const datos = circuitos.map(ci => ({ ci, ...ganadoresDe(ci) }));
  const as = [...new Set(datos.flatMap(d => d.gan.map(g => g.a)))].sort();
  $('#ganadores-nota').textContent = `${S.cargo}, elecciones generales. «Ganó» cuenta solo las elecciones en que ${nomVolat()} tiene datos. Las alianzas cambian de nombre y de socios entre elecciones: un cambio de ganador también puede ser eso.`;
  if (!as.length) { cont.appendChild(vacio(`No hay elecciones generales de ${S.cargo}.`)); return; }
  const celda = g => {
    if (!g) return el('td', { class: 'sd', text: 's/d' });
    const p = el('i', { class: 'dot' });
    p.style.background = g.k === 'suma' ? `linear-gradient(135deg,${color('juntos')} 50%,${color('libertario')} 50%)` : color(g.k);
    return el('td', { class: 'izq' }, el('span', { class: 'gan' }, p, nomGan(g.k)), el('small', { text: fmt(g.v) + ' %' }));
  };
  const t = el('table', { class: 'tabla ganadores' },
    el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Circuito' }), as.map(a => el('th', { scope: 'col', class: 'izq', text: String(a) })),
      el('th', { scope: 'col', text: `Ganó ${conSuma() ? NOM_SUMA : nomGan(S.espacio)}` }), el('th', { scope: 'col', text: 'Cambios de ganador' }))),
    el('tbody', {}, datos.map(d => el('tr', {}, el('td', {}, etiquetaFila(d.ci)), as.map(a => celda(d.gan.find(g => g.a === a))),
      el('td', {}, el('strong', { text: txtGano(d) })), el('td', {}, el('strong', { text: String(d.cambios) }))))));
  cont.appendChild(el('div', { class: 'tabla-wrap' }, t));
}
function pintarSuma() {
  const cont = $('#suma-sel'); cont.innerHTML = '';
  cont.appendChild(selector('Juntos y Libertario', S.suma ? 'si' : 'no', [['no', 'Por separado'], ['si', 'Sumados']], v => {
    S.suma = v === 'si';
    pintarVolat(); pintarRango(); pintarHero();
    $('#suma-sel [aria-checked="true"]').focus({ preventScroll: true });
  }));
  $('#suma-nota').textContent = !S.suma ? 'Sumalos para ver si el voto salió de ese espacio o solo pasó de una fuerza a la otra.'
    : 'Es una suma nuestra para leer la serie, no una alianza. La excepción es 2025, cuando compartieron lista y los datos no los separan.'
      + (conSuma() ? '' : ` Elegiste ${NOM[S.espacio]}, así que solo cambia la tabla de ganadores.`);
}
// Provincial del 7/9/2025, votos por circuito: [LLA, Fuerza Patria, FIT, otros]. Copia de la publicación de la
// Provincia (datos_csv/provincial_2025_09_3f.csv), hoy dada de baja.
const SEPT = {
  '389': { sen: [4467, 3411, 498, 713], con: [4396, 3342, 527, 692] },
  '390': { sen: [6026, 4532, 629, 828], con: [5902, 4423, 669, 999] },
  '391': { sen: [24360, 20540, 2574, 2953], con: [23964, 19811, 2744, 4304] },
  '392': { sen: [2904, 3011, 314, 836], con: [2841, 2948, 322, 610] },
  '393': { sen: [13466, 13773, 1598, 2215], con: [13339, 13535, 1655, 2540] },
  '394': { sen: [14975, 17033, 1497, 2048], con: [14810, 16615, 1592, 2742] },
  '394A': { sen: [5371, 2601, 562, 724], con: [5274, 2559, 609, 798] },
  '395': { sen: [12880, 12177, 998, 1633], con: [12712, 11949, 1054, 1986] },
};
// De 2023 a 2025: siempre Diputado Nacional, la única categoría que se votó en los dos años. No depende de los filtros.
function pintarPuente() {
  const cont = $('#puente');
  if (cont.firstChild) return;
  const CG = 'Diputado Nacional', fa = filasDe('2023|GENERAL', CG), fb = filasDe('2025|GENERAL', CG);
  const partes = (sp, part) => { const d = sumaDe(sp); return { d, p: sp.peronismo, o: 100 - d - sp.peronismo, part }; };
  const total = f => partes(totalesEsp(f).pct, totalInd(f, 'part'));
  const ta = total(fa), tb = total(fb);
  const filas = circuitos.map(ci => {
    const a = fa.find(f => f.ci === ci), b = fb.find(f => f.ci === ci);
    return { ci, a: partes(a.sp, a.part), b: partes(b.sp, b.part) };
  }).sort((x, y) => (x.b.d - x.a.d) - (y.b.d - y.a.d));
  const celdas = (a, b) => ['d', 'p', 'o', 'part'].map(k => el('td', {}, el('span', { class: ptsClase(b[k] - a[k]), text: ptsTxt(b[k] - a[k]) }),
    el('small', { text: `${fmt(a[k])} → ${fmt(b[k])} %` })));
  cont.appendChild(el('div', { class: 'tabla-wrap' }, el('table', { class: 'tabla puente' },
    el('thead', {}, el('tr', {}, ['Circuito', 'Juntos + Libertario → LLA', 'Peronismo', 'Otras listas', 'Participación'].map(t => el('th', { scope: 'col', text: t })))),
    el('tbody', {}, el('tr', { class: 'total' }, el('td', { text: 'Todo el partido' }), celdas(ta, tb)),
      filas.map(f => el('tr', {}, el('td', {}, etiquetaFila(f.ci)), celdas(f.a, f.b)))))));
  $('#puente-nota').textContent = `Diputado Nacional, generales; no cambia con los filtros. Juntos y Libertario sumaban ${fmt(ta.d)} % en 2023 y su lista conjunta sacó ${fmt(tb.d)} % en 2025. Esa baja se parece a lo que subieron las otras listas, no el peronismo. Ordenado por la baja más grande.`;
  const dos = (l, p, marca) => el('td', {}, [['LLA', l, l > p, 'libertario'], ['Peronismo', p, p > l, 'peronismo']].map(([n, v, gana, k]) =>
    el('span', { class: gana ? 'gana' : null }, el('i', { class: 'dot', style: 'background:' + color(k) }), el('span', { class: 'nom', text: n + ' ' }), `${fmt(v)} %${marca || ''}`)));
  const sept = $('#sept'), pct = v => { const s = v.reduce((a, x) => a + x, 0); return [100 * v[0] / s, 100 * v[1] / s]; };
  // Total del partido: escrutinio definitivo de la Junta Electoral, distrito 118.
  sept.appendChild(el('tr', { class: 'total' }, el('td', { text: 'Todo el partido' }), dos(46.48, 42.23), dos(45.76, 41.19), dos(tb.d, tb.p)));
  circuitos.forEach(ci => {
    const o = fb.find(f => f.ci === ci).sp;
    sept.appendChild(el('tr', {}, el('td', {}, etiquetaFila(ci)), dos(...pct(SEPT[ci].sen), ci === '392' ? ' *' : ''), dos(...pct(SEPT[ci].con)), dos(o.libertario, o.peronismo)));
  });
}
function pintarVolat() {
  pintarPuente(); pintarSuma(); pintarGanadores();
  const cont = $('#volat'); cont.innerHTML = '';
  const st = statsVolat(conSuma()).sort((a, b) => (b.sd ?? -1) - (a.sd ?? -1)), con = st.filter(s => s.ok);
  EXP.volat = { nombre: `cuanto_vario_${S.cargo}_${conSuma() ? 'juntos_mas_libertario' : S.espacio}`.replace(/\s+/g, '_'),
    cols: ['circuito', 'localidades', 'cuanto_vario', 'desvio', 'cambio_pts', 'promedio', 'minimo', 'maximo', 'elecciones', 'anios', 'gano', 'cambios_de_ganador', 'ganadores'],
    filas: st.map(s => [s, ganadoresDe(s.ci)]).map(([s, g]) => [s.ci, compoCorta(s.ci), nivelVolat(s, st) || SIN_SERIE, s.sd, s.cambio, s.m, s.min, s.max, s.n, s.anios.join(' '), g.gano, g.cambios, g.gan.map(x => `${x.a} ${nomGan(x.k)}`).join(', ')]) };
  if (!con.length) {
    $('#volat-nota').textContent = `${nomVolat()}, ${S.cargo}.`;
    cont.appendChild(vacioVolat(st));
    return;
  }
  const max = Math.max(...con.map(s => s.sd)) || 1;
  const COL = { alta: '#c8694f', media: '#d9a83a', baja: '#4b9e7d' }, TXT = { alta: 'Alta', media: 'Media', baja: 'Baja' };
  const LECT = { alta: 'Entre los que más se movieron', media: 'Intermedio', baja: 'Entre los que menos se movieron' };
  cont.appendChild(el('div', { class: 'filas' }, st.map(s => {
    if (!s.ok) return filaSinSerie(s);
    const n = nivelVolat(s, st), g = txtGano(ganadoresDe(s.ci));
    return filaCirc(s.ci, pistaBarra(s.sd / max * 100, COL[n]), conCambio([el('span', { class: 'badge ' + n, text: TXT[n] }), ' ' + fmt(s.sd)], s, el('span', { class: 'gano', text: 'ganó ' + g })), '',
      () => [['Desvío estándar', fmt(s.sd) + ' pts'], [`Cambio ${s.anios[0]}–${s.anios.at(-1)}`, ptsTxt(s.cambio)], ['Promedio', fmt(s.m) + ' %'], ['Rango', fmt(s.min) + ' – ' + fmt(s.max) + ' %'], ['Ganó', g + ' elecciones'], ['Lectura', LECT[n]]]);
  })));
  $('#volat-nota').textContent = `${nomVolat()}, ${S.cargo}, generales de ${textoAnios(con)}. Alta, media y baja son tercios entre los circuitos. Cambio: último año menos el primero.`;
}
function pintarRango() {
  const cont = $('#rango'); cont.innerHTML = '';
  const st = statsVolat(conSuma()).sort((a, b) => (b.max ?? -1) - (a.max ?? -1)), con = st.filter(s => s.ok);
  if (!con.length) { cont.appendChild(vacioVolat(st)); return; }
  const top = Math.max(...con.map(s => s.max)) || 1;
  cont.appendChild(el('div', { class: 'filas' }, st.map(s => {
    if (!s.ok) return filaSinSerie(s);
    const x = v => 2 + v / top * 95, i = el('i'), u = el('u');
    i.style.cssText = `left:${x(s.min)}%;width:${x(s.max) - x(s.min)}%;background:${mezcla('#ffffff', color(S.espacio), 0.4)}`;
    u.style.cssText = `left:${x(s.m)}%;background:${color(S.espacio)}`;
    return filaCirc(s.ci, el('div', { class: 'pista' }, i, u), conCambio(`${fmt(s.min)} a ${fmt(s.max)}`, s), '',
      () => [['Mínimo', fmt(s.min) + ' %'], ['Promedio', fmt(s.m) + ' %'], ['Máximo', fmt(s.max) + ' %'], ['Amplitud', fmt(s.max - s.min) + ' pts'], [`Cambio ${s.anios[0]}–${s.anios.at(-1)}`, ptsTxt(s.cambio)]]);
  })));
}

// ---------------------------------------------------------------- comparador
function pintarComp() {
  const cont = $('#comp'); cont.innerHTML = ''; $('#comp-leyenda').innerHTML = '';
  const d1 = $('#c-desde').value, d2 = $('#c-hasta').value, cg = $('#c-cargo').value;
  if (!d1 || !d2 || !cg) return;
  const f1 = filasDe(d1, cg), f2 = filasDe(d2, cg);
  const datos = circuitos.map(ci => {
    const a = f1.find(x => x.ci === ci), b = f2.find(x => x.ci === ci);
    if (!a || !b) return null;
    return { ci, v1: a.sp[S.espacio] ?? null, v2: b.sp[S.espacio] ?? null, dif: difFuerza(b.sp, a.sp) };
  }).filter(Boolean).sort((x, y) => (y.dif ?? -1e9) - (x.dif ?? -1e9));
  EXP.comp = { nombre: `comparador_${d1}_${d2}_${cg}`.replace(/[|\s]+/g, '_'), cols: ['circuito', 'localidades', etiqueta(d1), etiqueta(d2), 'variacion_pts'],
    filas: datos.map(d => [d.ci, compoCorta(d.ci), d.v1, d.v2, d.dif]) };
  if (!datos.length) { cont.appendChild(vacio('No hay datos comparables para esa combinación: la categoría puede no existir en ambas elecciones.')); return; }
  if (datos.every(d => d.dif == null)) {
    const falta = [['v1', d1], ['v2', d2]].filter(([k]) => datos.every(d => d[k] == null)).map(([, e]) => etiqueta(e));
    cont.appendChild(vacio(`${NOM[S.espacio]} no tiene datos de ${cg} en ${falta.join(' ni en ')}: no hay variación para calcular. Elegí otra fuerza u otra elección.`));
    return;
  }
  const max = Math.max(...datos.map(d => Math.abs(d.dif ?? 0)), 1), pct = v => v == null ? 's/d' : fmt(v) + ' %';
  cont.appendChild(el('div', { class: 'filas' }, datos.map(d => filaCirc(d.ci, d.dif == null ? el('div') : pistaDiv(d.dif, max), ptsTxt(d.dif), ptsClase(d.dif),
    () => [[etiqueta(d1), pct(d.v1)], [etiqueta(d2), pct(d.v2)], ['Variación', ptsTxt(d.dif)], ['Localidades', compoCorta(d.ci)]]))));
}

// ---------------------------------------------------------------- título de cada pantalla
const CUANDO = () => S.tipo === 'PASO' ? `en las PASO ${S.anio}` : S.tipo === 'BALLOTAGE' ? `en el balotaje ${S.anio}` : `en ${S.anio}`;
const GRUPO = { mapa: 'mapa', part: 'part', padron: 'part', serie: 'serie', volat: 'serie', comp: 'serie', corte: 'serie', sim: 'sim' };
function pintarHero() {
  const fa = filasActual();
  let t, s = `${etiqueta(S.eleccion)}, ${S.cargo}.`;
  const vot = fa.reduce((a, f) => a + f.vot, 0);
  if (S.territorio) {
    const v = S.territorio;
    t = v.tipo === 'circuito' ? 'Circuito ' + v.id : nombreLoc(v.id);
    s = v.tipo === 'circuito' ? 'Resultado, perfil social y localidades que lo componen.' : 'En qué circuitos vota y quién ganó en cada uno.';
  } else if (S.vista === 'part') {
    const ind = indicador(), x = totalInd(fa, ind), fr = filasRef(), y = fr.length ? totalInd(fr, ind) : null;
    t = ind === 'part' ? `Votó el ${fmt(x)} % del padrón` : `El ${fmt(x)} % votó en blanco`;
    s += ' Sobre mesas escrutadas.' + (y == null ? '' : ` Son ${fmt(Math.abs(x - y))} puntos ${x < y ? 'menos' : 'más'} que en ${S.ref}.`);
  } else if (S.vista === 'padron') {
    const [a0, a1] = padronAnios(), c = 100 * (padronTotal(a1) / padronTotal(a0) - 1);
    t = a0 === a1 ? 'Cuántos electores hay en cada circuito' : `El padrón ${c >= 0 ? 'creció' : 'bajó'} ${fmt(Math.abs(c))} %`;
    s = a0 === a1 ? `Padrón ${a1}.` : `De ${fmtN(padronTotal(a0))} electores en ${a0} a ${fmtN(padronTotal(a1))} en ${a1}.`;
  } else if (S.vista === 'serie') { t = `${NOM[S.espacio]}, elección por elección`; s = `${S.cargo}, elecciones generales.`; }
  else if (S.vista === 'volat') { t = 'Cuánto varió la fuerza y quién ganó'; s = `${nomVolat()}, categoría ${S.cargo}.`; }
  else if (S.vista === 'comp') { t = 'Qué cambió entre dos elecciones'; s = `${NOM[S.espacio]}, por circuito.`; }
  else if (S.vista === 'corte') { t = 'Cuánto pesa la boleta local'; s = 'La lista del partido contra su propia boleta provincial o nacional.'; }
  else if (S.vista === 'sim') {
    t = $('#sim-esc').hidden ? '¿Y si cambia el voto en un circuito?' : '¿Y si van unidos o divididos?';
    s = `Base: ${etiqueta(S.eleccion)}, ${S.cargo}. No es una predicción, es aritmética sobre un resultado pasado.`;
  } else { t = `Así votó Tres de Febrero ${CUANDO()}`; s = `${S.cargo}. ${fmtN(vot)} votantes en ${fa.length} circuitos.`; }
  $('#hero-tit').textContent = t; $('#hero-sub').textContent = s;
  const g = S.territorio ? 'mapa' : GRUPO[S.vista];
  document.querySelectorAll('#grupos button').forEach(b => b.dataset.g === g ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  let n = 0;
  document.querySelectorAll('.tab').forEach(b => { b.hidden = GRUPO[b.id.slice(2)] !== g; if (!b.hidden) n++; });
  $('.tabs').hidden = n < 2;
}

// ---------------------------------------------------------------- resumen de la pantalla Mapa
const aniosCargo = () => [...new Set(D.filas.filter(f => f.e === S.tipo && f.c === S.cargo).map(f => f.a))].sort();
function pintarSpark() {
  const svg = $('#spark'), W = svg.clientWidth || 280, c = color(S.espacio);
  const p = aniosCargo().map(a => [a, totalesEsp(filasDe(a + '|' + S.tipo, S.cargo)).pct[S.espacio]]).filter(x => x[1] != null);
  svg.innerHTML = '';
  if (!p.length) return;
  const mx = Math.max(...p.map(q => q[1])) || 1, x = i => p.length < 2 ? W / 2 : 22 + i * (W - 44) / (p.length - 1), y = v => 82 - v / mx * 56;
  svg.setAttribute('viewBox', `0 0 ${W} 118`);
  svg.innerHTML = `<defs><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`
    + `<path d="M${x(0)} 90${p.map((q, i) => `L${x(i)} ${y(q[1])}`).join('')}L${x(p.length - 1)} 90Z" fill="url(#gs)"/><polyline points="${p.map((q, i) => x(i) + ',' + y(q[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>`
    + p.map((q, i) => {
      const on = q[0] === S.anio;
      return `<circle cx="${x(i)}" cy="${y(q[1])}" r="${on ? 7 : 4}" fill="${c}" stroke="#fff" stroke-width="2"/><text x="${x(i)}" y="112" text-anchor="middle" font-size="13" font-weight="${on ? 600 : 400}" fill="${on ? '#2f190b' : '#6c574a'}">${p.length > 5 ? '’' + String(q[0]).slice(2) : q[0]}</text>`
        + (p.length < 6 || on ? `<text x="${x(i)}" y="${y(q[1]) - 13}" text-anchor="middle" font-size="13" fill="#2f190b">${fmt(q[1])}</text>` : '');
    }).join('');
}
function pintarPuntos() {
  const svg = $('#puntos'), W = svg.clientWidth || 440, H = Math.max(430, svg.clientHeight), L = 40, base = color(S.espacio);
  const cis = filasActual().map(f => f.ci).sort((a, b) => circuitos.indexOf(a) - circuitos.indexOf(b));
  const as = aniosCargo().filter(a => a <= S.anio).slice(-4), tono = i => mezcla('#ffffff', base, 0.1 + ((i + 1 + 4 - as.length) / 4) ** 2 * 0.9);
  const cw = (W - L) / cis.length, n = 15, rh = (H - 46) / (n - 1), y = v => H - 32 - Math.min(70, Math.round(v / 5) * 5) / 5 * rh, r = Math.min(9, cw * 0.27, rh * 0.36);
  svg.innerHTML = ''; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  for (let i = 0; i < n; i++) {
    const yy = H - 32 - i * rh;
    if (i % 2 === 0) svg.appendChild(el('text', { x: 0, y: yy + 4, 'font-size': 13, fill: '#6c574a', text: i * 5 + ' %' }));
    cis.forEach((_, j) => svg.appendChild(el('circle', { cx: L + cw * (j + 0.5), cy: yy, r: r * 0.8, fill: '#f3f1ef' })));
  }
  cis.forEach((ci, j) => {
    const x = L + cw * (j + 0.5), filas = [];
    as.forEach((a, i) => {
      const v = filasDe(a + '|' + S.tipo, S.cargo).find(f => f.ci === ci)?.sp[S.espacio];
      if (v == null) return;
      filas.push([String(a), fmt(v) + ' %']);
      svg.appendChild(el('circle', { cx: x, cy: y(v), r, fill: tono(i) }));
    });
    svg.appendChild(el('text', { x, y: H - 6, 'text-anchor': 'middle', 'font-size': cw < 35 ? 11 : 13, fill: '#6c574a', text: ci }));
    const z = el('rect', { x: x - cw / 2, y: 0, width: cw, height: H, rx: 14, fill: 'transparent', style: 'cursor:pointer' });
    z.addEventListener('click', () => abrirCircuito(ci));
    svg.appendChild(conTip(z, 'Circuito ' + ci, () => filas.length ? filas : [['Sin datos', '']]));
  });
  $('#puntos-nota').textContent = `${NOM[S.espacio]}, ${S.cargo}. Cada punto redondea a 5 puntos porcentuales.`;
  const lg = $('#puntos-leyenda'); lg.innerHTML = '';
  as.forEach((a, i) => { const s = el('i', { class: 'sw' }); s.style.cssText = `border-radius:50%;background:${tono(i)}`; lg.appendChild(el('span', {}, s, String(a))); });
}
function pintarFichaCorta(id) {
  if (S.censo) { pintarFichaCenso(id); return; }
  const c = $('#ficha-corta');
  const fa = filasActual();
  const esLoc = S.capa === 'localidades';
  id = id || S.ultimo;
  let ci = esLoc ? (id && circuitoDominante(id)) : id;
  let f = fa.find(x => x.ci === ci);
  if (!f) {
    id = null;
    f = [...fa].sort((a, b) => (b.sp[S.espacio] || 0) - (a.sp[S.espacio] || 0))[0];
    if (!f) { c.innerHTML = ''; return; }
    ci = f.ci;
  }
  if (id) S.ultimo = id;
  const loc = esLoc && id;
  c.innerHTML = `<div><strong>${esc_(loc ? nombreLoc(id) : 'Circuito ' + ci)}</strong><small>${esc_(loc ? 'Datos del circuito ' + ci : localidades(ci))}</small></div>`
    + `<div><strong>${fmt(f.sp[S.espacio] || 0)} %</strong><small>${esc_(NOM[S.espacio])}</small></div><div><strong>${fmt(f.part)} %</strong><small>participación</small></div>`
    + `<div><strong>${fmtN(padronDe(S.anio, ci) || f.ele)}</strong><small>electores</small></div>`;
  const b = el('button', { type: 'button', class: 'btn', style: 'background:#fff', text: 'Abrir' });
  b.setAttribute('aria-label', loc ? 'Abrir ' + nombreLoc(id) : 'Abrir circuito ' + ci);
  b.addEventListener('click', () => loc ? abrirLocalidad(id) : abrirCircuito(ci));
  c.appendChild(b);
}
function pintarResumen() {
  const fa = filasActual(), fr = filasRef();
  if (!fa.length) return;
  const ta = totalesEsp(fa), tr = fr.length ? totalesEsp(fr) : null, F = NOM[S.espacio], v = ta.pct[S.espacio] || 0;
  const d = tr ? difFuerza(ta.pct, tr.pct) : null;
  $('#k-nom').textContent = F;
  $('#k-val').textContent = fmt(v) + ' %';
  $('#k-dif').innerHTML = !tr ? 'Sin elección de referencia' : d == null ? `Sin dato para comparar con ${esc_(etiqueta(refKey()))}` : `<b class="${ptsClase(d)}">${ptsTxt(d)}</b> contra ${esc_(etiqueta(refKey()))}`;
  const orden = Object.entries(ta.pct).sort((a, b) => b[1] - a[1]);
  $('#reparto-nota').textContent = `${fmtN(ta.pos)} votos positivos`;
  const rep = $('#reparto'); rep.innerHTML = '';
  orden.slice(0, 5).forEach(([k, x]) => {
    const elegible = ESPACIOS.some(e => e[0] === k), b = el('button', { type: 'button', class: 'reparto', 'aria-pressed': String(k === S.espacio) });
    if (!elegible) b.disabled = true;
    b.innerHTML = `<span><em style="font-style:normal">${esc_(NOM[k] || k)}</em>${fmt(x)} %</span><small>${fmtN(ta.votos[k] || 0)} votos</small><div class="ticks" aria-hidden="true">${Array.from({ length: 25 }, (_, i) => `<i${i < Math.round(x / 4) ? ` style="background:${color(k)}"` : ''}></i>`).join('')}</div>`;
    b.addEventListener('click', () => {
      $('#f-espacio').value = k; $('#f-espacio').dispatchEvent(new Event('change'));
      $('#reparto [aria-pressed="true"]')?.focus({ preventScroll: true });
    });
    rep.appendChild(b);
  });
  const gan = {}; fa.forEach(f => { const g = ganadorDe(f.sp)[0]; gan[g] = (gan[g] || 0) + 1; });
  const G = orden[0][0], N = fa.length, o = [...fa].sort((a, b) => (b.sp[S.espacio] || 0) - (a.sp[S.espacio] || 0));
  $('#dest-tit').textContent = gan[G] === N ? `${NOM[G] || G} ganó en los ${N} circuitos` : `${NOM[G] || G} ganó en ${gan[G] || 0} de ${N} circuitos`;
  $('#dest-txt').textContent = `${F} tuvo su mejor resultado en el ${o[0].ci}, con ${fmt(o[0].sp[S.espacio] || 0)}\u00a0%, y el más bajo en el ${o[N - 1].ci}, con ${fmt(o[N - 1].sp[S.espacio] || 0)}\u00a0%.`;
  const pad = padronTotal(S.anio), padR = S.ref ? padronTotal(S.ref) : 0;
  $('#col-nota').textContent = `Votantes sobre electores. Padrón ${S.anio}: ${fmtN(pad)}` + (padR ? `, ${signo(100 * (pad / padR - 1))} % contra ${S.ref}` : '');
  const as = aniosCargo();
  $('#columnas').innerHTML = as.map(a => {
    const p = totalInd(filasDe(a + '|' + S.tipo, S.cargo), 'part');
    return `<div class="${a === S.anio ? 'on' : ''}">${as.length > 5 ? Math.round(p) : fmt(p)}<i style="height:${p * 0.85}%"></i>${as.length > 5 ? '’' + String(a).slice(2) : a}</div>`;
  }).join('');
  pintarSpark(); pintarPuntos(); pintarFichaCorta();
}

// ---------------------------------------------------------------- mini mapa del simulador
// Se dibuja de nuevo con cada movimiento de los controles. El circuito elegido en el mapa queda marcado en su fila, y al revés.
let simSel = null;
function centroArea(geom, pr) {
  const anillos = (geom.type === 'Polygon' ? [geom.coordinates[0]] : geom.coordinates.map(p => p[0])).map(r => r.map(pr));
  let mejor = [0, 0], mayor = -1;
  anillos.forEach(r => {
    let a = 0, x = 0, y = 0;
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; });
    if (Math.abs(a) > mayor) { mayor = Math.abs(a); mejor = [x / (3 * a), y / (3 * a)]; }
  });
  return mejor;
}
function filaSim(ci, ...hijos) {
  const f = el('div', { class: 'sim-fila' + (simSel === ci ? ' sel' : ''), 'data-ci': ci }, ...hijos);
  const marca = on => document.querySelectorAll(`.mapa-sim [data-ci="${ci}"]`).forEach(p => p.classList.toggle('hover', on));
  f.addEventListener('mouseenter', () => marca(true));
  f.addEventListener('mouseleave', () => marca(false));
  f.addEventListener('focusin', () => elegirSim(ci));
  return f;
}
function elegirSim(ci, ir) {
  simSel = ci;
  document.querySelectorAll('.sim-fila').forEach(x => x.classList.toggle('sel', x.dataset.ci === ci));
  document.querySelectorAll('.mapa-sim .contorno').forEach(c => c.setAttribute('d', c.parentNode.querySelector(`[data-ci="${ci}"]`)?.getAttribute('d') || ''));
  if (!ir) return;
  const f = [...document.querySelectorAll(`.sim-fila[data-ci="${ci}"]`)].find(x => x.offsetParent);
  if (!f) return;
  f.scrollIntoView({ block: 'center', behavior: reducirMovimiento() ? 'auto' : 'smooth' });
  f.querySelector('input:not(:disabled)')?.focus({ preventScroll: true });
}
function mapaSim(cont, datos, ley, items) {
  cont.innerHTML = ''; ley.innerHTML = '';
  items.forEach(([c, t]) => { const i = el('i', { class: 'sw' }); if (c) i.style.background = c; ley.appendChild(el('span', {}, c ? i : null, t)); });
  if (!Object.keys(datos).length) { cont.appendChild(vacio('Sin datos para dibujar el mapa.')); return; }
  const W = cont.clientWidth || 400, H = Math.round(Math.min(W * 1.12, 460, Math.max(300, innerHeight - 320)));
  const geo = D.geo, pr = proyectar(geo, W, H);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Mapa de circuitos con el resultado simulado' });
  geo.features.forEach(f => {
    const ci = f.properties.circ, d = datos[ci];
    const p = el('path', { d: aPath(f.geometry, pr), fill: d ? d.fill : '#e8e4e0', 'data-ci': ci,
      tabindex: d ? '0' : '-1', role: 'button', 'aria-label': `Circuito ${ci}. ${d ? d.tip().map(x => x.join(' ')).join(', ') : 'Sin datos'}` });
    if (d) {
      conTip(p, 'Circuito ' + ci, d.tip);
      p.addEventListener('click', () => elegirSim(ci, true));
      p.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); elegirSim(ci, true); } });
    }
    svg.appendChild(p);
  });
  // El contorno va aparte y encima de todos: si fuera el borde del circuito, los vecinos lo taparían.
  svg.appendChild(el('path', { class: 'contorno', d: svg.querySelector(`[data-ci="${simSel}"]`)?.getAttribute('d') || '' }));
  const puestas = [], caja = (x, y, w) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - 10, y1: y + 1 });
  const choca = c => puestas.some(o => c.x0 < o.x1 && c.x1 > o.x0 && c.y0 < o.y1 && c.y1 > o.y0);
  const centros = geo.features.map(f => { const ci = f.properties.circ, [x, y] = centroArea(f.geometry, pr); puestas.push(caja(x, y - 1, ci.length * 8.5)); return [ci, x, y]; });
  centros.forEach(([ci, x, y]) => {
    const d = datos[ci];
    const tinta = d && esOscuro(d.fill) ? '#fff' : '#2f190b';
    svg.appendChild(el('text', { x, y: y - 1, 'text-anchor': 'middle', fill: tinta, class: 'n', text: ci }));
    // Si el porcentaje no entra, queda solo el número; el dato sigue en el recuadro al pasar o tocar.
    const c = caja(x, y + 13, 38);
    if (!d || choca(c)) return;
    puestas.push(c);
    svg.appendChild(el('text', { x, y: y + 13, 'text-anchor': 'middle', fill: tinta, text: d.txt }));
  });
  cont.appendChild(svg);
}
function pintarMapaEsc(r) {
  const datos = {}, ganados = {};
  r.circ.forEach(x => {
    const ps = r.cands.map(c => ({ c, p: 100 * x.v[c.id] / x.f.pos })).sort((a, b) => b.p - a.p);
    const ventaja = ps[0].p - (ps[1]?.p || 0);
    ganados[x.gan.id] = (ganados[x.gan.id] || 0) + 1;
    datos[x.f.ci] = { fill: mezcla(x.gan.col, '#ffffff', 0.55 * (1 - Math.min(ventaja, 20) / 20)), txt: fmt(ps[0].p) + ' %',
      tip: () => [...ps.map(q => [q.c.nom, fmt(q.p) + ' %']), ['Ventaja', fmt(ventaja) + ' pts'], ['Localidades', compoCorta(x.f.ci)]] };
  });
  mapaSim($('#esc-mapa'), datos, $('#esc-mapa-ley'),
    [...r.orden.map(c => [c.col, `${c.nom}: ${ganados[c.id] || 0} de ${r.circ.length}`]), [null, 'Más intenso, más ventaja']]);
}
function pintarMapaAjuste() {
  const filas = filasActual(), b = f => f.sp[S.espacio] || 0, datos = {};
  // La escala sale del resultado real y no se mueve con los ajustes: así el cambio se nota en el color.
  const lo = Math.min(...filas.map(b)) - 5, hi = Math.max(...filas.map(b)) + 5, col = color(S.espacio);
  const tono = v => mezcla('#f1ede9', col, 0.12 + 0.88 * Math.max(0, Math.min(1, (v - lo) / (hi - lo))));
  filas.forEach(f => {
    const v = Math.max(0, Math.min(100, b(f) + (ajustes[f.ci] ?? 0)));
    datos[f.ci] = { fill: tono(v), txt: fmt(v) + ' %',
      tip: () => [['Simulado', fmt(v) + ' %'], ['Resultado real', fmt(b(f)) + ' %'], ['Cambio', ptsTxt(v - b(f))], ['Localidades', compoCorta(f.ci)]] };
  });
  mapaSim($('#sim-mapa'), datos, $('#sim-mapa-ley'), [[tono(lo), `${fmt(Math.max(0, lo))} % o menos`], [tono(hi), `${fmt(hi)} % o más`], [null, NOM[S.espacio]]]);
}

// ---------------------------------------------------------------- mapa de referencia, al pie de Evolución
function pintarRef() {
  const caja = $('#ref-mapa');
  caja.hidden = GRUPO[S.vista] !== 'serie';
  if (caja.hidden) return;
  const geo = D.geo;
  $('#ref-nota').textContent = 'Son 8 circuitos, los mismos en todas las elecciones de 2011 a 2025.';
  const cont = $('#ref-svg'), lista = $('#ref-lista');
  cont.innerHTML = ''; lista.innerHTML = '';
  const W = cont.clientWidth || 560, H = Math.round(Math.min(W * 1.05, 540, Math.max(360, innerHeight - 270))), pr = proyectar(geo, W, H);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Mapa con el número de cada circuito. La lista de al lado dice qué localidades tiene cada uno.' });
  const contorno = el('path', { class: 'contorno', d: '' });
  const marcar = ci => {
    caja.querySelectorAll('[data-ci]').forEach(x => x.classList.toggle('sel', x.dataset.ci === ci));
    contorno.setAttribute('d', (ci && svg.querySelector(`path[data-ci="${ci}"]`)?.getAttribute('d')) || '');
  };
  const vincular = (nodo, ci) => {
    nodo.addEventListener('mouseenter', () => marcar(ci));
    nodo.addEventListener('mouseleave', () => marcar(null));
    nodo.addEventListener('click', () => marcar(ci));
    return nodo;
  };
  const fs = [...geo.features].sort((a, b) => a.properties.circ.localeCompare(b.properties.circ, 'es', { numeric: true }));
  fs.forEach(f => svg.appendChild(vincular(el('path', { d: aPath(f.geometry, pr), 'data-ci': f.properties.circ }), f.properties.circ)));
  svg.appendChild(contorno);
  fs.forEach(f => {
    const ci = f.properties.circ, [x, y] = centroArea(f.geometry, pr);
    svg.appendChild(el('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'n', 'data-ci': ci, text: ci }));
    const locs = (D.composicion[ci] || []).filter(l => l.pct >= 3).map(nomLoc).join(', ');
    lista.appendChild(vincular(el('li', { 'data-ci': ci }, el('b', { text: ci }), el('span', { text: locs || 'Sin localidad asignada' })), ci));
  });
  cont.appendChild(svg);
}
