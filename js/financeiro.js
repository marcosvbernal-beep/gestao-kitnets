/* ---------- ACERTO DE SAÍDA, ACORDO DE DÍVIDA E BAIXA POR EXTRATO ---------- */
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const num = id => parseFloat(String((document.getElementById(id) || {}).value || '0').replace(',', '.')) || 0;
function diasMes(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
function addM(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function difDias(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }

/* ----- acerto de saída ----- */
function acertoCalc(m, saida) {
  const cf = DB.config, ym = saida.slice(0, 7);
  const jaCobrado = DB.cobrancas.some(c => c.moradorId == m.id && c.tipo === 'Aluguel' && (c.comp || '') === ym);
  const dia = Number(saida.slice(8, 10)) || 1;
  const prop = jaCobrado ? 0 : r2(m.aluguel * dia / diasMes(ym));
  let multa = 0;
  if (m.inicio && m.fim && saida < m.fim) {
    const tot = Math.max(1, difDias(m.inicio, m.fim)), rest = difDias(saida, m.fim);
    multa = r2((Number(cf.multaRescisoria) || 0) * m.aluguel * rest / tot);
  }
  return { jaCobrado, prop, multa };
}
function acertoDanos(m) {
  const v = vistoriasDe(m.id), s = v.filter(x => x.tipo === 'Saída').pop(), e = v.filter(x => x.tipo === 'Entrada').pop();
  if (!s || !e) return [];
  return s.itens.filter(it => { const e0 = e.itens.find(x => x.n === it.n); return e0 && VIS_EST.indexOf(it.e) > VIS_EST.indexOf(e0.e); }).map(it => it.n + ' (' + e.itens.find(x => x.n === it.n).e + ' → ' + it.e + ')');
}
function acertoForm(mid) {
  const m = mById(mid), saida = today(), c = acertoCalc(m, saida), cs = abertasDe(m.id), deb = sum(cs, x => x.valor), danos = acertoDanos(m);
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:640px"><h3 style="margin-top:0">Acerto de saída — ${esc(m.nome)} (${esc(kn(m.kitnetId))})</h3>
  <div class="grid"><label>Data de saída<input id="ac_data" type="date" value="${saida}" onchange="acertoRecalc(${mid})"></label>
  <label>Caução / depósito a devolver (R$)<input id="ac_cau" type="number" step="0.01" value="${Number(m.caucao) || 0}" oninput="acertoTot()"></label>
  <label>Aluguel proporcional dos dias no mês (R$)<input id="ac_prop" type="number" step="0.01" value="${c.prop}" oninput="acertoTot()"></label>
  <label>Multa por saída antes do fim do contrato (R$)<input id="ac_multa" type="number" step="0.01" value="${c.multa}" oninput="acertoTot()"></label>
  <label class="full">Danos / reparos a descontar (R$)<input id="ac_danos" type="number" step="0.01" value="0" oninput="acertoTot()"></label></div>
  <p class="mut" id="ac_dica">${c.jaCobrado ? 'O aluguel deste mês já foi cobrado, então o proporcional começou em zero.' : ''}${danos.length ? '<br><b>A vistoria de saída mostra piora em:</b> ' + esc(danos.join('; ')) + '.' : (vistoriasDe(m.id).some(x => x.tipo === 'Saída') ? '' : '<br>Dica: faça a vistoria de saída (em Moradores) para comparar com a de entrada.')}</p>
  <p>Valores em aberto hoje: <b>${fmtM(deb)}</b> ${cs.length ? '<span class="mut">(' + cs.length + ' cobrança(s))</span>' : ''}</p>
  <div class="card" id="ac_res" style="font-size:16px"></div>
  <p class="mut">"Registrar saída" encerra o contrato e cria uma cobrança "Acerto de saída" com o proporcional, a multa e os danos. O desconto da caução aparece no termo; dê baixa nas cobranças quando acertar com o morador.</p>
  <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button><button class="ghost" onclick="acertoTermo(${mid})">📄 Gerar termo</button><button class="bad" onclick="acertoRegistrar(${mid})">Registrar saída</button></div></div></div>`;
  window._ac = { deb }; acertoTot();
}
function acertoRecalc(mid) { const m = mById(mid), d = document.getElementById('ac_data').value || today(), c = acertoCalc(m, d); document.getElementById('ac_prop').value = c.prop; document.getElementById('ac_multa').value = c.multa; acertoTot(); }
function acertoVals() { return { data: document.getElementById('ac_data').value || today(), cau: num('ac_cau'), prop: num('ac_prop'), multa: num('ac_multa'), danos: num('ac_danos') }; }
function acertoTot() {
  const v = acertoVals(), saldo = r2(window._ac.deb + v.prop + v.multa + v.danos - v.cau);
  document.getElementById('ac_res').innerHTML = saldo > 0 ? `O morador deve <b class="red">${fmtM(saldo)}</b>` : saldo < 0 ? `Você devolve <b class="green">${fmtM(-saldo)}</b> ao morador` : 'Tudo quitado: <b>R$ 0,00</b>';
}
function acertoTermo(mid) {
  const m = mById(mid), v = acertoVals(), cs = abertasDe(m.id), deb = sum(cs, x => x.valor), cf = DB.config;
  const saldo = r2(deb + v.prop + v.multa + v.danos - v.cau);
  const linha = (t, val, neg) => val ? `<tr><td style="border:1px solid #999;padding:4px 8px">${esc(t)}</td><td style="border:1px solid #999;padding:4px 8px;text-align:right">${neg ? '− ' : ''}${fmtM(val)}</td></tr>` : '';
  const html = `<div style="font-family:'Times New Roman',serif;font-size:12pt;line-height:1.5;text-align:left">
  <h2 style="text-align:center;margin:0 0 8px">TERMO DE ACERTO E QUITAÇÃO DE SAÍDA</h2>
  <p><b>Imóvel:</b> ${esc(kn(m.kitnetId))}${cf.imovelEndereco ? ' — ' + esc(cf.imovelEndereco) : ''}<br><b>Locatário(a):</b> ${esc(m.nome)}${m.cpf ? ', CPF ' + esc(m.cpf) : ''}<br><b>Locador(a):</b> ${esc(cf.locNome || '__________')}${cf.locCpf ? ', CPF ' + esc(cf.locCpf) : ''}<br><b>Data da devolução das chaves:</b> ${fmtD(v.data)}</p>
  <table style="border-collapse:collapse;width:100%">${cs.map(c => linha('Em aberto: ' + c.tipo + (c.desc ? ' - ' + c.desc : '') + (c.comp ? ' (' + nomeMes(c.comp) + ')' : ''), c.valor)).join('')}${linha('Aluguel proporcional até a saída', v.prop)}${linha('Multa por saída antecipada', v.multa)}${linha('Danos / reparos apurados na vistoria', v.danos)}${linha('Caução / depósito', v.cau, true)}
  <tr style="background:#eee"><td style="border:1px solid #999;padding:4px 8px"><b>${saldo > 0 ? 'Saldo a pagar pelo(a) locatário(a)' : saldo < 0 ? 'Valor a devolver ao(à) locatário(a)' : 'Saldo'}</b></td><td style="border:1px solid #999;padding:4px 8px;text-align:right"><b>${fmtM(Math.abs(saldo))}</b> <span style="font-size:10pt">(${esc(valorExt(Math.abs(saldo)))})</span></td></tr></table>
  <p style="margin-top:14px">As partes declaram que o imóvel foi devolvido nesta data, com as chaves, e que, ${saldo > 0 ? 'mediante o pagamento do saldo acima' : saldo < 0 ? 'mediante a devolução do valor acima' : 'nada mais havendo a acertar'}, dão-se mútua e plena quitação das obrigações do contrato de locação até esta data, ressalvados eventuais débitos de consumo (água, energia, gás) com fatura ainda não emitida.</p>
  <p style="margin-top:18px">${esc(cf.cidade || '')}${cf.cidade ? ', ' : ''}${fmtD(v.data)}.</p>
  <div style="display:flex;gap:40px;margin-top:46px"><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(cf.locNome || 'Locador(a)')}<br>Locador(a)</div><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(m.nome)}<br>Locatário(a)</div></div></div>`;
  folhaAbrir('Termo de acerto — ' + m.nome, html, 'Acerto de saida ' + limpoNome(m.nome), `acertoForm(${mid})`);
}
function acertoRegistrar(mid) {
  const m = mById(mid), v = acertoVals(), novos = r2(v.prop + v.multa + v.danos);
  if (!confirm('Encerrar o contrato de ' + m.nome + ' e registrar a saída em ' + fmtD(v.data) + '?')) return;
  m.ativo = false; m.saidaEm = v.data;
  if (novos > 0) DB.cobrancas.push({ id: uid(), kitnetId: m.kitnetId, moradorId: m.id, comp: v.data.slice(0, 7), tipo: 'Acerto de saída', desc: [v.prop && 'proporcional', v.multa && 'multa', v.danos && 'danos'].filter(Boolean).join(' + '), valor: novos, venc: v.data });
  save(); closeM(); go('kitnet', m.kitnetId);
}

/* ----- acordo de dívida ----- */
function acordoForm(mid) {
  const m = mById(mid), cs = abertasDe(m.id), t = today(), ant = DB.acordos.filter(a => a.moradorId == mid);
  if (!cs.length) { alert('Esse morador não tem nada em aberto.'); return; }
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:680px"><h3 style="margin-top:0">Acordo de dívida — ${esc(m.nome)}</h3>
  <p class="mut">Marque o que entra no acordo. Essas cobranças ficam como "Renegociado" (não contam como recebido) e o programa cria as parcelas.</p>
  <div class="wrap"><table>${cs.map(c => `<tr><td><input type="checkbox" class="ak" value="${c.id}" ${c.venc < t ? 'checked' : ''} onchange="acordoPrev()"></td><td>${esc(c.tipo)}${c.desc ? ' - ' + esc(c.desc) : ''} ${c.comp ? '(' + nomeMes(c.comp) + ')' : ''}</td><td>${fmtD(c.venc)}</td><td class="r" data-v="${c.valor}">${fmtM(c.valor)}</td></tr>`).join('')}</table></div>
  <div class="grid"><label>Desconto (R$)<input id="ak_desc" type="number" step="0.01" value="0" oninput="acordoPrev()"></label><label>Entrada hoje (R$)<input id="ak_ent" type="number" step="0.01" value="0" oninput="acordoPrev()"></label>
  <label>Nº de parcelas<input id="ak_n" type="number" min="1" max="36" value="3" oninput="acordoPrev()"></label><label>1º vencimento<input id="ak_v1" type="date" value="${plus(30)}" onchange="acordoPrev()"></label></div>
  <div class="card" id="ak_prev"></div>
  ${ant.length ? `<p class="mut">Acordos anteriores: ${ant.map(a => `<a href="#" onclick="acordoTermo(${a.id});return false">${fmtD(a.data)}</a>`).join(', ')}</p>` : ''}
  <div class="row end"><button class="ghost" onclick="closeM()">Cancelar</button><button onclick="acordoCriar(${mid})">Criar acordo</button></div></div></div>`;
  acordoPrev();
}
function acordoCalc() {
  const ids = Array.from(document.querySelectorAll('.ak:checked')).map(x => Number(x.value)), tot = sum(ids, id => (DB.cobrancas.find(c => c.id == id) || {}).valor);
  const desc = Math.min(num('ak_desc'), tot), ent = Math.min(num('ak_ent'), Math.max(0, tot - desc)), n = Math.max(1, Math.min(36, Math.round(num('ak_n')) || 1));
  const resto = r2(tot - desc - ent), v1 = document.getElementById('ak_v1').value || plus(30), base = r2(Math.floor(resto / n * 100) / 100);
  const parc = []; for (let i = 0; i < n; i++) { const ym = addM(v1.slice(0, 7), i), dia = Number(v1.slice(8, 10)) || 5; parc.push({ n: i + 1, venc: dueDate(ym, dia), valor: i === n - 1 ? r2(resto - base * (n - 1)) : base, comp: ym }); }
  return { ids, tot, desc, ent, n, resto, parc };
}
function acordoPrev() {
  const a = acordoCalc();
  document.getElementById('ak_prev').innerHTML = !a.ids.length ? 'Marque ao menos uma cobrança.' : `Dívida selecionada: <b>${fmtM(a.tot)}</b>${a.desc ? ' − desconto ' + fmtM(a.desc) : ''}${a.ent ? ' − entrada ' + fmtM(a.ent) : ''} = <b>${fmtM(a.resto)}</b> em ${a.n}x:<br>${a.resto > 0 ? a.parc.map(p => `${p.n}/${a.n}: ${fmtM(p.valor)} em ${fmtD(p.venc)}`).join(' • ') : 'quitado na entrada'}`;
}
function acordoCriar(mid) {
  const a = acordoCalc(), m = mById(mid); if (!a.ids.length) { alert('Marque ao menos uma cobrança.'); return; }
  if (a.resto <= 0 && a.ent <= 0) { alert('O acordo ficou sem valor. Confira o desconto.'); return; }
  const id = uid(), t = today(), pids = [];
  a.ids.forEach(cid => { const c = DB.cobrancas.find(x => x.id == cid); c.pagoEm = t; c.forma = 'Renegociado'; c.acordoId = id; });
  const mk = (desc, valor, venc, comp) => { const pid = uid(); pids.push(pid); DB.cobrancas.push({ id: pid, kitnetId: m.kitnetId, moradorId: m.id, comp, tipo: 'Acordo', desc, valor, venc, acordoId: id }); };
  const total = a.ent + (a.resto > 0 ? a.resto : 0);
  if (a.ent > 0) mk('entrada', a.ent, t, t.slice(0, 7));
  if (a.resto > 0) a.parc.forEach(p => mk('parcela ' + p.n + '/' + a.n, p.valor, p.venc, p.comp));
  DB.acordos.push({ id, moradorId: m.id, data: t, total: a.tot, desconto: a.desc, entrada: a.ent, origIds: a.ids, parcIds: pids, valor: total });
  save(); acordoTermo(id);
}
function acordoTermo(id) {
  const a = DB.acordos.find(x => x.id == id); if (!a) return; const m = mById(a.moradorId) || {}, cf = DB.config;
  const orig = a.origIds.map(i => DB.cobrancas.find(c => c.id == i)).filter(Boolean), par = a.parcIds.map(i => DB.cobrancas.find(c => c.id == i)).filter(Boolean);
  const td = 'border:1px solid #999;padding:4px 8px';
  const html = `<div style="font-family:'Times New Roman',serif;font-size:12pt;line-height:1.5;text-align:left">
  <h2 style="text-align:center;margin:0 0 8px">TERMO DE ACORDO E CONFISSÃO DE DÍVIDA</h2>
  <p>Pelo presente, <b>${esc(m.nome || '')}</b>${m.cpf ? ', CPF ' + esc(m.cpf) : ''}, locatário(a) de ${esc(kn(m.kitnetId))}${cf.imovelEndereco ? ' (' + esc(cf.imovelEndereco) + ')' : ''}, reconhece dever a <b>${esc(cf.locNome || 'LOCADOR(A)')}</b> o valor de <b>${fmtM(a.total)}</b>, referente a:</p>
  <table style="border-collapse:collapse;width:100%">${orig.map(c => `<tr><td style="${td}">${esc(c.tipo)}${c.desc ? ' - ' + esc(c.desc) : ''} ${c.comp ? '(' + nomeMes(c.comp) + ')' : ''}</td><td style="${td}">venc. ${fmtD(c.venc)}</td><td style="${td};text-align:right">${fmtM(c.valor)}</td></tr>`).join('')}</table>
  <p>${a.desconto ? 'O(A) locador(a) concede desconto de <b>' + fmtM(a.desconto) + '</b>, desde que as parcelas sejam pagas nas datas. ' : ''}O valor acordado de <b>${fmtM(a.valor)}</b> será pago assim:</p>
  <table style="border-collapse:collapse;width:100%">${par.map(c => `<tr><td style="${td}">${esc(c.desc)}</td><td style="${td}">${fmtD(c.venc)}</td><td style="${td};text-align:right">${fmtM(c.valor)}</td></tr>`).join('')}</table>
  <p>O atraso de qualquer parcela torna vencido o saldo restante, voltando a incidir a multa e os juros do contrato sobre o valor original, sem o desconto. Este acordo não altera as demais obrigações do contrato de locação.</p>
  <p>${esc(cf.cidade || '')}${cf.cidade ? ', ' : ''}${fmtD(a.data)}.</p>
  <div style="display:flex;gap:40px;margin-top:46px"><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(cf.locNome || 'Locador(a)')}<br>Locador(a)</div><div style="flex:1;border-top:1px solid #000;padding-top:4px">${esc(m.nome || '')}<br>Locatário(a)</div></div></div>`;
  folhaAbrir('Acordo — ' + (m.nome || ''), html, 'Acordo ' + limpoNome(m.nome));
}

/* ----- baixa por extrato bancário (OFX ou CSV) ----- */
const semAc = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function extratoLer(txt) {
  const out = [];
  if (/<STMTTRN>/i.test(txt)) {
    (txt.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi) || []).forEach(b => {
      const g = t => { const x = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return x ? x[1].trim() : ''; };
      const d = g('DTPOSTED').slice(0, 8), v = parseFloat(g('TRNAMT').replace(',', '.'));
      if (d.length === 8 && !isNaN(v)) out.push({ data: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), valor: v, desc: (g('NAME') + ' ' + g('MEMO')).trim() });
    });
    return out;
  }
  const linhas = txt.split(/\r?\n/).filter(l => l.trim()); if (!linhas.length) return out;
  const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ',';
  const cel = l => { const r = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { r.push(cur); cur = ''; } else cur += ch; } r.push(cur); return r.map(x => x.trim()); };
  const parseN = s => { s = String(s).replace(/R\$|\s/g, ''); if (!/^[-+]?[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return parseFloat(s); };
  const parseD = s => { let m = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return m[3] + '-' + m[2] + '-' + m[1]; m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; };
  let iv = -1, hdr = -1;
  linhas.slice(0, 15).forEach((l, i) => { if (hdr < 0) { const c = cel(l).map(semAc); const k = c.findIndex(x => /^(valor|amount|valor \(r\$\)|credito|entrada)/.test(x)); if (k >= 0 && c.some(x => /data/.test(x))) { hdr = i; iv = k; } } });
  linhas.forEach((l, i) => {
    if (i <= hdr) return; const c = cel(l); const d = c.map(parseD).find(Boolean); if (!d) return;
    let v = NaN; if (iv >= 0) v = parseN(c[iv]); if (isNaN(v)) { for (const x of c) { if (parseD(x)) continue; const n = parseN(x); if (!isNaN(n) && /[,.]\d{2}$/.test(String(x).trim())) { v = n; break; } } }
    if (isNaN(v)) return;
    const desc = c.filter(x => x && !parseD(x) && isNaN(parseN(x))).join(' ');
    out.push({ data: d, valor: v, desc });
  });
  return out;
}
function extratoCasar(rows) {
  const abertas = DB.cobrancas.filter(c => !c.pagoEm); const usadas = new Set();
  return rows.filter(r => r.valor > 0).map(r => {
    const d = semAc(r.desc);
    const nomeBate = m => m && semAc(m.nome).split(/\s+/).filter(t => t.length >= 3).some(t => d.includes(t));
    let cand = abertas.filter(c => Math.abs(c.valor - r.valor) < 0.005 && !usadas.has(c.id));
    const porNome = cand.filter(c => nomeBate(mById(c.moradorId)));
    let sel = porNome.length ? porNome[0] : (cand.length === 1 ? cand[0] : null);
    let ids = sel ? [sel.id] : [];
    if (!sel) { // pagou tudo o que devia?
      const tot = {}; abertas.forEach(c => { if (!usadas.has(c.id)) (tot[c.moradorId] = tot[c.moradorId] || []).push(c); });
      const k = Object.keys(tot).find(mid => Math.abs(sum(tot[mid], c => c.valor) - r.valor) < 0.005 && (nomeBate(mById(mid)) || tot[mid].length > 1 && false));
      if (k) ids = tot[k].map(c => c.id);
    }
    ids.forEach(i => usadas.add(i));
    return { ...r, ids, cand: cand.map(c => c.id), certo: ids.length > 0 && (porNome.length > 0 || ids.length > 1 || cand.length === 1) };
  });
}
function extratoAbrir() {
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:860px"><h3 style="margin-top:0">Dar baixa pelo extrato do banco</h3>
  <ol style="line-height:1.6;padding-left:20px"><li>No app ou site do seu banco, baixe o extrato do período em <b>OFX</b> (ou CSV/Excel).</li><li>Escolha o arquivo abaixo.</li><li>Confira o que o programa encontrou e confirme. Só entram valores recebidos (créditos), e nada é pago sem você confirmar.</li></ol>
  <label class="btnfile">📂 Escolher arquivo do extrato<input type="file" accept=".ofx,.csv,.txt,.qfx" onchange="extratoArquivo(this.files[0]);this.value=''"></label><div id="ex_res"></div>
  <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button></div></div></div>`;
}
async function extratoArquivo(f) {
  if (!f) return; const buf = await f.arrayBuffer(); let txt = new TextDecoder('utf-8').decode(buf); if (txt.includes('�')) txt = new TextDecoder('windows-1252').decode(buf);
  window._ex = extratoCasar(extratoLer(txt)); extratoMostrar();
}
function extratoMostrar() {
  const rows = window._ex || [], el = document.getElementById('ex_res'); if (!el) return;
  if (!rows.length) { el.innerHTML = '<p class="warn">Não encontrei recebimentos nesse arquivo. Confira se é o extrato certo (OFX ou CSV com data e valor).</p>'; return; }
  const opt = r => `<option value="">— não dar baixa —</option>${r.cand.map(id => { const c = DB.cobrancas.find(x => x.id == id), m = mById(c.moradorId); return `<option value="${id}" ${r.ids.length === 1 && r.ids[0] === id ? 'selected' : ''}>${esc(kn(c.kitnetId))} — ${esc(m ? m.nome : '')} (${esc(c.tipo)} ${nomeMes(c.comp)})</option>`; }).join('')}`;
  el.innerHTML = `<div class="wrap"><table><tr><th></th><th>Data</th><th>Descrição no extrato</th><th class="r">Valor</th><th>Dar baixa em</th></tr>${rows.map((r, i) => `<tr><td><input type="checkbox" class="exk" data-i="${i}" ${r.ids.length ? 'checked' : ''}></td><td>${fmtD(r.data)}</td><td>${esc(r.desc)}</td><td class="r">${fmtM(r.valor)}</td><td>${r.ids.length > 1 ? 'Todas as ' + r.ids.length + ' cobranças em aberto de ' + esc((mById((DB.cobrancas.find(c => c.id == r.ids[0]) || {}).moradorId) || {}).nome) : `<select onchange="extratoTroca(${i},this.value)">${opt(r)}</select>`}</td></tr>`).join('')}</table></div>
  <div class="row end"><button onclick="extratoConfirmar()">Dar baixa nas marcadas</button></div>`;
}
function extratoTroca(i, v) { const r = window._ex[i]; r.ids = v ? [Number(v)] : []; const k = document.querySelector('.exk[data-i="' + i + '"]'); if (k) k.checked = !!v; }
function extratoConfirmar() {
  let n = 0, tot = 0;
  document.querySelectorAll('.exk:checked').forEach(k => { const r = window._ex[Number(k.dataset.i)]; (r.ids || []).forEach(id => { const c = DB.cobrancas.find(x => x.id == id); if (c && !c.pagoEm) { c.pagoEm = r.data; c.forma = 'Pix'; n++; tot += c.valor; } }); });
  if (!n) { alert('Nada marcado para dar baixa.'); return; }
  save(); alert(n + ' cobrança(s) marcada(s) como pagas, total ' + fmtM(tot) + '.'); closeM();
}
