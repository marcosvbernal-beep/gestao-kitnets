/* ---------- BUSCA RÁPIDA e menu "Mais" ---------- */
let BUSCA = { itens: [], sel: 0 };
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function maisToggle(e) { if (e) e.stopPropagation(); document.body.classList.toggle('maisopen'); }
function buscaFechar() { const b = document.getElementById('buscares'); if (b) { b.classList.remove('on'); b.innerHTML = ''; } BUSCA.itens = []; }
function buscar(q) {
  const box = document.getElementById('buscares'); if (!box) return;
  q = semAcento(q).trim(); const dig = q.replace(/\D/g, '');
  if (!q) { buscaFechar(); return; }
  const it = [];
  DB.kitnets.forEach(k => { if (semAcento(k.nome).includes(q)) { const m = mAtivo(k.id); it.push({ t: '🏠 ' + k.nome, s: m ? m.nome : 'vaga', kid: k.id }); } });
  DB.moradores.forEach(m => {
    const hit = semAcento(m.nome).includes(q) || (dig.length >= 3 && (String(m.tel || '').replace(/\D/g, '').includes(dig) || String(m.cpf || '').replace(/\D/g, '').includes(dig)));
    if (hit) it.push({ t: '👤 ' + m.nome, s: kn(m.kitnetId) + (m.ativo ? '' : ' (ex-morador)'), kid: m.kitnetId });
  });
  BUSCA.itens = it.slice(0, 8); BUSCA.sel = 0;
  box.innerHTML = BUSCA.itens.length ? BUSCA.itens.map((x, i) => `<div class="${i === 0 ? 'sel' : ''}" onmousedown="buscaIr(${i})">${esc(x.t)} <small>${esc(x.s)}</small></div>`).join('') : '<div class="mut">Nada encontrado.</div>';
  box.classList.add('on');
}
function buscaIr(i) { const x = BUSCA.itens[i]; if (!x) return; const b = document.getElementById('busca'); if (b) { b.value = ''; b.blur(); } buscaFechar(); go('kitnet', x.kid); }
function buscaTecla(e) {
  const n = BUSCA.itens.length;
  if (e.key === 'Escape') { e.target.value = ''; buscaFechar(); e.target.blur(); }
  else if (e.key === 'Enter') { e.preventDefault(); buscaIr(BUSCA.sel); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
    e.preventDefault(); BUSCA.sel = (BUSCA.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
    document.querySelectorAll('#buscares div').forEach((d, i) => d.classList.toggle('sel', i === BUSCA.sel));
  }
}
document.addEventListener('keydown', e => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && !TRAVADO) { e.preventDefault(); const b = document.getElementById('busca'); if (b) b.focus(); } });
document.addEventListener('click', e => { if (!e.target.closest('#maisbox')) document.body.classList.remove('maisopen'); if (!e.target.closest('#busca') && !e.target.closest('#buscares')) buscaFechar(); });
