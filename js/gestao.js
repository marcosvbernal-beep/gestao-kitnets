/* ---------- RELATÓRIO PARA O CONTADOR, GRÁFICOS, MANUTENÇÃO, INTERESSADOS, FOTOS NAS DESPESAS ---------- */
const MES_ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ehRec = c => c.pagoEm && c.forma !== 'Renegociado';

/* ----- relatório para o contador / imposto de renda ----- */
function irView() {
  const y = S.ry, anos = anosDisp(); if (!anos.includes(y)) anos.unshift(y);
  const rec = DB.cobrancas.filter(c => ehRec(c) && c.pagoEm.slice(0, 4) === y);
  const eAl = c => c.tipo === 'Aluguel' || c.tipo === 'Acordo' || c.tipo === 'Acerto de saída';
  const por = {}; rec.forEach(c => { const k = c.moradorId; const o = por[k] = por[k] || { m: mById(k) || { nome: '(morador removido)', cpf: '' }, al: Array(12).fill(0), outros: 0 }; if (eAl(c)) o.al[Number(c.pagoEm.slice(5, 7)) - 1] += c.valor; else o.outros += c.valor; });
  const linhas = Object.values(por).sort((a, b) => a.m.nome.localeCompare(b.m.nome));
  const tot = Array(12).fill(0); linhas.forEach(l => l.al.forEach((v, i) => tot[i] += v));
  const dp = {}; DB.despesas.filter(d => d.pagoEm && d.pagoEm.slice(0, 4) === y).forEach(d => dp[d.categoria] = (dp[d.categoria] || 0) + d.valor);
  window._ir = { y, linhas, tot, dp };
  const totAl = sum(tot), totOut = sum(linhas, l => l.outros), totDp = sum(Object.values(dp));
  return `<h2>Relatório para o contador — ${y}</h2>
  <div class="bar"><button class="ghost" onclick="go('relatorio')">← Relatório financeiro</button><label>Ano <select onchange="S.ry=this.value;render()">${anos.map(a => `<option ${a === y ? 'selected' : ''}>${a}</option>`).join('')}</select></label><button onclick="irCSV()">Exportar para Excel (CSV)</button><button class="ghost" onclick="window.print()">🖨️ Imprimir</button></div>
  <div class="cards"><div class="card"><div class="l">Aluguéis recebidos</div><div class="n green">${fmtM(totAl)}</div></div><div class="card"><div class="l">Reembolsos (água, luz, etc.)</div><div class="n">${fmtM(totOut)}</div></div><div class="card"><div class="l">Despesas pagas</div><div class="n">${fmtM(totDp)}</div></div></div>
  <h3>Aluguel recebido por morador, mês a mês</h3>
  <div class="wrap"><table><tr><th>Morador</th><th>CPF</th>${MES_ABR.map(x => `<th class="r">${x}</th>`).join('')}<th class="r">Total</th></tr>
  ${linhas.map(l => `<tr><td>${esc(l.m.nome)}</td><td>${esc(l.m.cpf || '—')}</td>${l.al.map(v => `<td class="r">${v ? v.toFixed(2).replace('.', ',') : ''}</td>`).join('')}<td class="r"><b>${fmtM(sum(l.al))}</b></td></tr>`).join('') || '<tr><td colspan="15" class="mut">Nada recebido neste ano.</td></tr>'}
  <tr><th colspan="2">Total</th>${tot.map(v => `<th class="r">${v ? v.toFixed(2).replace('.', ',') : ''}</th>`).join('')}<th class="r">${fmtM(totAl)}</th></tr></table></div>
  <h3>Despesas pagas por categoria</h3><div class="wrap"><table><tr><th>Categoria</th><th class="r">Total</th></tr>${Object.keys(dp).sort().map(k => `<tr><td>${esc(k)}</td><td class="r">${fmtM(dp[k])}</td></tr>`).join('') || '<tr><td colspan="2" class="mut">Nenhuma.</td></tr>'}</table></div>
  <p class="mut">Regime de caixa (conta na data do pagamento). Aluguéis de pessoa física a pessoa física podem exigir recolhimento mensal (carnê-leão), e nem toda despesa é dedutível. Leve esta planilha ao seu contador para confirmar.</p>`;
}
function irCSV() {
  const r = window._ir; if (!r) return;
  download('contador-' + r.y + '.csv', csv([['Morador', 'CPF', ...MES_ABR, 'Total aluguel', 'Reembolsos'], ...r.linhas.map(l => [l.m.nome, l.m.cpf || '', ...l.al.map(v => v.toFixed(2).replace('.', ',')), sum(l.al).toFixed(2).replace('.', ','), l.outros.toFixed(2).replace('.', ',')]), ['TOTAL', '', ...r.tot.map(v => v.toFixed(2).replace('.', ',')), sum(r.tot).toFixed(2).replace('.', ','), ''], [], ['Despesa (categoria)', 'Total'], ...Object.keys(r.dp).sort().map(k => [k, r.dp[k].toFixed(2).replace('.', ',')])]), 'text/csv;charset=utf-8');
}

/* ----- gráficos do painel ----- */
function graficosPainel() {
  const meses = []; for (let i = 11; i >= 0; i--) meses.push(mesOff(-i));
  const rec = meses.map(m => sum(DB.cobrancas.filter(c => ehRec(c) && c.pagoEm.slice(0, 7) === m), c => c.valor));
  const dsp = meses.map(m => sum(DB.despesas.filter(d => d.pagoEm && d.pagoEm.slice(0, 7) === m), d => d.valor));
  const max = Math.max(1, ...rec, ...dsp), W = 720, H = 190, base = 160, bw = 18, passo = W / 12;
  const barras = meses.map((m, i) => {
    const x = i * passo + passo / 2 - bw - 1, h1 = rec[i] / max * 140, h2 = dsp[i] / max * 140;
    return `<rect x="${x}" y="${base - h1}" width="${bw}" height="${h1}" fill="var(--ok)" rx="2"><title>${nomeMes(m)} recebido: ${fmtM(rec[i])}</title></rect><rect x="${x + bw + 2}" y="${base - h2}" width="${bw}" height="${h2}" fill="var(--warn)" rx="2"><title>${nomeMes(m)} despesas: ${fmtM(dsp[i])}</title></rect><text x="${x + bw}" y="${base + 16}" text-anchor="middle" font-size="11" fill="var(--mut)">${MES_ABR[Number(m.slice(5)) - 1]}</text>`;
  }).join('');
  const oc = DB.moradores.filter(m => m.ativo).length, tot = DB.kitnets.length, vac = tot - oc;
  const t = today(), atrasa = {};
  DB.cobrancas.filter(c => c.tipo === 'Aluguel' && c.venc >= plus(-365) && c.venc <= t).forEach(c => { const tarde = c.pagoEm ? c.pagoEm > c.venc : true; if (tarde && c.forma !== 'Renegociado') atrasa[c.moradorId] = (atrasa[c.moradorId] || 0) + 1; });
  const top = Object.keys(atrasa).map(id => [mById(id), atrasa[id]]).filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<h3>Últimos 12 meses</h3><div class="card"><svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:760px;height:auto;display:block" role="img" aria-label="Recebido e despesas por mês"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--bd)"/>${barras}</svg>
  <div class="mut" style="font-size:12px"><span style="color:var(--ok)">■</span> Recebido &nbsp; <span style="color:var(--warn)">■</span> Despesas pagas &nbsp; (passe o mouse ou toque na barra para ver o valor)</div></div>
  <div class="cards"><div class="card"><div class="l">Ocupação</div><div class="n ${vac ? 'amber' : 'green'}">${tot ? Math.round(oc / tot * 100) : 0}%</div><div class="l">${oc} ocupada(s), ${vac} vaga(s)</div></div>
  <div class="card" style="flex:2"><div class="l">Quem mais atrasou o aluguel (12 meses)</div>${top.length ? top.map(x => `<div>${esc(x[0].nome)} <span class="mut">(${esc(kn(x[0].kitnetId))})</span> — ${x[1]}x</div>`).join('') : '<div class="green">Ninguém atrasou. 👏</div>'}</div></div>`;
}

/* ----- manutenção programada ----- */
const MANUT_SUG = [['Limpeza da caixa d\'água', 6], ['Revisão dos extintores', 12], ['Dedetização', 6], ['Limpeza de calhas e telhado', 12], ['Revisão da parte elétrica', 24], ['Pintura das áreas comuns', 36]];
function manutProx(x) { if (!x.ultimo) return today(); const ym = addM(x.ultimo.slice(0, 7), Number(x.meses) || 6); return dueDate(ym, Number(x.ultimo.slice(8, 10)) || 1); }
function manutVencendo(dias) { return DB.manutencoes.filter(x => x.ativo !== false && manutProx(x) <= plus(dias)); }
function manutencaoView() {
  const l = DB.manutencoes.slice().sort((a, b) => manutProx(a).localeCompare(manutProx(b)));
  return `<h2>Manutenção programada</h2><p class="mut">Cadastre o que precisa ser feito de tempos em tempos. O programa avisa no painel quando estiver perto.</p>
  <div class="bar"><button onclick="manutForm()">+ Nova manutenção</button>${l.length ? '' : '<button class="ghost" onclick="manutSugestoes()">Adicionar sugestões comuns</button>'}</div>
  <div class="wrap"><table><tr><th>O quê</th><th>Onde</th><th>Repetir a cada</th><th>Última vez</th><th>Próxima</th><th></th></tr>
  ${l.map(x => { const p = manutProx(x), d = difDias(today(), p); return `<tr><td><b>${esc(x.nome)}</b>${x.obs ? `<div class="mut">${esc(x.obs)}</div>` : ''}</td><td>${esc(kn(x.kitnetId))}</td><td>${x.meses} mês(es)</td><td>${x.ultimo ? fmtD(x.ultimo) : '<span class="mut">nunca</span>'}</td><td class="${d < 0 ? 'red' : d <= 15 ? 'amber' : ''}">${fmtD(p)} <span class="mut">${d < 0 ? '(atrasada ' + -d + 'd)' : d === 0 ? '(hoje)' : '(em ' + d + 'd)'}</span></td>
  <td style="white-space:nowrap"><button class="sm ok" onclick="manutFeito(${x.id})">Fiz</button> <button class="sm ghost" onclick="manutHist(${x.id})">Histórico</button> <button class="sm ghost" onclick="manutForm(${x.id})">Editar</button> <button class="sm bad" onclick="manutDel(${x.id})">×</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="mut">Nada cadastrado ainda.</td></tr>'}</table></div>`;
}
function manutSugestoes() { MANUT_SUG.forEach(s => DB.manutencoes.push({ id: uid(), nome: s[0], kitnetId: 0, meses: s[1], ultimo: '', obs: '', hist: [] })); save(); render(); }
function manutForm(id) {
  const x = id ? DB.manutencoes.find(m => m.id == id) : { nome: '', kitnetId: 0, meses: 6, ultimo: '', obs: '' };
  openForm(id ? 'Editar manutenção' : 'Nova manutenção', [{ k: 'nome', l: 'O que fazer', full: 1 }, { k: 'kitnetId', l: 'Onde', t: 'select', o: kitOpts(true) }, { k: 'meses', l: 'Repetir a cada (meses)', t: 'number' }, { k: 'ultimo', l: 'Última vez que foi feito (vazio = nunca)', t: 'date' }, { k: 'obs', l: 'Observações (fornecedor, telefone…)', t: 'textarea', full: 1 }], x, o => {
    if (!String(o.nome).trim()) { alert('Diga o que deve ser feito.'); return false; }
    o.kitnetId = Number(o.kitnetId); o.meses = Math.max(1, Math.round(o.meses) || 1);
    if (id) Object.assign(x, o); else DB.manutencoes.push({ id: uid(), hist: [], ...o }); save();
  });
}
function manutFeito(id) {
  const x = DB.manutencoes.find(m => m.id == id);
  openForm('Registrar: ' + esc(x.nome), [{ k: 'data', l: 'Data em que foi feito', t: 'date' }, { k: 'valor', l: 'Quanto custou (R$, 0 se nada)', t: 'number' }, { k: 'obs', l: 'Quem fez / observações', full: 1 }], { data: today(), valor: 0, obs: '' }, o => {
    if (!o.data) { alert('Informe a data.'); return false; }
    x.ultimo = o.data; (x.hist = x.hist || []).push({ data: o.data, valor: o.valor, obs: o.obs });
    if (o.valor > 0 && confirm('Lançar ' + fmtM(o.valor) + ' também em Despesas e consertos (já como paga)?')) DB.despesas.push({ id: uid(), kitnetId: x.kitnetId, categoria: 'Conserto / manutenção', desc: x.nome, fornecedor: o.obs, valor: o.valor, venc: o.data, pagoEm: o.data, obs: '' });
    save();
  });
}
function manutHist(id) {
  const x = DB.manutencoes.find(m => m.id == id), h = (x.hist || []).slice().reverse();
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Histórico — ${esc(x.nome)}</h3>${h.length ? `<div class="wrap"><table><tr><th>Data</th><th class="r">Custo</th><th>Observações</th></tr>${h.map(i => `<tr><td>${fmtD(i.data)}</td><td class="r">${i.valor ? fmtM(i.valor) : '—'}</td><td>${esc(i.obs || '')}</td></tr>`).join('')}</table></div>` : '<p class="mut">Ainda não foi registrado nenhum serviço.</p>'}<div class="row end"><button class="ghost" onclick="closeM()">Fechar</button></div></div></div>`;
}
function manutDel(id) { if (!confirm('Excluir esta manutenção e o histórico dela?')) return; DB.manutencoes = DB.manutencoes.filter(m => m.id != id); save(); render(); }

/* ----- lista de interessados em alugar ----- */
function interessadosView() {
  const vagas = DB.kitnets.filter(k => !mAtivo(k.id)), l = DB.interessados.slice().sort((a, b) => (a.status === 'atendido') - (b.status === 'atendido') || b.data.localeCompare(a.data));
  const qtd = k => DB.interessados.filter(i => i.status !== 'atendido' && (i.kitnetId == 0 || i.kitnetId == k.id)).length;
  return `<h2>Interessados em alugar</h2>
  <div class="card"><b>Vagas agora:</b> ${vagas.length ? vagas.map(k => `${esc(k.nome)} <span class="mut">(${qtd(k)} interessado(s))</span>`).join(' • ') : '<span class="mut">nenhuma, tudo alugado</span>'}</div>
  <div class="bar" style="margin-top:12px"><button onclick="interForm()">+ Novo interessado</button></div>
  <div class="wrap"><table><tr><th>Nome</th><th>WhatsApp</th><th>Quer</th><th>Obs.</th><th>Desde</th><th></th></tr>
  ${l.map(i => `<tr style="${i.status === 'atendido' ? 'opacity:.55' : ''}"><td><b>${esc(i.nome)}</b> ${i.status === 'atendido' ? tag('pago').replace('pago', 'atendido') : ''}</td><td>${esc(i.tel || '')}</td><td>${i.kitnetId ? esc(kn(i.kitnetId)) : 'qualquer vaga'}${i.valorMax ? `<div class="mut">até ${fmtM(i.valorMax)}</div>` : ''}</td><td>${esc(i.obs || '')}</td><td>${fmtD(i.data)}</td>
  <td style="white-space:nowrap">${i.tel && i.status !== 'atendido' ? `<button class="sm wa" onclick="interAvisar(${i.id})">📲 Avisar vaga</button> ` : ''}<button class="sm ghost" onclick="interToggle(${i.id})">${i.status === 'atendido' ? 'Reabrir' : 'Atendido'}</button> <button class="sm ghost" onclick="interForm(${i.id})">Editar</button> <button class="sm bad" onclick="interDel(${i.id})">×</button></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Ninguém na lista.</td></tr>'}</table></div>`;
}
function interForm(id) {
  const x = id ? DB.interessados.find(i => i.id == id) : { nome: '', tel: '', kitnetId: 0, valorMax: 0, obs: '' };
  openForm(id ? 'Editar interessado' : 'Novo interessado', [{ k: 'nome', l: 'Nome' }, { k: 'tel', l: 'WhatsApp / telefone' }, { k: 'kitnetId', l: 'Qual kitnet quer', t: 'select', o: [[0, 'Qualquer vaga'], ...DB.kitnets.map(k => [k.id, k.nome])] }, { k: 'valorMax', l: 'Pode pagar até (R$)', t: 'number' }, { k: 'obs', l: 'Observações', t: 'textarea', full: 1 }], x, o => {
    if (!String(o.nome).trim()) { alert('Informe o nome.'); return false; }
    o.kitnetId = Number(o.kitnetId); if (id) Object.assign(x, o); else DB.interessados.push({ id: uid(), data: today(), status: 'aguardando', ...o }); save();
  });
}
function interAvisar(id) {
  const i = DB.interessados.find(x => x.id == id), vagas = DB.kitnets.filter(k => !mAtivo(k.id) && (!i.kitnetId || i.kitnetId == k.id));
  if (!vagas.length) { alert('Não há vaga que combine com o que ' + i.nome + ' procura agora.'); return; }
  const lista = vagas.map(k => k.nome + (k.valor ? ' — ' + fmtM(k.valor) : '')).join('\n');
  const txt = 'Olá, ' + i.nome.split(' ')[0] + '! Tudo bem? Surgiu vaga que você pediu:\n\n' + lista + '\n\nSe ainda tiver interesse, me avise que combinamos uma visita. Obrigado!';
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Mensagem para ${esc(i.nome)}</h3><textarea id="msgtxt" rows="8">${esc(txt)}</textarea><div class="row end"><button class="ghost" onclick="closeM()">Fechar</button><button class="ghost" onclick="copiar()">Copiar</button><button class="wa" onclick="window.open(waLink('${esc(i.tel)}',document.getElementById('msgtxt').value),'_blank');closeM()">📲 Abrir no WhatsApp</button></div></div></div>`;
}
function interToggle(id) { const i = DB.interessados.find(x => x.id == id); i.status = i.status === 'atendido' ? 'aguardando' : 'atendido'; save(); render(); }
function interDel(id) { if (!confirm('Tirar da lista?')) return; DB.interessados = DB.interessados.filter(i => i.id != id); save(); render(); }

/* ----- fotos e notas fiscais nas despesas e consertos ----- */
const DESP_PASTA = 5e9;
const docsDesp = id => DB.docs.filter(d => d.despesaId == id);
function anexosDesp(id) {
  const d = DB.despesas.find(x => x.id == id); if (!d) return; S.dspId = id;
  const l = docsDesp(id).sort((a, b) => b.id - a.id);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:720px"><h3 style="margin-top:0">Fotos e notas — ${esc(d.desc || d.categoria)}</h3>
  ${!DOCAPI ? '<div class="warn">Anexar arquivos funciona apenas no programa instalado no computador ou no celular ligado a ele.</div>' : `<label class="btnfile">＋ Anexar fotos / notas fiscais<input type="file" multiple accept="image/*,.pdf" onchange="anexarDesp(${id},Array.from(this.files));this.value=''"></label>`}
  ${l.length ? `<div class="files">${l.map(f => `<div class="file"><div class="th" onclick="abrirArq(${f.id})">${ehImg(f.nome) ? `<img data-arq="${esc(f.arq)}" alt="">` : (/\.pdf$/i.test(f.nome) ? '📄' : '📎')}</div><div class="nm">${esc(f.nome)}</div><div class="mut" style="font-size:11px">${fmtD(f.data)}</div><div class="row" style="margin-top:6px"><button class="sm" onclick="abrirArq(${f.id})">Abrir</button><button class="sm bad" onclick="excluirDocDesp(${f.id})">×</button></div></div>`).join('')}</div>` : '<p class="mut">Nenhum arquivo ainda.</p>'}
  <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button></div></div></div>`;
  hidratarMiniaturas();
}
async function anexarDesp(id, files) {
  if (!DOCAPI) return; const falhas = [];
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { falhas.push(f.name + ' (maior que 25 MB)'); continue; }
    if (!ehImg(f.name) && !/\.pdf$/i.test(f.name)) { falhas.push(f.name + ' (use foto ou PDF)'); continue; }
    try { const r = await DOCAPI.add(DESP_PASTA + id, f.name, new Uint8Array(await f.arrayBuffer())); if (r && r.ok) DB.docs.push({ id: uid(), moradorId: 0, despesaId: id, tipo: 'Despesa', nome: f.name, arq: r.arq, tam: r.tam, data: today() }); else falhas.push(f.name); } catch (e) { falhas.push(f.name); }
  }
  save(); anexosDesp(id); if (falhas.length) alert('Não consegui anexar: ' + falhas.join(', '));
}
async function excluirDocDesp(fid) {
  const f = DB.docs.find(x => x.id == fid); if (!f || !confirm('Excluir "' + f.nome + '"?')) return;
  try { await DOCAPI.del(f.arq); } catch (e) { /* segue */ }
  DB.docs = DB.docs.filter(x => x.id != fid); save(); anexosDesp(f.despesaId);
}
function apagarAnexosDesp(id) { docsDesp(id).forEach(d => { try { docDelFisico(d.arq); } catch (e) { /* segue */ } }); DB.docs = DB.docs.filter(d => d.despesaId != id); }
