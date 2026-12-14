/* Mescla os dados entre PC e celular.
   Usado no programa do PC, no servidor e no celular. Regra: vale a alteração mais recente de cada registro. */
(function (g) {
  var COLS = ['kitnets', 'moradores', 'cobrancas', 'despesas', 'docs', 'tiposConta', 'contasMes', 'vistorias', 'acordos', 'manutencoes', 'interessados'];
  var UNITS = ['config', 'templates'];
  var TTL = 90 * 864e5;

  function u(r) { return (r && r.upd) || 0; }
  function strip(r) { var o = {}; for (var k in r) if (k !== 'upd') o[k] = r[k]; return JSON.stringify(o); }
  function unit(d, k) { return JSON.stringify(d[k] === undefined ? null : d[k]); }
  function same(x, y) {
    if (!x && !y) return true;
    return x === y || (!!x && !!y && u(x) === u(y) && strip(x) === strip(y));
  }

  // guarda o estado "limpo" para depois descobrir o que mudou
  function snapshot(db) {
    var s = { c: {}, units: {} };
    COLS.forEach(function (c) {
      s.c[c] = {};
      (db[c] || []).forEach(function (r) { s.c[c][r.id] = strip(r); });
    });
    UNITS.forEach(function (k) { s.units[k] = unit(db, k); });
    return s;
  }

  // marca a data de alteração dos registros mudados e registra o que foi apagado
  function marcar(db, snap) {
    var now = Date.now();
    db.del = db.del || [];
    COLS.forEach(function (c) {
      var atual = {};
      (db[c] || []).forEach(function (r) {
        atual[r.id] = true;
        if (snap.c[c][r.id] !== strip(r)) r.upd = now;
      });
      Object.keys(snap.c[c]).forEach(function (id) {
        if (!atual[id]) db.del.push({ c: c, id: Number(id), upd: now });
      });
    });
    UNITS.forEach(function (k) { if (snap.units[k] !== unit(db, k)) db[k + 'Upd'] = now; });
    return snapshot(db);
  }

  // a = base (servidor/arquivo), b = quem chega. Em empate, vale a.
  function mergeInfo(a, b, opt) {
    opt = opt || {};
    var out = {}, k;
    for (k in a) out[k] = a[k];
    if (opt.prefB) {
      for (k in b) {
        if (COLS.indexOf(k) < 0 && UNITS.indexOf(k) < 0 && k !== 'del' && k.slice(-3) !== 'Upd') out[k] = b[k];
      }
    }
    var dA = false, dB = false;
    var dels = {};
    [].concat(a.del || [], b.del || []).forEach(function (t) {
      var key = t.c + ':' + t.id;
      if (!dels[key] || t.upd > dels[key].upd) dels[key] = t;
    });
    COLS.forEach(function (c) {
      var am = {}, bm = {}, ids = {}, res = {};
      (a[c] || []).forEach(function (r) { am[r.id] = r; ids[r.id] = 1; });
      (b[c] || []).forEach(function (r) { bm[r.id] = r; ids[r.id] = 1; });
      Object.keys(ids).forEach(function (id) {
        var x = am[id], y = bm[id];
        var ch = (x && y) ? (u(y) > u(x) ? y : x) : (x || y);
        var t = dels[c + ':' + id];
        if (t && t.upd >= u(ch)) ch = null;
        if (ch) res[id] = ch;
        if (!same(ch, x)) dA = true;
        if (!same(ch, y)) dB = true;
      });
      out[c] = Object.keys(res).map(function (id) { return res[id]; });
    });
    UNITS.forEach(function (k) {
      var ua = a[k + 'Upd'] || 0, ub = b[k + 'Upd'] || 0;
      var win = ub > ua ? b : a;
      out[k] = win[k];
      out[k + 'Upd'] = win[k + 'Upd'] || 0;
      if (unit(out, k) !== unit(a, k)) dA = true;
      if (unit(out, k) !== unit(b, k)) dB = true;
    });
    var agora = Date.now();
    out.del = Object.keys(dels).map(function (key) { return dels[key]; }).filter(function (t) { return agora - t.upd < TTL; });
    return { db: out, difereDeA: dA, difereDeB: dB };
  }

  var api = { COLS: COLS, snapshot: snapshot, marcar: marcar, mergeInfo: mergeInfo, merge: function (a, b, o) { return mergeInfo(a, b, o).db; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  g.Merge = api;
})(typeof window !== 'undefined' ? window : globalThis);
