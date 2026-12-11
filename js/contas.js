/* ---------- CONTAS DO MÊS (tipos de conta configuráveis) ----------
   Você cria os tipos (Aluguel extra, Água, Luz, Internet...) e escolhe como cada um funciona.
   "Gerar o mês" cria as linhas; o que depende de valor fica aguardando até você preencher e lançar. */
const CM_MODOS = {
  fixo: 'Valor fixo todo mês',
  manual: 'Valor informado todo mês (cada kitnet)',
  leitura: 'Por leitura do relógio (leitura nova − anterior) × preço',
  rateio: 'Conta única dividida entre as kitnets'
};
const CM_DIV = { igual: 'Igual entre as kitnets ocupadas', consumo: 'Proporcional ao consumo de cada uma' };
S.cmes = today().slice(0, 7);

const tiposAtivos = () => DB.tiposConta.filter(t => t.ativo !== false);
const cmRows = (tid, mes) => DB.contasMes.filter(r => r.tipoId == tid && r.mes === mes);
const cmTotalRow = (tid, mes) => DB.contasMes.find(r => r.tipoId == tid && r.mes === mes && r.kitnetId == 0);
function cmKitnets(t) {
  const ids = (t.kitnetIds || []).map(Number);
  return DB.kitnets.filter(k => (!ids.length || ids.includes(k.id)) && mAtivo(k.id));
}
function cmAnt(t, r) {
  if (r.ant !== undefined && r.ant !== '' && r.ant !== null) return Number(r.ant) || 0;
  const prev = DB.contasMes.filter(x => x.tipoId == t.id && x.kitnetId == r.kitnetId && x.mes < r.mes && x.leitura !== '' && x.leitura != null).sort((a, b) => b.mes.localeCompare(a.mes))[0];
  return prev ? Number(prev.leitura) || 0 : 0;
}
function cmValor(t, r) {
  if (t.modo === 'fixo') return Number(t.valorFixo) || 0;
  if (t.modo === 'manual') return Number(r.valor) || 0;
  if (t.modo === 'leitura') {
    if (r.leitura === '' || r.leitura == null) return null;
    return Math.max(0, (Number(r.leitura) || 0) - cmAnt(t, r)) * (Number(t.preco) || 0);
  }
  if (t.modo === 'rateio') {
    const tot = cmTotalRow(t.id, r.mes); const total = tot ? Number(tot.valor) || 0 : 0;
    if (!total) return null;
    const rows = cmRows(t.id, r.mes).filter(x => x.kitnetId != 0);
    if (t.divisao === 'consumo') {
      const soma = rows.reduce((s, x) => s + (Number(x.consumo) || 0), 0);
      if (!soma || r.consumo === '' || r.consumo == null) return null;
      return Math.round(total * (Number(r.consumo) || 0) / soma * 100) / 100;
    }
    // igual: o último ajusta os centavos para fechar o total
    const i = rows.findIndex(x => x.id === r.id);
    const base = Math.floor(total / rows.length * 100) / 100;
    return i === rows.length - 1 ? Math.round((total - base * (rows.length - 1)) * 100) / 100 : base;
  }
  return null;
}

/* ----- gerar o mês ----- */
function cmGerar() {
  const mes = S.cmes; let n = 0, f = 0;
  if (!tiposAtivos().length) { alert('Crie primeiro os tipos de conta (botão "Configurar tipos de conta").'); return; }
  tiposAtivos().forEach(t => {
    cmKitnets(t).forEach(k => {
      if (DB.contasMes.some(r => r.tipoId == t.id && r.mes === mes && r.kitnetId == k.id)) return;
      DB.contasMes.push({ id: uid(), tipoId: t.id, mes, kitnetId: k.id, moradorId: mAtivo(k.id).id, leitura: '', ant: '', consumo: '', valor: '', cobId: 0 });
      n++;
    });
    if (t.modo === 'rateio' && !cmTotalRow(t.id, mes)) DB.contasMes.push({ id: uid(), tipoId: t.id, mes, kitnetId: 0, valor: '', cobId: 0, despId: 0 });
  });
  // valor fixo já lança direto
  tiposAtivos().filter(t => t.modo === 'fixo').forEach(t => cmRows(t.id, mes).filter(r => r.kitnetId != 0 && !r.cobId).forEach(r => { if (cmLancarRow(t, r, true)) f++; }));
  save();
  alert(n ? n + ' linha(s) criada(s) para ' + nomeMes(mes) + (f ? ' (' + f + ' de valor fixo já lançada(s) como cobrança)' : '') + '.' : 'Tudo de ' + nomeMes(mes) + ' já estava gerado.');
  render();
}

function cmLancarRow(t, r, quieto) {
  if (r.cobId) return false;
  const v = cmValor(t, r);
  if (v == null || v <= 0) return false;
  const m = mById(r.moradorId) || mAtivo(r.kitnetId);
  if (!m) return false;
  const id = uid();
  DB.cobrancas.push({ id, kitnetId: r.kitnetId, moradorId: m.id, comp: r.mes, tipo: t.nome, desc: t.modo === 'leitura' ? 'leitura ' + (r.leitura) : '', valor: Math.round(v * 100) / 100, venc: dueDate(r.mes, t.dia), pagoEm: '', forma: '', tipoId: t.id });
  r.cobId = id;
  if (!quieto) save();
  return true;
}
function cmLancar(tid) {
  const t = DB.tiposConta.find(x => x.id == tid); if (!t) return;
  let n = 0, falta = 0;
  cmRows(t.id, S.cmes).filter(r => r.kitnetId != 0 && !r.cobId).forEach(r => { if (cmLancarRow(t, r, true)) n++; else falta++; });
  const tot = cmTotalRow(t.id, S.cmes);
  if (t.modo === 'rateio' && t.lancarDespesa && tot && Number(tot.valor) > 0 && !tot.despId && n) {
    const d = { id: uid(), kitnetId: 0, categoria: t.nome, desc: 'Conta de ' + nomeMes(S.cmes), fornecedor: '', valor: Number(tot.valor), venc: dueDate(S.cmes, t.diaConta || t.dia), pagoEm: '', tipoId: t.id };
    DB.despesas.push(d); tot.despId = d.id;
  }
  save();
  alert(n ? n + ' cobrança(s) de ' + t.nome + ' lançada(s). Já aparecem em "Cobranças e mensagens".' + (falta ? '\n' + falta + ' ainda sem valor.' : '') : 'Nada para lançar: preencha os valores primeiro.');
  render();
}
function cmDesfazer(rid) {
  const r = DB.contasMes.find(x => x.id == rid); if (!r || !r.cobId) return;
  const c = DB.cobrancas.find(x => x.id == r.cobId);
  if (c && c.pagoEm) { alert('Essa cobrança já foi paga. Reabra o pagamento antes de desfazer.'); return; }
  if (!confirm('Desfazer o lançamento? A cobrança será removida e você poderá corrigir o valor.')) return;
  DB.cobrancas = DB.cobrancas.filter(x => x.id != r.cobId); r.cobId = 0; save(); render();
}
function cmSet(rid, campo, v) {
  const r = DB.contasMes.find(x => x.id == rid); if (!r) return;
  r[campo] = v === '' ? '' : (Number(String(v).replace(',', '.')));
  if (r[campo] !== '' && isNaN(r[campo])) r[campo] = '';
  save(); render();
}
function cmApagarMes(tid) {
  if (!confirm('Apagar as linhas ainda não lançadas deste tipo neste mês?')) return;
  DB.contasMes = DB.contasMes.filter(r => !(r.tipoId == tid && r.mes === S.cmes && !r.cobId && !r.despId));
  save(); render();
}

/* ----- tela ----- */
function cmInput(r, campo, ph, travado) {
  return `<input type="number" step="0.01" inputmode="decimal" style="width:110px" value="${r[campo] === '' || r[campo] == null ? '' : r[campo]}" placeholder="${ph || ''}" ${travado ? 'disabled' : ''} onchange="cmSet(${r.id},'${campo}',this.value)">`;
}
function cmBloco(t) {
  const mes = S.cmes, rows = cmRows(t.id, mes).filter(r => r.kitnetId != 0);
  const tot = cmTotalRow(t.id, mes);
  const cab = `<h3 style="margin-top:0">${esc(t.nome)} <span class="mut" style="font-weight:400;font-size:13px">— ${esc(CM_MODOS[t.modo])}${t.modo === 'rateio' ? ' (' + esc(CM_DIV[t.divisao || 'igual']) + ')' : ''} • vence dia ${t.dia || 5}</span></h3>`;
  if (!rows.length) return `<div class="card" style="margin-bottom:12px">${cab}<p class="mut">Sem linhas neste mês. Clique em "Gerar o mês".</p></div>`;
  const prox = rows.filter(r => !r.cobId);
  let topo = '';
  if (t.modo === 'rateio') {
    topo = `<div class="bar"><label>Total da conta de ${nomeMes(mes)} (R$) ${cmInput(tot || {}, 'valor', 'valor total', tot && (tot.despId || rows.some(r => r.cobId))).replace(`cmSet(undefined`, `cmSet(${tot ? tot.id : 0}`)}</label></div>`;
  }
  const linhas = rows.map(r => {
    const k = kn(r.kitnetId), m = mById(r.moradorId), v = cmValor(t, r), lan = !!r.cobId;
    let campos = '';
    if (t.modo === 'leitura') campos = `<td>${cmInput(r, 'ant', String(cmAnt(t, r)), lan)}</td><td>${cmInput(r, 'leitura', 'leitura atual', lan)}</td>`;
    else if (t.modo === 'manual') campos = `<td colspan="2">${cmInput(r, 'valor', 'valor', lan)}</td>`;
    else if (t.modo === 'rateio' && t.divisao === 'consumo') campos = `<td colspan="2">${cmInput(r, 'consumo', 'consumo', lan)}</td>`;
    else campos = '<td colspan="2" class="mut">—</td>';
    return `<tr><td>${esc(k)}</td><td>${esc(m ? m.nome : '')}</td>${campos}<td class="r">${v == null ? '<span class="mut">aguardando</span>' : fmtM(v)}</td><td>${lan ? '<span class="tag t-pago">lançada</span>' + ` <button class="sm ghost" onclick="cmDesfazer(${r.id})">Desfazer</button>` : '<span class="tag t-aberto">pendente</span>'}</td></tr>`;
  }).join('');
  const th = t.modo === 'leitura' ? '<th>Leitura anterior</th><th>Leitura atual</th>' : (t.modo === 'manual' ? '<th colspan="2">Valor do mês</th>' : (t.modo === 'rateio' && t.divisao === 'consumo' ? '<th colspan="2">Consumo</th>' : '<th colspan="2"></th>'));
  return `<div class="card" style="margin-bottom:12px">${cab}${topo}<div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th>${th}<th class="r">Valor</th><th>Situação</th></tr>${linhas}</table></div>
  <div class="bar" style="margin-top:8px">${prox.length ? `<button onclick="cmLancar(${t.id})">✅ Lançar como cobrança (${prox.length})</button><button class="ghost" onclick="cmApagarMes(${t.id})">Apagar linhas pendentes</button>` : '<span class="mut">Tudo lançado. Veja em "Cobranças e mensagens".</span>'}</div></div>`;
}
function contasView() {
  const ts = tiposAtivos();
  return `<h2>Contas do mês</h2>
 <div class="bar"><label>Mês <input type="month" value="${S.cmes}" onchange="S.cmes=this.value||S.cmes;render()"></label>
  <button onclick="cmGerar()">⚙️ Gerar o mês</button><button class="ghost" onclick="cmTipos()">Configurar tipos de conta</button></div>
 <p class="mut">Cada tipo de conta funciona como você configurou. O valor fixo é lançado sozinho; os outros ficam aguardando você preencher. Depois é só clicar em "Lançar como cobrança".</p>
 ${ts.length ? ts.map(cmBloco).join('') : '<div class="warn">Você ainda não criou nenhum tipo de conta. Clique em <b>Configurar tipos de conta</b> (há um botão com sugestões prontas).</div>'}`;
}
function avisoContas() {
  const ts = tiposAtivos(); if (!ts.length) return '';
  const mes = today().slice(0, 7); let faltaGerar = 0, aguard = 0;
  ts.forEach(t => {
    const rows = cmRows(t.id, mes).filter(r => r.kitnetId != 0);
    if (!rows.length) faltaGerar++;
    aguard += rows.filter(r => !r.cobId).length;
  });
  if (!faltaGerar && !aguard) return '';
  return `<div class="warn" style="cursor:pointer" onclick="S.cmes='${mes}';go('contas')">🧾 <b>Contas de ${nomeMes(mes)}:</b> ${faltaGerar ? faltaGerar + ' tipo(s) ainda não gerado(s). ' : ''}${aguard ? aguard + ' linha(s) aguardando valor/lançamento. ' : ''}Clique para abrir.</div>`;
}

/* ----- configurar tipos ----- */
function cmTipos() {
  const lista = DB.tiposConta.map(t => `<tr><td><b>${esc(t.nome)}</b>${t.ativo === false ? ' <span class="mut">(desativado)</span>' : ''}</td><td>${esc(CM_MODOS[t.modo])}</td><td>dia ${t.dia || 5}</td><td>${(t.kitnetIds || []).length ? (t.kitnetIds.length + ' kitnet(s)') : 'todas ocupadas'}</td><td style="white-space:nowrap"><button class="sm ghost" onclick="cmFormTipo(${t.id})">Editar</button> <button class="sm bad" onclick="cmDelTipo(${t.id})">×</button></td></tr>`).join('');
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Tipos de conta</h3>
  ${lista ? `<div class="wrap"><table><tr><th>Nome</th><th>Como funciona</th><th>Vence</th><th>Quem paga</th><th></th></tr>${lista}</table></div>` : '<p class="mut">Nenhum tipo criado ainda.</p>'}
  <div class="bar" style="margin-top:10px"><button onclick="cmFormTipo(0)">＋ Novo tipo de conta</button>${DB.tiposConta.length ? '' : '<button class="ghost" onclick="cmSugestoes()">Criar sugestões (Água, Luz, Internet)</button>'}<button class="ghost" onclick="closeM()">Fechar</button></div></div></div>`;
}
function cmSugestoes() {
  const base = { ativo: true, kitnetIds: [], dia: 10, valorFixo: 0, preco: 0, divisao: 'igual', lancarDespesa: false };
  DB.tiposConta.push({ id: uid(), ...base, nome: 'Água', modo: 'rateio', lancarDespesa: true });
  DB.tiposConta.push({ id: uid(), ...base, nome: 'Luz', modo: 'leitura', preco: 1 });
  DB.tiposConta.push({ id: uid(), ...base, nome: 'Internet', modo: 'fixo', valorFixo: 0 });
  save(); cmTipos();
}
function cmDelTipo(id) {
  if (!confirm('Excluir este tipo de conta? Cobranças já lançadas continuam existindo.')) return;
  DB.tiposConta = DB.tiposConta.filter(t => t.id != id);
  DB.contasMes = DB.contasMes.filter(r => r.tipoId != id || r.cobId || r.despId);
  save(); cmTipos();
}
function cmFormTipo(id) {
  const t = id ? DB.tiposConta.find(x => x.id == id) : { nome: '', modo: 'manual', valorFixo: 0, preco: 0, divisao: 'igual', dia: 10, kitnetIds: [], ativo: true, lancarDespesa: false };
  const ids = (t.kitnetIds || []).map(Number);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">${id ? 'Editar' : 'Novo'} tipo de conta</h3><div class="grid">
   <label>Nome<input id="ct_nome" value="${esc(t.nome)}" placeholder="Ex.: Água, Luz, Internet, Gás"></label>
   <label>Como funciona<select id="ct_modo" onchange="cmModoUI()">${Object.keys(CM_MODOS).map(k => `<option value="${k}" ${t.modo === k ? 'selected' : ''}>${esc(CM_MODOS[k])}</option>`).join('')}</select></label>
   <label id="ct_l_fixo">Valor fixo (R$ por kitnet)<input id="ct_fixo" type="number" step="0.01" value="${t.valorFixo || 0}"></label>
   <label id="ct_l_preco">Preço por unidade (R$ por kWh / m³)<input id="ct_preco" type="number" step="0.0001" value="${t.preco || 0}"></label>
   <label id="ct_l_div">Divisão da conta única<select id="ct_div">${Object.keys(CM_DIV).map(k => `<option value="${k}" ${(t.divisao || 'igual') === k ? 'selected' : ''}>${esc(CM_DIV[k])}</option>`).join('')}</select></label>
   <label id="ct_l_desp" class="full" style="display:flex;gap:8px;align-items:center"><input id="ct_desp" type="checkbox" style="width:auto" ${t.lancarDespesa ? 'checked' : ''}> Também registrar a conta total como despesa minha (eu pago a conta do prédio e cobro os moradores)</label>
   <label>Dia do vencimento (para o morador)<input id="ct_dia" type="number" min="1" max="31" value="${t.dia || 10}"></label>
   <label>Situação<select id="ct_ativo"><option value="1" ${t.ativo !== false ? 'selected' : ''}>Ativo</option><option value="0" ${t.ativo === false ? 'selected' : ''}>Desativado</option></select></label>
   <div class="full"><b>Quem paga este tipo?</b> <span class="mut">(deixe tudo desmarcado = todas as kitnets ocupadas)</span>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:4px;margin-top:6px">${DB.kitnets.map(k => `<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" class="ct_k" style="width:auto" value="${k.id}" ${ids.includes(k.id) ? 'checked' : ''}> ${esc(k.nome)}</label>`).join('')}</div></div>
  </div><div class="row end" style="margin-top:12px"><button class="ghost" onclick="cmTipos()">Voltar</button><button onclick="cmSalvarTipo(${id || 0})">Salvar</button></div></div></div>`;
  cmModoUI();
}
function cmModoUI() {
  const m = document.getElementById('ct_modo').value, sh = (i, v) => { const e = document.getElementById(i); if (e) e.style.display = v ? '' : 'none'; };
  sh('ct_l_fixo', m === 'fixo'); sh('ct_l_preco', m === 'leitura'); sh('ct_l_div', m === 'rateio'); sh('ct_l_desp', m === 'rateio');
}
function cmSalvarTipo(id) {
  const nome = document.getElementById('ct_nome').value.trim();
  if (!nome) { alert('Dê um nome ao tipo de conta.'); return; }
  const o = {
    nome, modo: document.getElementById('ct_modo').value,
    valorFixo: parseFloat(document.getElementById('ct_fixo').value) || 0, preco: parseFloat(document.getElementById('ct_preco').value) || 0,
    divisao: document.getElementById('ct_div').value, lancarDespesa: document.getElementById('ct_desp').checked,
    dia: Math.min(31, Math.max(1, parseInt(document.getElementById('ct_dia').value, 10) || 10)), ativo: document.getElementById('ct_ativo').value === '1',
    kitnetIds: Array.from(document.querySelectorAll('.ct_k:checked')).map(x => Number(x.value))
  };
  if (id) Object.assign(DB.tiposConta.find(x => x.id == id), o); else DB.tiposConta.push({ id: uid(), ...o });
  save(); cmTipos();
}
