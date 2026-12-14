/* ---------- EXTRAS: folha para imprimir/PDF, reajuste e renovação, recibo, relatório, vistoria ---------- */

/* ----- folha imprimível (reaproveita o modo de impressão do contrato) ----- */
function folhaAbrir(titulo, html, nomeArq, voltar) {
  window._folhaNome = nomeArq;
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:860px"><h3 style="margin-top:0">${esc(titulo)}</h3>
 <div id="contratoDoc" style="white-space:normal">${html}</div>
 <div class="row end"><button class="ghost" onclick="${voltar || 'closeM()'}">${voltar ? 'Voltar' : 'Fechar'}</button><button class="ghost" onclick="imprimirContrato()">🖨️ Imprimir</button><button onclick="folhaPdf()">📄 Salvar PDF</button></div></div></div>`;
}
async function folhaPdf() {
  if (!window.api) { imprimirContrato(); return; }
  document.body.classList.add('pc');
  await new Promise(r => setTimeout(r, 120));
  let r;
  try { r = await window.api.savePdf(window._folhaNome || 'Documento'); } catch (e) { r = { ok: false }; } finally { document.body.classList.remove('pc'); }
  if (r && r.ok) alert('PDF salvo! A pasta foi aberta para você.');
  else if (r && !r.cancel) alert('Não consegui gerar o PDF. Tente "Imprimir" e escolha "Salvar como PDF".');
}
const limpoNome = s => String(s || '').replace(/[^\p{L}\p{N} ]/gu, '').trim();

/* ----- reajuste anual e renovação ----- */
function addAnos(d, n) {
  const [y, m, x] = d.split('-').map(Number); const dt = new Date(y + n, m - 1, x);
  if (dt.getMonth() !== m - 1) dt.setDate(0);
  return iso(dt);
}
function proxReajuste(m) { const base = m.ultReajuste || m.inicio; return base ? addAnos(base, 1) : ''; }
function avisoReajustes() {
  const lim = plus(45);
  const l = DB.moradores.filter(m => m.ativo && proxReajuste(m) && proxReajuste(m) <= lim).sort((a, b) => proxReajuste(a).localeCompare(proxReajuste(b)));
  if (!l.length) return '';
  return `<h3>Reajustes de aluguel (próximos 45 dias ou atrasados)</h3><div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Aluguel atual</th><th>Reajuste em</th><th></th></tr>${l.map(m => `<tr><td>${esc(kn(m.kitnetId))}</td><td>${esc(m.nome)}</td><td>${fmtM(m.aluguel)}</td><td class="${proxReajuste(m) < today() ? 'red' : ''}">${fmtD(proxReajuste(m))}${proxReajuste(m) < today() ? ' (atrasado)' : ''}</td><td><button class="sm" onclick="reajusteForm(${m.id})">Reajustar</button></td></tr>`).join('')}</table></div>`;
}
function reajusteForm(mid) {
  const m = mById(mid); const p = proxReajuste(m) || today();
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Reajuste — ${esc(m.nome)} (${esc(kn(m.kitnetId))})</h3>
  <p class="mut">Aluguel atual: <b>${fmtM(m.aluguel)}</b> • Reajuste previsto: <b>${fmtD(p)}</b>${m.reajuste ? ' • Cláusula: ' + esc(m.reajuste) : ''}</p>
  <div class="grid"><label>Índice acumulado de 12 meses (%)<input id="rj_pct" type="number" step="0.01" value="${DB.config.indice || ''}" oninput="rjCalc('pct')" placeholder="ex.: 4,5"></label>
  <label>Novo aluguel (R$)<input id="rj_novo" type="number" step="0.01" value="${m.aluguel}" oninput="rjCalc('novo')"></label>
  <label>Vale a partir de<input id="rj_data" type="date" value="${p}"></label>
  <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input id="rj_abertas" type="checkbox" style="width:auto" checked> Atualizar também os aluguéis ainda em aberto a partir dessa data</label></div>
  <p class="mut">Consulte o índice do seu contrato (IGP-M, IPCA...) no site do IBGE ou da FGV. O programa só faz a conta.</p>
  <div class="row end"><button class="ghost" onclick="closeM()">Cancelar</button><button onclick="reajusteAplicar(${m.id},'${p}')">Aplicar reajuste</button></div></div></div>`;
  window._rjBase = m.aluguel; if (DB.config.indice) rjCalc('pct');
}
function rjCalc(de) {
  const b = Number(window._rjBase) || 0, pc = document.getElementById('rj_pct'), nv = document.getElementById('rj_novo');
  if (de === 'pct') nv.value = (Math.round(b * (1 + (parseFloat(pc.value) || 0) / 100) * 100) / 100).toFixed(2);
  else pc.value = b ? (Math.round(((parseFloat(nv.value) || 0) / b - 1) * 10000) / 100) : '';
}
function reajusteAplicar(mid, prev) {
  const m = mById(mid); const novo = parseFloat(document.getElementById('rj_novo').value); const data = document.getElementById('rj_data').value || prev;
  const pct = parseFloat(document.getElementById('rj_pct').value);
  if (!(novo > 0)) { alert('Informe o novo valor do aluguel.'); return; }
  m.historico = (m.historico || []).concat([{ data, de: m.aluguel, para: novo, pct: isNaN(pct) ? null : pct }]);
  if (document.getElementById('rj_abertas').checked)
    DB.cobrancas.filter(c => c.moradorId == m.id && c.tipo === 'Aluguel' && !c.pagoEm && c.comp >= data.slice(0, 7)).forEach(c => { c.valor = novo; });
  m.aluguel = novo; m.ultReajuste = prev;
  if (!isNaN(pct)) DB.config.indice = pct;
  save(); closeM();
}
function renovarForm(mid) {
  const m = mById(mid);
  openForm('Renovar contrato — ' + esc(m.nome), [{ k: 'fim', l: 'Novo fim do contrato', t: 'date' }], { fim: m.fim ? addAnos(m.fim, 1) : addAnos(today(), 1) }, o => {
    if (!o.fim) { alert('Informe a data.'); return false; }
    m.fim = o.fim; save();
  });
}

/* ----- recibo ----- */
function reciboHtml(c) {
  const m = mById(c.moradorId) || {}; const cf = DB.config;
  const ref = esc(c.tipo) + (c.desc ? ' (' + esc(c.desc) + ')' : '') + ' — ' + esc(kn(c.kitnetId)) + ', competência ' + nomeMes(c.comp);
  return `<div style="font-family:'Times New Roman',serif;font-size:13pt;line-height:1.6;text-align:left">
  <h2 style="text-align:center;margin:0 0 4px">RECIBO</h2><div style="text-align:center;font-size:16pt;font-weight:700;margin-bottom:18px">${fmtM(c.valor)}</div>
  <p>Recebi de <b>${esc(m.nome || '__________')}</b>${m.cpf ? ', CPF ' + esc(m.cpf) : ''}, a quantia de <b>${fmtM(c.valor)}</b> (${esc(valorExt(c.valor))}), referente a <b>${ref}</b>, com vencimento em ${fmtD(c.venc)}.</p>
  <p>Pagamento efetuado em <b>${fmtD(c.pagoEm)}</b>${c.forma ? ' por <b>' + esc(c.forma) + '</b>' : ''}. Dou plena e geral quitação do valor acima.</p>
  <p style="margin-top:28px">${esc(cf.cidade || '')}${cf.cidade ? ', ' : ''}${fmtD(c.pagoEm || today())}.</p>
  <div style="margin-top:46px;border-top:1px solid #000;width:320px;padding-top:4px">${esc(cf.locNome || 'Locador(a)')}<br>${cf.locCpf ? 'CPF ' + esc(cf.locCpf) : ''}</div></div>`;
}
function recibo(id) {
  const c = DB.cobrancas.find(x => x.id == id); if (!c || !c.pagoEm) return;
  if (!DB.config.locNome) alert('Dica: preencha seu nome e CPF em Contratos > "Dados do locador" para aparecerem no recibo.');
  const m = mById(c.moradorId) || {};
  folhaAbrir('Recibo — ' + (m.nome || ''), reciboHtml(c), 'Recibo ' + limpoNome(m.nome) + ' ' + nomeMes(c.comp).replace('/', '-') + ' ' + limpoNome(c.tipo));
}

/* ----- relatório financeiro ----- */
S.ry = today().slice(0, 4);
function relatorioView() {
  const y = S.ry; const mm = i => y + '-' + String(i).padStart(2, '0');
  const anos = anosDisp(); if (!anos.includes(y)) anos.unshift(y);
  const meses = []; for (let i = 1; i <= 12; i++) {
    const mes = mm(i);
    const cobr = DB.cobrancas.filter(c => (c.comp || c.venc).slice(0, 7) === mes);
    const rec = sum(DB.cobrancas.filter(c => c.pagoEm && c.forma !== 'Renegociado' && c.pagoEm.slice(0, 7) === mes), c => c.valor);
    const desp = sum(DB.despesas.filter(d => d.pagoEm && d.pagoEm.slice(0, 7) === mes), d => d.valor);
    const inad = sum(DB.cobrancas.filter(c => !c.pagoEm && c.venc.slice(0, 7) === mes && c.venc < today()), c => c.valor);
    meses.push({ mes, cobrado: sum(cobr, c => c.valor), rec, desp, res: rec - desp, inad });
  }
  const tot = meses.reduce((t, x) => ({ cobrado: t.cobrado + x.cobrado, rec: t.rec + x.rec, desp: t.desp + x.desp, res: t.res + x.res, inad: t.inad + x.inad }), { cobrado: 0, rec: 0, desp: 0, res: 0, inad: 0 });
  const porK = DB.kitnets.concat([{ id: 0, nome: 'Geral (prédio)' }]).map(k => {
    const rec = sum(DB.cobrancas.filter(c => c.kitnetId == k.id && c.pagoEm && c.forma !== 'Renegociado' && c.pagoEm.slice(0, 4) === y), c => c.valor);
    const desp = sum(DB.despesas.filter(d => d.kitnetId == k.id && d.pagoEm && d.pagoEm.slice(0, 4) === y), d => d.valor);
    const ab = sum(DB.cobrancas.filter(c => c.kitnetId == k.id && !c.pagoEm && c.venc.slice(0, 4) === y), c => c.valor);
    return { nome: k.nome, rec, desp, res: rec - desp, ab };
  }).filter(r => r.rec || r.desp || r.ab);
  window._rel = { meses, porK, y };
  return `<h2>Relatório financeiro</h2>
 <div class="bar"><label>Ano <select onchange="S.ry=this.value;render()">${anos.map(a => `<option ${a === y ? 'selected' : ''}>${a}</option>`).join('')}</select></label><button class="ghost" onclick="relatorioCSV()">Exportar para Excel (CSV)</button><button class="ghost" onclick="go('ir')">📑 Relatório para o contador</button></div>
 <div class="cards"><div class="card"><div class="l">Recebido em ${y}</div><div class="n green">${fmtM(tot.rec)}</div></div><div class="card"><div class="l">Despesas pagas</div><div class="n">${fmtM(tot.desp)}</div></div><div class="card"><div class="l">Resultado (caixa)</div><div class="n ${tot.res < 0 ? 'red' : 'green'}">${fmtM(tot.res)}</div></div><div class="card"><div class="l">Inadimplência (vencido e não pago)</div><div class="n red">${fmtM(tot.inad)}</div></div></div>
 <h3>Mês a mês</h3><div class="wrap"><table><tr><th>Mês</th><th class="r">Cobrado</th><th class="r">Recebido</th><th class="r">Despesas pagas</th><th class="r">Resultado</th><th class="r">Em atraso</th></tr>
 ${meses.map(x => `<tr><td>${nomeMes(x.mes)}</td><td class="r">${fmtM(x.cobrado)}</td><td class="r">${fmtM(x.rec)}</td><td class="r">${fmtM(x.desp)}</td><td class="r ${x.res < 0 ? 'red' : ''}">${fmtM(x.res)}</td><td class="r ${x.inad ? 'red' : ''}">${fmtM(x.inad)}</td></tr>`).join('')}
 <tr><th>Total</th><th class="r">${fmtM(tot.cobrado)}</th><th class="r">${fmtM(tot.rec)}</th><th class="r">${fmtM(tot.desp)}</th><th class="r">${fmtM(tot.res)}</th><th class="r">${fmtM(tot.inad)}</th></tr></table></div>
 <h3>Por kitnet</h3><div class="wrap"><table><tr><th>Kitnet</th><th class="r">Recebido</th><th class="r">Despesas</th><th class="r">Resultado</th><th class="r">Em aberto</th></tr>
 ${porK.map(r => `<tr><td>${esc(r.nome)}</td><td class="r">${fmtM(r.rec)}</td><td class="r">${fmtM(r.desp)}</td><td class="r ${r.res < 0 ? 'red' : ''}">${fmtM(r.res)}</td><td class="r">${fmtM(r.ab)}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Sem lançamentos neste ano.</td></tr>'}</table></div>
 <p class="mut">Valores por <b>regime de caixa</b> (conta quando foi pago). Para declaração de imposto de renda sobre aluguéis, use estes números como apoio e confirme com um contador.</p>`;
}
function relatorioCSV() {
  const r = window._rel; if (!r) return;
  download('relatorio-' + r.y + '.csv', csv([['Mês', 'Cobrado', 'Recebido', 'Despesas pagas', 'Resultado', 'Em atraso'], ...r.meses.map(x => [nomeMes(x.mes), x.cobrado, x.rec, x.desp, x.res, x.inad]), [], ['Kitnet', 'Recebido', 'Despesas', 'Resultado', 'Em aberto'], ...r.porK.map(x => [x.nome, x.rec, x.desp, x.res, x.ab])]), 'text/csv');
}

/* ----- vistoria de entrada e saída ----- */
const VIS_ITENS = ['Paredes e pintura', 'Piso', 'Teto', 'Porta de entrada e fechadura', 'Janelas e vidros', 'Instalação elétrica (tomadas, interruptores)', 'Chuveiro e box', 'Pia e torneiras', 'Vaso sanitário', 'Ralos e esgoto', 'Pia da cozinha / armários', 'Móveis e eletros que acompanham'];
const VIS_EST = ['Bom', 'Regular', 'Ruim', 'Danificado', 'Não tem'];
function vistoriasDe(mid) { return DB.vistorias.filter(v => v.moradorId == mid).sort((a, b) => a.data.localeCompare(b.data)); }
function vistoriaLista(mid) {
  const m = mById(mid); const l = vistoriasDe(mid);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Vistorias — ${esc(m.nome)} (${esc(kn(m.kitnetId))})</h3>
  ${l.length ? `<div class="wrap"><table><tr><th>Tipo</th><th>Data</th><th></th></tr>${l.map(v => `<tr><td>${esc(v.tipo)}</td><td>${fmtD(v.data)}</td><td style="white-space:nowrap"><button class="sm" onclick="vistoriaVer(${v.id})">Ver / imprimir</button> <button class="sm ghost" onclick="vistoriaForm(${mid},${v.id})">Editar</button> <button class="sm bad" onclick="vistoriaDel(${v.id})">×</button></td></tr>`).join('')}</table></div>` : '<p class="mut">Nenhuma vistoria registrada.</p>'}
  <div class="bar" style="margin-top:10px"><button onclick="vistoriaForm(${mid},0,'Entrada')">＋ Vistoria de entrada</button><button onclick="vistoriaForm(${mid},0,'Saída')">＋ Vistoria de saída</button><button class="ghost" onclick="closeM();abrirDocs(${mid})">📎 Fotos (aba "Fotos da vistoria")</button><button class="ghost" onclick="closeM()">Fechar</button></div>
  <p class="mut">Tire as fotos no celular e anexe em Documentos > <b>Fotos da vistoria</b>. Na saída, o programa compara com a entrada.</p></div></div>`;
}
function vistoriaForm(mid, id, tipo) {
  const v = id ? DB.vistorias.find(x => x.id == id) : { tipo: tipo || 'Entrada', data: today(), itens: VIS_ITENS.map(n => ({ n, e: 'Bom', o: '' })), obs: '' };
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:820px"><h3 style="margin-top:0">Vistoria de ${esc(v.tipo.toLowerCase())}</h3>
  <div class="grid"><label>Data<input id="vs_data" type="date" value="${v.data}"></label><label>Tipo<select id="vs_tipo"><option ${v.tipo === 'Entrada' ? 'selected' : ''}>Entrada</option><option ${v.tipo === 'Saída' ? 'selected' : ''}>Saída</option></select></label></div>
  <div class="wrap"><table><tr><th>Item</th><th>Estado</th><th>Observação</th></tr>${v.itens.map((it, i) => `<tr><td>${esc(it.n)}</td><td><select class="vs_e">${VIS_EST.map(e => `<option ${e === it.e ? 'selected' : ''}>${e}</option>`).join('')}</select></td><td><input class="vs_o" value="${esc(it.o)}" placeholder="riscos, manchas, defeitos..."></td></tr>`).join('')}</table></div>
  <label>Observações gerais<textarea id="vs_obs" rows="3">${esc(v.obs)}</textarea></label>
  <div class="row end"><button class="ghost" onclick="vistoriaLista(${mid})">Voltar</button><button onclick="vistoriaSalvar(${mid},${id || 0})">Salvar</button></div></div></div>`;
  window._vsItens = v.itens.map(i => i.n);
}
function vistoriaSalvar(mid, id) {
  const es = document.querySelectorAll('.vs_e'), os = document.querySelectorAll('.vs_o');
  const o = { moradorId: mid, tipo: document.getElementById('vs_tipo').value, data: document.getElementById('vs_data').value || today(), obs: document.getElementById('vs_obs').value, itens: window._vsItens.map((n, i) => ({ n, e: es[i].value, o: os[i].value })) };
  if (id) Object.assign(DB.vistorias.find(x => x.id == id), o); else DB.vistorias.push({ id: uid(), ...o });
  save(); vistoriaLista(mid);
}
function vistoriaDel(id) {
  const v = DB.vistorias.find(x => x.id == id); if (!v || !confirm('Excluir esta vistoria?')) return;
  DB.vistorias = DB.vistorias.filter(x => x.id != id); save(); vistoriaLista(v.moradorId);
}
function vistoriaVer(id) {
  const v = DB.vistorias.find(x => x.id == id); const m = mById(v.moradorId);
  const ent = v.tipo === 'Saída' ? vistoriasDe(v.moradorId).filter(x => x.tipo === 'Entrada').pop() : null;
  const ordem = e => VIS_EST.indexOf(e);
  const linhas = v.itens.map(it => {
    const e0 = ent ? (ent.itens.find(x => x.n === it.n) || {}) : null;
    const piorou = e0 && e0.e && ordem(it.e) > ordem(e0.e);
    return `<tr${piorou ? ' style="background:#fdeaea"' : ''}><td style="border:1px solid #999;padding:4px 6px">${esc(it.n)}</td>${ent ? `<td style="border:1px solid #999;padding:4px 6px">${esc(e0.e || '—')}${e0.o ? '<br><small>' + esc(e0.o) + '</small>' : ''}</td>` : ''}<td style="border:1px solid #999;padding:4px 6px"><b>${esc(it.e)}</b></td><td style="border:1px solid #999;padding:4px 6px">${esc(it.o)}${piorou ? ' <small>(piorou desde a entrada)</small>' : ''}</td></tr>`;
  }).join('');
  const cf = DB.config;
  const html = `<div style="font-family:'Times New Roman',serif;font-size:11.5pt;line-height:1.4;text-align:left">
  <h2 style="text-align:center;margin:0 0 6px">TERMO DE VISTORIA DE ${esc(v.tipo.toUpperCase())}</h2>
  <p><b>Imóvel:</b> ${esc(kn(m.kitnetId))}${cf.imovelEndereco ? ' — ' + esc(cf.imovelEndereco) : ''}<br><b>Locatário:</b> ${esc(m.nome)}${m.cpf ? ', CPF ' + esc(m.cpf) : ''}<br><b>Data:</b> ${fmtD(v.data)}</p>
  <table style="border-collapse:collapse;width:100%;font-size:10.5pt"><tr style="background:#eee"><th style="border:1px solid #999;padding:4px 6px;text-align:left">Item</th>${ent ? '<th style="border:1px solid #999;padding:4px 6px;text-align:left">Na entrada (' + fmtD(ent.data) + ')</th>' : ''}<th style="border:1px solid #999;padding:4px 6px;text-align:left">${ent ? 'Na saída' : 'Estado'}</th><th style="border:1px solid #999;padding:4px 6px;text-align:left">Observações</th></tr>${linhas}</table>
  ${v.obs ? `<p><b>Observações gerais:</b> ${esc(v.obs)}</p>` : ''}
  <p style="margin-top:34px">As partes declaram estar de acordo com o estado do imóvel descrito acima.</p>
  <div style="display:flex;gap:40px;margin-top:44px"><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(cf.locNome || 'Locador(a)')}<br>Locador(a)</div><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(m.nome)}<br>Locatário(a)</div></div></div>`;
  folhaAbrir('Vistoria — ' + m.nome, html, 'Vistoria ' + v.tipo + ' ' + limpoNome(m.nome), `vistoriaLista(${m.id})`);
}
