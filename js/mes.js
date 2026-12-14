/* ---------- FECHAR O MÊS, PAINEL DO DIA E CONFIGURAÇÕES ---------- */
const MESES_EXT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function nomeMesExt(m) { const [y, x] = m.split('-'); return MESES_EXT[Number(x) - 1] + '/' + y; }
function mesOff(n) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); }

/* situação de um mês: o que já está pronto e o que falta */
function statusMes(mes) {
  const falta = [], ok = [];
  const ativos = DB.moradores.filter(m => m.ativo);
  const semAl = ativos.filter(m => !DB.cobrancas.some(c => c.moradorId == m.id && c.tipo === 'Aluguel' && c.comp === mes));
  const rentGer = ativos.length - semAl.length;
  let temAlgo = rentGer > 0;
  if (!ativos.length) falta.push('cadastrar os moradores');
  else if (semAl.length) falta.push(rentGer ? semAl.length + ' aluguel(is) ainda não gerado(s)' : 'gerar os aluguéis');
  else ok.push('Aluguéis gerados (' + ativos.length + ')');
  tiposAtivos().forEach(t => {
    const esperado = cmKitnets(t).length; if (!esperado) return;
    const rows = cmRows(t.id, mes).filter(r => r.kitnetId != 0);
    if (!rows.length) { falta.push(t.nome + ': ainda não gerada'); return; }
    temAlgo = true;
    const pend = rows.filter(r => !r.cobId);
    if (!pend.length) { ok.push(t.nome + ': lançada'); return; }
    const tot = cmTotalRow(t.id, mes);
    if (t.modo === 'rateio' && !(tot && Number(tot.valor) > 0)) { falta.push(t.nome + ': informar o total da conta'); return; }
    const semValor = pend.filter(r => { const v = cmValor(t, r); return v == null || v <= 0; });
    falta.push(t.nome + ': ' + (semValor.length ? 'preencher ' + semValor.length + ' valor(es)' : 'lançar'));
  });
  return { falta, ok, temAlgo, fechado: ativos.length > 0 && !falta.length };
}
// mês que precisa de atenção: o atual, se ainda não foi fechado; senão o próximo
function mesAlvo() { const cur = mesOff(0); return statusMes(cur).fechado ? mesOff(1) : cur; }

function fecharMes(mes) {
  if (!DB.moradores.some(m => m.ativo)) { alert('Cadastre os moradores primeiro (menu Moradores).'); go('moradores'); return; }
  S.cmes = mes;
  gerarAlugueisMes(mes);
  cmGerar(true);
  go('contas');
}

/* ----- painel: situação do mês + avisos do dia ----- */
function painelMes() {
  const mes = mesAlvo(), st = statusMes(mes), atual = mes === mesOff(0);
  const dia = Number(DB.config.diaFechar) || 25, hoje = new Date().getDate();
  let quando = '', cls = '';
  if (st.fechado) { quando = 'Tudo certo por aqui. Próximo fechamento: dia ' + dia + '.'; cls = 'okc'; }
  else if (atual) { quando = '⚠️ Este mês ainda não foi fechado!'; cls = 'badc'; }
  else {
    const d = dia - hoje;
    if (d > 0) quando = 'Dia de fechar: dia ' + dia + ' (faltam ' + d + ' dia' + (d > 1 ? 's' : '') + ')';
    else if (d === 0) quando = '⏰ É HOJE o dia de fechar o mês (dia ' + dia + ')';
    else quando = '⏰ O dia de fechar era dia ' + dia + ', já pode fechar';
    if (d <= (Number(DB.config.diasAviso) || 3)) cls = 'warnc';
  }
  const lista = st.ok.map(x => `<div>✅ ${esc(x)}</div>`).concat(st.falta.map(x => `<div>⬜ ${esc(x)}</div>`)).join('');
  const rot = st.fechado ? '✅ ' + nomeMesExt(mes) + ' fechado' : (st.temAlgo ? '▶ CONTINUAR: ' + nomeMesExt(mes) : '▶ FECHAR O MÊS DE ' + nomeMesExt(mes).toUpperCase());
  const atualOk = !atual ? `<div class="mut" style="margin-bottom:6px">✅ ${esc(nomeMesExt(mesOff(0)))} já está fechado</div>` : '';
  return `<div class="mescard ${cls}">${atualOk}<div class="mesh"><div><div class="mest">${esc(nomeMesExt(mes))}</div><div class="mesq">${esc(quando)}</div></div>
   <button class="mesbtn ${st.fechado ? 'ghost' : ''}" onclick="fecharMes('${mes}')">${esc(rot)}</button></div>
   <div class="mesl">${lista || '<span class="mut">Nada configurado ainda.</span>'}</div>
   ${st.fechado ? `<div class="mut" style="margin-top:6px">Ver ou ajustar: <a href="#" onclick="S.cmes='${mes}';go('contas');return false">abrir o fechamento</a></div>` : ''}</div>`;
}
function blocoHoje() {
  const t = today(), it = [];
  const ab = DB.cobrancas.filter(c => !c.pagoEm), atr = ab.filter(c => c.venc < t);
  if (atr.length) it.push(['🔴', `${new Set(atr.map(c => c.moradorId)).size} morador(es) em atraso: ${fmtM(sum(atr, c => c.valor))}`, "go('cobrancas')"]);
  const hj = ab.filter(c => c.venc === t).length, am = ab.filter(c => c.venc === plus(1)).length, sem = ab.filter(c => c.venc > plus(1) && c.venc <= plus(7)).length;
  if (hj) it.push(['🟡', `${hj} cobrança(s) vence(m) hoje`, "go('cobrancas')"]);
  if (am) it.push(['🟡', `${am} cobrança(s) vence(m) amanhã`, "go('cobrancas')"]);
  if (sem) it.push(['🔵', `${sem} cobrança(s) vence(m) nos próximos 7 dias`, "go('cobrancas')"]);
  const dp = DB.despesas.filter(d => !d.pagoEm && d.venc <= plus(7));
  if (dp.length) it.push(['🧾', `${dp.length} conta(s) para você pagar até 7 dias: ${fmtM(sum(dp, d => d.valor))}`, "go('despesas')"]);
  DB.moradores.filter(m => m.ativo && proxReajuste(m) && proxReajuste(m) <= plus(30)).forEach(m => it.push(['📈', `Reajuste de ${m.nome} (${kn(m.kitnetId)}) em ${fmtD(proxReajuste(m))}`, `reajusteForm(${m.id})`]));
  DB.moradores.filter(m => m.ativo && m.fim && m.fim <= plus(30)).forEach(m => it.push(['📄', `Contrato de ${m.nome} (${kn(m.kitnetId)}) ${m.fim < t ? 'venceu' : 'vence'} em ${fmtD(m.fim)}`, `renovarForm(${m.id})`]));
  manutVencendo(15).slice(0, 4).forEach(x => it.push(['🔧', `${x.nome}: ${manutProx(x) < t ? 'atrasada desde ' : 'até '}${fmtD(manutProx(x))}`, "go('manutencao')"]));
  const sd = DB.moradores.filter(m => m.ativo && docStatus(m).faltam.length).length;
  if (sd) it.push(['📎', `${sd} morador(es) com documentos faltando`, "go('docs')"]);
  return `<div class="card hojec"><b>📌 Hoje, ${fmtD(t)}</b>${it.length ? it.map(x => `<div class="hj" onclick="${x[2]}"><span>${x[0]}</span> ${esc(x[1])}</div>`).join('') : '<div class="mut" style="margin-top:6px">Nada pendente hoje. 🎉</div>'}</div>`;
}

/* ----- aviso aos moradores depois de fechar o mês ----- */
let ZAP = { fila: [], i: 0 };
function listaAviso(mes) { return DB.moradores.filter(m => m.ativo && DB.cobrancas.some(c => c.moradorId == m.id && !c.pagoEm && c.comp === mes)); }
function posFechamento(mes) {
  const lista = listaAviso(mes), modo = DB.config.envioZap || 'um';
  const com = lista.filter(m => m.tel), sem = lista.filter(m => !m.tel);
  const n = DB.cobrancas.filter(c => c.comp === mes).length;
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">✅ ${esc(nomeMesExt(mes))} fechado!</h3>
  <p>${n} cobrança(s) criada(s) para ${lista.length} morador(es). Agora é só avisar.</p>
  ${modo === 'lote'
    ? `<div class="bar"><button class="wa" onclick="zapIniciar('${mes}')" ${com.length ? '' : 'disabled'}>📲 Avisar um por um em sequência (${com.length})</button></div><p class="mut">O programa abre a mensagem de cada morador no WhatsApp; você só aperta enviar e volta aqui para o próximo.</p>`
    : `<div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th></th></tr>${com.map(m => `<tr><td>${esc(kn(m.kitnetId))}</td><td>${esc(m.nome)}</td><td><button class="sm wa" onclick="previewMsg(${m.id},'lembrete')">📲 Avisar</button></td></tr>`).join('')}</table></div>`}
  ${sem.length ? `<div class="warn" style="margin-top:8px">Sem WhatsApp cadastrado: ${esc(sem.map(m => m.nome).join(', '))}.</div>` : ''}
  <p class="mut">Forma de envio: ${modo === 'lote' ? 'em sequência' : 'um a um'}. Para mudar, vá em <a href="#" onclick="closeM();go('config');return false">Configurações</a>.</p>
  <div class="row end"><button class="ghost" onclick="closeM()">Agora não</button></div></div></div>`;
}
function zapIniciar(mes) { ZAP = { fila: listaAviso(mes).filter(m => m.tel).map(m => m.id), i: 0 }; zapMostrar(); }
function zapMostrar() {
  if (ZAP.i >= ZAP.fila.length) { document.getElementById('modal').innerHTML = '<div class="ov"><div class="box"><h3 style="margin-top:0">🎉 Todos avisados!</h3><div class="row end"><button onclick="closeM()">Fechar</button></div></div></div>'; return; }
  const m = mById(ZAP.fila[ZAP.i]), txt = buildMsg(m, (ZAP.tipos || {})[m.id] || 'lembrete');
  if (txt === null) { ZAP.i++; zapMostrar(); return; }
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Aviso ${ZAP.i + 1} de ${ZAP.fila.length}: ${esc(m.nome)} (${esc(kn(m.kitnetId))})</h3>
  <textarea id="msgtxt" rows="10">${esc(txt)}</textarea>
  <div class="row end"><button class="ghost" onclick="closeM()">Parar</button><button class="ghost" onclick="ZAP.i++;zapMostrar()">Pular</button><button class="wa" onclick="zapEnviar()">📲 Abrir WhatsApp e ir para o próximo</button></div></div></div>`;
}
function zapEnviar() {
  const m = mById(ZAP.fila[ZAP.i]), txt = document.getElementById('msgtxt').value;
  m.ultimaMsg = today(); save();
  window.open(waLink(m.tel, txt), '_blank');
  ZAP.i++; zapMostrar();
}

/* ----- configurações ----- */
function cfgSet(k, v) {
  if (['diaFechar', 'diasAviso', 'jurosMes', 'multa', 'multaRescisoria', 'indice'].includes(k)) { v = parseFloat(String(v).replace(',', '.')); if (isNaN(v)) v = k === 'indice' ? '' : 0; }
  if (k === 'diaFechar') v = Math.min(28, Math.max(1, Math.round(v) || 25));
  if (k === 'encargosAuto') v = v !== 'nao';
  DB.config[k] = v; save(); render();
}
function configView() {
  const c = DB.config, ts = DB.tiposConta;
  const faltaLoc = ['locNome', 'locCpf', 'locEndereco', 'imovelEndereco', 'cidade'].filter(k => !String(c[k] || '').trim());
  const num = (k, l, extra) => `<label>${l}<input type="number" ${extra || ''} value="${c[k] ?? ''}" onchange="cfgSet('${k}',this.value)"></label>`;
  return `<h2>⚙️ Configurações</h2>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">📅 Fechamento do mês</h3><div class="grid">
  ${num('diaFechar', 'Dia do mês para fechar (cobranças do mês seguinte)', 'min="1" max="28"')}
  ${num('diasAviso', 'Destacar o aviso com antecedência de (dias)', 'min="0" max="15"')}
  <label class="full">Ao fechar o mês, avisar os moradores pelo WhatsApp<select onchange="cfgSet('envioZap',this.value)"><option value="um" ${(c.envioZap || 'um') === 'um' ? 'selected' : ''}>Um a um: eu escolho quem avisar</option><option value="lote" ${c.envioZap === 'lote' ? 'selected' : ''}>Em sequência: o programa abre um por um e eu só aperto enviar</option></select></label></div></div>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">🧾 Tipos de conta (água, luz, internet...)</h3>
  ${ts.length ? '<ul style="margin:0 0 8px;padding-left:20px">' + ts.map(t => `<li><b>${esc(t.nome)}</b> — ${esc(CM_MODOS[t.modo])}, vence dia ${t.dia || 10}${t.ativo === false ? ' <span class="mut">(desativado)</span>' : ''}</li>`).join('') + '</ul>' : '<p class="mut">Nenhum tipo criado. Eles aparecem automaticamente no fechamento do mês.</p>'}
  <button onclick="cmTipos()">Gerenciar tipos de conta</button></div>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">💰 Cobrança e reajuste</h3><div class="grid">
  ${num('multa', 'Multa por atraso (%)', 'step="0.1"')}${num('jurosMes', 'Juros por atraso (% ao mês)', 'step="0.1"')}<label>Somar multa e juros do aluguel atrasado nas mensagens<select onchange="cfgSet('encargosAuto',this.value)"><option value="sim" ${c.encargosAuto === false ? '' : 'selected'}>Sim, automaticamente</option><option value="nao" ${c.encargosAuto === false ? 'selected' : ''}>Não</option></select></label>${num('multaRescisoria', 'Multa por saída antecipada (nº de aluguéis)', 'step="0.5"')}${num('indice', 'Último índice de reajuste usado (%)', 'step="0.01"')}</div></div>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">🏠 Locador e imóvel</h3>
  ${faltaLoc.length ? '<div class="warn">Faltam dados para contrato e recibo (nome, CPF, endereços, cidade).</div>' : '<p class="mut">Dados preenchidos: ' + esc(c.locNome) + '.</p>'}
  <button onclick="configForm()">Editar dados do locador e do imóvel</button></div>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">💬 Mensagens do WhatsApp</h3>${editorMensagens()}</div>
 <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">📄 Contrato</h3><p class="mut">O texto do modelo de contrato é editado na tela Contratos.</p><button class="ghost" onclick="go('contratos')">Abrir Contratos</button></div>
 <div class="card"><h3 style="margin-top:0">📱 Celular, backup e senha</h3><div class="bar">${window.api ? '<button class="ghost" onclick="go(\'celular\')">📱 Usar no celular</button>' : ''}<button class="ghost" onclick="go('backup')">🛡️ Backup, dados e senha</button></div></div>`;
}
