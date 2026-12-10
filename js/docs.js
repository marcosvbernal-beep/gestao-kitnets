/* ---------- DOCUMENTOS (fotos e PDFs por morador, em abas) ---------- */
// DOCAPI: no PC fala com o programa; no celular fala com o PC pela rede.
const DOCAPI=window.api?{
  add:(mid,nome,bytes)=>window.api.docAdd(mid,nome,bytes),
  open:arq=>window.api.docOpen(arq),
  del:arq=>window.api.docDel(arq),
  thumb:arq=>window.api.docThumb(arq)
}:(REMOTO?{
  add:async(mid,nome,bytes)=>{const r=await fetch(syncUrl('/api/doc'),{method:'POST',headers:{'Authorization':'Bearer '+SY.codigo,'X-Mid':String(mid),'X-Nome':encodeURIComponent(nome)},body:bytes});if(!r.ok)throw new Error('doc');return r.json()},
  open:async arq=>{window.open(syncUrl('/api/doc')+'?arq='+encodeURIComponent(arq)+'&t='+encodeURIComponent(SY.codigo),'_blank');return true},
  del:async arq=>{const r=await fetch(syncUrl('/api/doc/del'),{method:'POST',headers:{'Authorization':'Bearer '+SY.codigo,'Content-Type':'application/json'},body:JSON.stringify({arq})});return r.ok},
  thumb:async arq=>syncUrl('/api/doc')+'?arq='+encodeURIComponent(arq)+'&t='+encodeURIComponent(SY.codigo)
}:null);
function docDelFisico(arq){return DOCAPI?DOCAPI.del(arq):null}
const DOCT = ['Contrato assinado', 'Contrato (minuta)', 'RG ou CNH', 'CPF', 'Comprovante de renda', 'Comprovante de residência', 'Documentos do fiador', 'Fotos da vistoria', 'Outros'];

function docObrig(m) {
  const o = ['Contrato assinado', 'RG ou CNH', 'CPF', 'Comprovante de renda'];
  if (m && m.garantia === 'Fiador') o.push('Documentos do fiador');
  return o;
}
function docsDe(mid, tipo) { return DB.docs.filter(d => d.moradorId == mid && (!tipo || d.tipo === tipo)); }
function docStatus(m) {
  const ob = docObrig(m); const faltam = ob.filter(t => !docsDe(m.id, t).length);
  return { total: ob.length, ok: ob.length - faltam.length, faltam };
}
function docResumo(m) {
  const s = docStatus(m); const n = docsDe(m.id).length;
  return `<span class="tag ${s.faltam.length ? 't-aberto' : 't-pago'}" title="${esc(s.faltam.length ? 'Faltam: ' + s.faltam.join(', ') : 'Documentos completos')}">${s.ok}/${s.total} essenciais • ${n} arquivo(s)</span>`;
}
function abrirDocs(mid) { S.docM = mid; go('docs'); }
function fmtTam(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
const ehImg = n => /\.(jpe?g|png|gif|bmp|webp)$/i.test(n || '');

function docsView() {
  const lista = DB.moradores.slice().sort((a, b) => (b.ativo - a.ativo) || a.kitnetId - b.kitnetId);
  if (!lista.length) return '<h2>Documentos</h2><p class="mut">Cadastre um morador primeiro (menu Moradores).</p>';
  if (!S.docM || !mById(S.docM)) S.docM = lista[0].id;
  if (!S.dtab || !DOCT.includes(S.dtab)) S.dtab = DOCT[0];
  const m = mById(S.docM); const ob = docObrig(m); const st = docStatus(m);
  const abas = DOCT.map((t, i) => {
    const n = docsDe(m.id, t).length;
    const cls = (t === S.dtab ? 'on ' : '') + (ob.includes(t) ? (n ? 'dok' : 'dfalta') : '');
    return `<button class="dt ${cls}" onclick="S.dtab=DOCT[${i}];render()"><span>${esc(t)}${ob.includes(t) ? ' *' : ''}</span><span class="cnt">${n}</span></button>`;
  }).join('');
  const cards = docsDe(m.id, S.dtab).sort((a, b) => b.id - a.id).map(d => `<div class="file">
  <div class="th" onclick="abrirArq(${d.id})" title="Abrir">${ehImg(d.nome) ? `<img data-arq="${esc(d.arq)}" alt="">` : (/\.pdf$/i.test(d.nome) ? '📄' : '📎')}</div>
  <div class="nm">${esc(d.nome)}</div><div class="mut" style="font-size:11px">${fmtD(d.data)} • ${fmtTam(d.tam || 0)}</div>
  <div class="row" style="margin-top:6px"><button class="sm" onclick="abrirArq(${d.id})">Abrir</button>
  <select onchange="moverDoc(${d.id},this.value)" title="Mover para outra aba" style="width:auto;font-size:12px">${DOCT.map(t => `<option ${t === d.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
  <button class="sm bad" onclick="excluirDoc(${d.id})" title="Excluir">×</button></div></div>`).join('');
  return `<h2>Documentos</h2>
 <div class="bar"><select onchange="S.docM=Number(this.value);render()">${lista.map(x => `<option value="${x.id}" ${x.id === m.id ? 'selected' : ''}>${esc(kn(x.kitnetId))} — ${esc(x.nome)}${x.ativo ? '' : ' (ex-morador)'}</option>`).join('')}</select>
 <button class="ghost" onclick="go('kitnet',${m.kitnetId})">Ver relatório da kitnet</button></div>
 ${!DOCAPI ? '<div class="warn">Anexar arquivos funciona apenas no programa instalado no computador ou no celular ligado a ele.</div>' : ''}
 ${st.faltam.length ? `<div class="warn">📋 <b>Faltam:</b> ${esc(st.faltam.join(', '))}. <span class="mut">(abas marcadas com *)</span></div>` : '<div class="card" style="margin-bottom:12px">✅ <b>Todos os documentos essenciais foram anexados.</b></div>'}
 <div class="docs"><div class="dtabs">${abas}</div>
 <div class="dmain"><h3 style="margin-top:0">${esc(S.dtab)}</h3>
  <label class="btnfile">＋ Anexar fotos / arquivos<input type="file" multiple accept="image/*,.pdf" onchange="anexar(Array.from(this.files));this.value=''"></label>
  <div class="drop" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');anexar(Array.from(event.dataTransfer.files))">Ou arraste as fotos e PDFs para cá</div>
  ${cards ? `<div class="files">${cards}</div>` : '<p class="mut">Nenhum arquivo nesta aba ainda.</p>'}
 </div></div>`;
}

async function anexar(files) {
  if (!DOCAPI) { alert('Anexar arquivos funciona apenas no programa instalado.'); return; }
  const mid = S.docM, tipo = S.dtab; const falhas = [];
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { falhas.push(f.name + ' (maior que 25 MB)'); continue; }
    if (!ehImg(f.name) && !/\.pdf$/i.test(f.name)) { falhas.push(f.name + ' (use foto ou PDF)'); continue; }
    try {
      const r = await DOCAPI.add(mid, f.name, new Uint8Array(await f.arrayBuffer()));
      if (r && r.ok) DB.docs.push({ id: uid(), moradorId: mid, tipo, nome: f.name, arq: r.arq, tam: r.tam, data: today() });
      else falhas.push(f.name);
    } catch (e) { falhas.push(f.name); }
  }
  save(); render();
  if (falhas.length) alert('Não consegui anexar: ' + falhas.join(', '));
}
function abrirArq(id) {
  const d = DB.docs.find(x => x.id == id); if (!d) return;
  if (!DOCAPI) return;
  DOCAPI.open(d.arq).then(ok => { if (!ok) alert('Não encontrei o arquivo no computador. Ele pode ter sido movido ou apagado.'); }).catch(() => alert('Não consegui abrir. No celular, o computador precisa estar ligado e na mesma rede.'));
}
function moverDoc(id, tipo) { const d = DB.docs.find(x => x.id == id); if (!d || !DOCT.includes(tipo)) return; d.tipo = tipo; save(); render(); }
async function excluirDoc(id) {
  const d = DB.docs.find(x => x.id == id); if (!d) return;
  if (!confirm('Excluir "' + d.nome + '" do computador? Isso não pode ser desfeito.')) return;
  try { await DOCAPI.del(d.arq); } catch (e) { /* segue */ }
  DB.docs = DB.docs.filter(x => x.id != id); save(); render();
}
function hidratarMiniaturas() {
  if (!DOCAPI) return;
  document.querySelectorAll('img[data-arq]').forEach(async i => {
    try { const u = await DOCAPI.thumb(i.dataset.arq); if (u) i.src = u; else i.replaceWith(document.createTextNode('🖼️')); } catch (e) { /* ignora */ }
  });
}
// evita que soltar um arquivo fora da área de anexo abra o arquivo no lugar do programa
['dragover', 'drop'].forEach(ev => document.addEventListener(ev, e => { if (!(e.target.closest && e.target.closest('.drop'))) e.preventDefault(); }));
