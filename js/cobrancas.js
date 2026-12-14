/* ---------- COBRANÇAS E MENSAGENS (tudo na mesma tela) ---------- */
S.df = 'todos';

function fill(t, v) { return t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); }
function abertasDe(mid) { return DB.cobrancas.filter(c => c.moradorId == mid && !c.pagoEm).sort((a, b) => a.venc.localeCompare(b.venc)); }

function buildMsg(m, tipo) {
  const cs = abertasDe(m.id); if (!cs.length) return null;
  const prox = cs[0];
  let lista = cs.map(c => `• ${c.tipo}${c.desc ? ' - ' + c.desc : ''}${c.comp ? ' (' + nomeMes(c.comp) + ')' : ''}: ${fmtM(c.valor)} — venc. ${fmtD(c.venc)}${c.venc < today() ? ' (VENCIDO)' : ''}`).join('\n');
  const enc = sum(cs, c => encargosDe(c).total);
  if (enc > 0) lista += `\n• Multa e juros por atraso (${Number(DB.config.multa) || 0}% + ${Number(DB.config.jurosMes) || 0}% ao mês): ${fmtM(enc)}`;
  const tot = sum(cs, c => c.valor) + enc, pix = typeof pixBloco === 'function' ? pixBloco(tot, 'M' + m.id) : '';
  const tpl = DB.templates[tipo], tem = /\{pix\}/.test(tpl);
  const txt = fill(tpl, { nome: m.nome.split(' ')[0], kitnet: kn(m.kitnetId), valor: fmtM(prox.valor), vencimento: fmtD(prox.venc), lista, total: fmtM(tot), pix: pix.trim() });
  return tem ? txt : txt + pix;
}
function waLink(tel, txt) { let n = String(tel || '').replace(/\D/g, ''); if (n.length <= 11) n = '55' + n; return 'https://wa.me/' + n + '?text=' + encodeURIComponent(txt); }
function copiar() { const t = document.getElementById('msgtxt').value; if (window.api) { window.api.copy(t); alert('Copiado!'); } else navigator.clipboard.writeText(t).then(() => alert('Copiado!')); }

function previewMsg(mid, tipo) {
  const m = mById(mid); const txt = buildMsg(m, tipo);
  if (txt === null) { alert('Esse morador não tem nada em aberto.'); return; }
  if (!m.tel) { alert('Cadastre o WhatsApp do morador primeiro (menu Moradores > Editar).'); return; }
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Mensagem para ${esc(m.nome)} (${esc(m.tel)})</h3><textarea id="msgtxt" rows="12">${esc(txt)}</textarea>
 <p class="mut">Você pode editar o texto antes de enviar. Ao clicar em "Abrir no WhatsApp", a conversa abre com a mensagem pronta e você só aperta enviar.</p>
 <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button><button class="ghost" onclick="copiar()">Copiar</button><button class="wa" onclick="enviarWA(${mid})">📲 Abrir no WhatsApp</button></div></div></div>`;
}
function enviarWA(mid) {
  const m = mById(mid); const txt = document.getElementById('msgtxt').value;
  m.ultimaMsg = today(); save();
  window.open(waLink(m.tel, txt), '_blank');
  closeM();
}

function devedores() {
  return DB.moradores.filter(m => m.ativo).map(m => {
    const cs = abertasDe(m.id); if (!cs.length) return null;
    const venc = cs.filter(c => c.venc < today());
    const dias = venc.length ? Math.floor((new Date(today()) - new Date(venc[0].venc)) / 864e5) : 0;
    return { m, cs, atr: venc.length > 0, dias, enc: sum(cs, c => encargosDe(c).total), tot: sum(cs, c => c.valor), totAtr: sum(venc, c => c.valor), prox: cs[0].venc };
  }).filter(Boolean).sort((a, b) => (b.atr - a.atr) || (b.dias - a.dias) || a.prox.localeCompare(b.prox));
}

function cobrancasView() {
  const all = devedores();
  const lista = all.filter(x => S.df === 'todos' || (S.df === 'atrasado' && x.atr) || (S.df === 'semana' && x.prox <= plus(7)));
  const linhas = lista.map(x => {
    const itens = x.cs.slice(0, 3).map(c => `<div>${esc(c.tipo)}${c.desc ? ' - ' + esc(c.desc) : ''} <span class="mut">(${fmtD(c.venc)})</span> ${fmtM(c.valor)}</div>`).join('') + (x.cs.length > 3 ? `<div class="mut">+ ${x.cs.length - 3} item(ns)</div>` : '');
    const sit = x.atr ? `<span class="tag t-atrasado">atrasado ${x.dias} dia(s)</span>` : `<span class="tag t-aberto">vence ${fmtD(x.prox)}</span>`;
    return `<tr><td>${esc(kn(x.m.kitnetId))}</td>
 <td><b>${esc(x.m.nome)}</b>${x.m.tel ? '<div class="mut">' + esc(x.m.tel) + '</div>' : '<div class="red">sem WhatsApp cadastrado</div>'}</td>
 <td>${itens}</td><td>${sit}</td><td class="r"><b>${fmtM(x.tot)}</b>${x.enc ? `<div class="red" style="font-size:12px">+ ${fmtM(x.enc)} multa/juros</div>` : ''}</td>
 <td>${x.m.ultimaMsg ? fmtD(x.m.ultimaMsg) : '<span class="mut">—</span>'}</td>
 <td style="white-space:nowrap"><button class="sm ${x.atr ? 'ghost' : 'wa'}" onclick="previewMsg(${x.m.id},'lembrete')">📲 Lembrar</button> <button class="sm ${x.atr ? 'bad' : 'ghost'}" onclick="previewMsg(${x.m.id},'cobranca')">📲 Cobrar</button> <button class="sm ok" onclick="recebiForm(${x.m.id})">✔ Recebi</button> <button class="sm ghost" onclick="go('kitnet',${x.m.kitnetId})">Relatório</button>${x.atr ? ` <button class="sm ghost" onclick="acordoForm(${x.m.id})">🤝 Acordo</button>` : ''}</td></tr>`;
  }).join('');

  const cs = DB.cobrancas.filter(c => (!S.mes || (c.comp || c.venc.slice(0, 7)) === S.mes) && (!S.kf || c.kitnetId == S.kf) && (S.status === 'todos' || stCob(c) === S.status)).sort((a, b) => a.kitnetId - b.kitnetId || a.venc.localeCompare(b.venc));

  return `<h2>Cobranças e mensagens</h2>
 <div class="cards">
  <div class="card"><div class="l">Moradores com valores em aberto</div><div class="n">${all.length}</div></div>
  <div class="card"><div class="l">Total em atraso</div><div class="n red">${fmtM(sum(all, x => x.totAtr))}</div><div class="l">${all.filter(x => x.atr).length} morador(es)</div></div>
  <div class="card"><div class="l">Total em aberto (com a vencer)</div><div class="n amber">${fmtM(sum(all, x => x.tot))}</div></div>
 </div>
 <h3 style="margin-top:6px">Quem deve ou vai vencer</h3>
 <div class="bar">
  <select onchange="S.df=this.value;render()"><option value="todos" ${S.df === 'todos' ? 'selected' : ''}>Todos com valor em aberto</option><option value="atrasado" ${S.df === 'atrasado' ? 'selected' : ''}>Só os atrasados</option><option value="semana" ${S.df === 'semana' ? 'selected' : ''}>Atrasados + vencem em 7 dias</option></select>
  <button class="ghost" onclick="formCobranca()">+ Cobrança avulsa</button><button class="ghost" onclick="go('painel')">Fechar o mês (gerar cobranças)</button><button class="ghost" onclick="extratoAbrir()">📥 Dar baixa pelo extrato</button>
 </div>
 <div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Em aberto</th><th>Situação</th><th class="r">Total</th><th>Última msg</th><th>Enviar mensagem</th></tr>
 ${linhas || '<tr><td colspan="7" class="mut">Ninguém com pendência neste filtro. Para gerar as cobranças do mês, use o painel inicial.</td></tr>'}</table></div>
 <p class="mut">Clique em <b>Lembrar</b> ou <b>Cobrar</b>: a mensagem abre já preenchida com os dados do morador. Você revisa e o WhatsApp abre para enviar.</p>
 <h3>Todos os lançamentos</h3>
 <div class="bar">
  <input type="month" value="${S.mes}" onchange="S.mes=this.value;render()">
  <select onchange="S.status=this.value;render()">${['todos', 'aberto', 'atrasado', 'pago'].map(s => `<option ${S.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
  <select onchange="S.kf=Number(this.value);render()"><option value="0">Todas as kitnets</option>${DB.kitnets.map(k => `<option value="${k.id}" ${S.kf == k.id ? 'selected' : ''}>${esc(k.nome)}</option>`).join('')}</select>
 </div>
 <div class="cards"><div class="card"><div class="l">Total listado</div><div class="n">${fmtM(sum(cs, c => c.valor))}</div></div><div class="card"><div class="l">Pago</div><div class="n green">${fmtM(sum(cs.filter(c => c.pagoEm), c => c.valor))}</div></div><div class="card"><div class="l">Em aberto</div><div class="n amber">${fmtM(sum(cs.filter(c => !c.pagoEm), c => c.valor))}</div></div></div>
 ${tabCob(cs, true)}`;
}

function editorMensagens() {
  return `<details><summary>✏️ Editar as mensagens padrão</summary>
 <p class="mut">Variáveis: {nome} {kitnet} {valor} {vencimento} {lista} {total}</p>
 <div class="grid"><label class="full">Lembrete de vencimento<textarea id="tpl1" rows="4">${esc(DB.templates.lembrete)}</textarea></label>
 <label class="full">Cobrança de valores em aberto<textarea id="tpl2" rows="7">${esc(DB.templates.cobranca)}</textarea></label></div>
 <div class="row"><button onclick="salvarMsgs()">Salvar mensagens</button><button class="ghost" onclick="restaurarMsgs()">Restaurar originais</button></div></details>`;
}
function salvarMsgs() {
  DB.templates.lembrete = document.getElementById('tpl1').value;
  DB.templates.cobranca = document.getElementById('tpl2').value;
  save(); alert('Mensagens salvas.');
}
function restaurarMsgs() {
  if (confirm('Voltar as mensagens ao texto original?')) { DB.templates.lembrete = TPL.lembrete; DB.templates.cobranca = TPL.cobranca; save(); render(); }
}
