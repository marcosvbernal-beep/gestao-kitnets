/* ---------- ROTINA DIÁRIA: recebimento rápido, recibo no WhatsApp, fila de mensagens, multa/juros,
   status dos dados, copiar despesas do mês anterior e filtros que lembram ---------- */

/* ----- multa e juros por atraso (só aluguel; configurável) ----- */
function encargosDe(c, ate) {
  const z = { multa: 0, juros: 0, total: 0, dias: 0 }, cf = DB.config; ate = ate || today();
  if (cf.encargosAuto === false || c.pagoEm || c.tipo !== 'Aluguel' || c.venc >= ate) return z;
  const dias = difDias(c.venc, ate), multa = r2(c.valor * (Number(cf.multa) || 0) / 100), juros = r2(c.valor * (Number(cf.jurosMes) || 0) / 100 * dias / 30);
  return { multa, juros, total: r2(multa + juros), dias };
}

/* ----- "Recebi": registrar pagamento num toque ----- */
function recebiForm(mid, ids) {
  const m = mById(mid) || {}, cs = abertasDe(mid); if (!cs.length) { alert('Não há nada em aberto para este morador.'); return; }
  const sel = (ids && ids.length ? ids : cs.map(c => c.id)).map(Number);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:600px"><h3 style="margin-top:0">✔ Recebi de ${esc(m.nome || '')} <span class="mut">(${esc(kn(m.kitnetId))})</span></h3>
  <div class="wrap"><table>${cs.map(c => { const e = encargosDe(c).total; return `<tr><td><input type="checkbox" class="rck" value="${c.id}" ${sel.includes(c.id) ? 'checked' : ''} onchange="recebiPrev(true)"></td><td>${esc(c.tipo)}${c.desc ? ' - ' + esc(c.desc) : ''} ${c.comp ? '<span class="mut">(' + nomeMes(c.comp) + ')</span>' : ''}</td><td class="${c.venc < today() ? 'red' : ''}">${fmtD(c.venc)}</td><td class="r">${fmtM(c.valor)}${e ? `<div class="red" style="font-size:12px">+ ${fmtM(e)} multa/juros</div>` : ''}</td></tr>`; }).join('')}</table></div>
  <div class="grid"><label>Data do pagamento<input id="rc_data" type="date" value="${today()}"></label>
  <label>Forma<select id="rc_forma">${['Pix', 'Dinheiro', 'Transferência', 'Boleto', 'Cartão'].map(f => `<option>${f}</option>`).join('')}</select></label>
  <label class="full" id="rc_encl">Multa e juros cobrados (R$) <span class="mut">— deixe 0 para perdoar</span><input id="rc_enc" type="number" step="0.01" value="0"></label></div>
  <p id="rc_tot" style="font-size:16px"></p>
  ${m.tel ? '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="rc_zap" checked style="width:auto"> Mandar o recibo pelo WhatsApp</label>' : ''}
  <div class="row end"><button class="ghost" onclick="closeM()">Cancelar</button><button class="ok" onclick="recebiOk(${mid})">Confirmar recebimento</button></div></div></div>`;
  recebiPrev(true);
}
function recebiSel() { return Array.from(document.querySelectorAll('.rck:checked')).map(k => DB.cobrancas.find(c => c.id == k.value)).filter(Boolean); }
function recebiPrev(reset) {
  const cs = recebiSel(), enc = r2(sum(cs, c => encargosDe(c, document.getElementById('rc_data').value || today()).total));
  const el = document.getElementById('rc_enc'); if (reset) el.value = enc;
  document.getElementById('rc_encl').style.display = enc > 0 || num('rc_enc') > 0 ? '' : 'none';
  document.getElementById('rc_tot').innerHTML = cs.length ? `Total recebido: <b>${fmtM(sum(cs, c => c.valor) + num('rc_enc'))}</b>` : '<span class="red">Marque o que foi pago.</span>';
}
function recebiOk(mid) {
  const cs = recebiSel(); if (!cs.length) { alert('Marque o que foi pago.'); return; }
  const data = document.getElementById('rc_data').value || today(), forma = document.getElementById('rc_forma').value, enc = num('rc_enc'), zap = !!(document.getElementById('rc_zap') || {}).checked;
  const ids = cs.map(c => c.id);
  cs.forEach(c => { c.pagoEm = data; c.forma = forma; });
  if (enc > 0) { const id = uid(); DB.cobrancas.push({ id, kitnetId: cs[0].kitnetId, moradorId: mid, comp: cs[0].comp || data.slice(0, 7), tipo: 'Multa / juros', desc: 'atraso', valor: r2(enc), venc: data, pagoEm: data, forma }); ids.push(id); }
  save(); closeM(); if (zap) reciboZap(ids);
}

/* ----- recibo pelo WhatsApp ----- */
function reciboZap(ids) {
  const cs = ids.map(i => DB.cobrancas.find(c => c.id == i)).filter(c => c && c.pagoEm); if (!cs.length) return;
  const m = mById(cs[0].moradorId) || {}; if (!m.tel) { alert('Cadastre o WhatsApp do morador para enviar o recibo.'); return; }
  const tot = sum(cs, c => c.valor), cf = DB.config;
  const txt = `Olá, ${String(m.nome || '').split(' ')[0]}! Recebi ${fmtM(tot)} (${valorExt(tot)}) por ${cs[0].forma || 'pagamento'} em ${fmtD(cs[0].pagoEm)}, referente a:\n${cs.map(c => `• ${c.tipo}${c.desc ? ' - ' + c.desc : ''}${c.comp ? ' (' + nomeMes(c.comp) + ')' : ''}: ${fmtM(c.valor)}`).join('\n')}\n\nObrigado! ✅ Esta mensagem vale como comprovante.${cf.locNome ? '\n— ' + cf.locNome : ''}`;
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box"><h3 style="margin-top:0">Recibo para ${esc(m.nome)}</h3><textarea id="msgtxt" rows="9">${esc(txt)}</textarea>
  <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button><button class="ghost" onclick="copiar()">Copiar</button><button class="wa" onclick="window.open(waLink('${esc(m.tel)}',document.getElementById('msgtxt').value),'_blank');closeM()">📲 Abrir no WhatsApp</button></div></div></div>`;
}

/* ----- fila "Mensagens de hoje" no painel ----- */
function filaMsgItens() {
  const da = Number(DB.config.diasAviso) || 3, out = [];
  devedores().forEach(x => {
    if (!x.m.tel) return; const ult = x.m.ultimaMsg || '';
    if (x.atr) { if (!ult || ult <= plus(-3)) out.push({ m: x.m, tipo: 'cobranca', motivo: 'atrasado há ' + x.dias + ' dia(s)', tot: x.tot + x.enc }); }
    else if (x.prox <= plus(da)) { if (!ult || ult <= plus(-(da + 1))) out.push({ m: x.m, tipo: 'lembrete', motivo: x.prox === today() ? 'vence hoje' : 'vence ' + fmtD(x.prox), tot: x.tot }); }
  });
  return out;
}
function filaMensagens() {
  const l = filaMsgItens();
  if (!l.length) return '<div class="card" style="margin-bottom:12px"><b>💬 Mensagens de hoje</b><div class="mut">Ninguém precisa de aviso agora.</div></div>';
  return `<div class="card" style="margin-bottom:12px"><div class="bar" style="margin:0 0 6px"><b style="flex:1">💬 Mensagens de hoje (${l.length})</b><button class="wa" onclick="zapFila()">📲 Enviar todas em sequência</button></div>
  ${l.map(x => `<div class="hj" style="display:flex;gap:8px;align-items:center"><span style="flex:1">${esc(x.m.nome)} <span class="mut">(${esc(kn(x.m.kitnetId))}) — ${esc(x.motivo)} — ${fmtM(x.tot)}</span></span><button class="sm ${x.tipo === 'cobranca' ? 'bad' : 'wa'}" onclick="previewMsg(${x.m.id},'${x.tipo}')">📲 ${x.tipo === 'cobranca' ? 'Cobrar' : 'Lembrar'}</button></div>`).join('')}</div>`;
}
function zapFila() { const l = filaMsgItens(); ZAP = { fila: l.map(x => x.m.id), i: 0, tipos: Object.fromEntries(l.map(x => [x.m.id, x.tipo])) }; zapMostrar(); }

/* ----- situação dos dados (backup e sincronização) ----- */
const diasDesde = iso => iso ? Math.floor((Date.now() - new Date(iso)) / 864e5) : null;
const haQuanto = iso => { const d = diasDesde(iso); if (d === null) return 'nunca'; if (d < 1) return 'hoje'; return d === 1 ? 'há 1 dia' : 'há ' + d + ' dias'; };
function cardDados() { return (window.api || REMOTO) ? '<div id="cardDados"></div>' : ''; }
async function cardDadosPreencher() {
  const el = document.getElementById('cardDados'); if (!el) return;
  const avisos = [], ok = [];
  if (window.api) {
    let i; try { i = await window.api.cfgInfo(); } catch (e) { return; }
    if (!document.getElementById('cardDados')) return;
    ok.push('cópia automática diária neste PC');
    if (!i.backupExtra) avisos.push('Seus dados estão <b>só neste PC</b>. Se ele estragar, tudo se perde. Ative o <b>backup extra</b> (por exemplo numa pasta do Google Drive).');
    else if (i.erroEspelho) avisos.push('O backup extra está com erro: ' + esc(i.erroEspelho));
    else if (diasDesde(i.ultimoEspelho) === null || diasDesde(i.ultimoEspelho) > 7) avisos.push('O backup extra não é atualizado ' + (i.ultimoEspelho ? haQuanto(i.ultimoEspelho) : 'ainda') + '. Confira a pasta escolhida.');
    else ok.push('backup extra ' + haQuanto(i.ultimoEspelho));
    if (i.ultimaSyncCel) ok.push('celular sincronizou ' + haQuanto(i.ultimaSyncCel));
  } else {
    if (!SY.codigo || !SY.endereco) avisos.push('Este celular ainda <b>não está conectado ao PC</b>: os dados estão só neste aparelho. Conecte em Mais ▾ → Sincronização.');
    else if (SY.estado === 'codigo') avisos.push('O código de acesso do PC mudou. Digite o novo em Mais ▾ → Sincronização.');
    else if (diasDesde(SY.ultima) === null || diasDesde(SY.ultima) >= 3) avisos.push('A última sincronização com o PC foi ' + haQuanto(SY.ultima) + '. Ligue o PC com o programa aberto e o servidor ligado.');
    else ok.push('sincronizado com o PC ' + haQuanto(SY.ultima));
  }
  el.innerHTML = avisos.length ? `<div class="warn" style="margin-bottom:12px">⚠️ ${avisos.join('<br>⚠️ ')}${window.api ? ' <button class="sm" onclick="go(\'backup\')">Abrir backup</button>' : ''}</div>` : `<div class="mut" style="margin-bottom:12px">🛡️ Dados protegidos: ${ok.join(' • ')}.</div>`;
}

/* ----- copiar despesas do mês anterior ----- */
function copiarDespForm() {
  const alvo = S.mes || today().slice(0, 7), ant = addM(alvo, -1);
  const orig = DB.despesas.filter(d => d.venc.slice(0, 7) === ant);
  if (!orig.length) { alert('Não há despesas em ' + nomeMes(ant) + ' para copiar.'); return; }
  const jaTem = d => DB.despesas.some(x => x.venc.slice(0, 7) === alvo && x.desc === d.desc && x.categoria === d.categoria && x.kitnetId == d.kitnetId);
  const avulsa = d => /conserto|reparo|obra|manuten/i.test(d.categoria + ' ' + d.desc);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:640px"><h3 style="margin-top:0">Copiar de ${nomeMes(ant)} para ${nomeMes(alvo)}</h3>
  <p class="mut">Marque as despesas que se repetem (internet, seguro, contador…). Elas entram como "a pagar", no mesmo dia do mês.</p>
  <div class="wrap"><table>${orig.map(d => `<tr><td><input type="checkbox" class="cdk" value="${d.id}" ${jaTem(d) || avulsa(d) ? '' : 'checked'}></td><td>${esc(kn(d.kitnetId))}</td><td>${esc(d.categoria)} — ${esc(d.desc)}${jaTem(d) ? ' <span class="amber">(já existe neste mês)</span>' : ''}</td><td class="r">${fmtM(d.valor)}</td></tr>`).join('')}</table></div>
  <div class="row end"><button class="ghost" onclick="closeM()">Cancelar</button><button onclick="copiarDespOk('${alvo}')">Copiar marcadas</button></div></div></div>`;
}
function copiarDespOk(alvo) {
  const ids = Array.from(document.querySelectorAll('.cdk:checked')).map(k => Number(k.value)); if (!ids.length) { alert('Marque ao menos uma.'); return; }
  ids.forEach(id => { const d = DB.despesas.find(x => x.id == id); if (!d) return; const { pagoEm, forma, ...resto } = d; DB.despesas.push({ ...resto, id: uid(), venc: dueDate(alvo, Number(d.venc.slice(8, 10))), pagoEm: '', forma: '' }); });
  save(); closeM();
}

/* ----- filtros que o programa lembra ----- */
(function () { try { const f = JSON.parse(localStorage.getItem('gk_filtros') || '{}'); ['status', 'kf', 'df'].forEach(k => { if (f[k] !== undefined && f[k] !== null) S[k] = f[k]; }); } catch (e) { /* sem armazenamento */ } })();
function salvarFiltros() { try { localStorage.setItem('gk_filtros', JSON.stringify({ status: S.status, kf: S.kf, df: S.df })); } catch (e) { /* ignora */ } }
const _aposAntes = typeof aposRender === 'function' ? aposRender : null;
window.aposRender = function () { if (_aposAntes) _aposAntes(); salvarFiltros(); cardDadosPreencher(); };
