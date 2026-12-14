/* ---------- CONTRATOS ---------- */
const U20 = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CT = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function ate999(n) {
  if (n === 0) return ''; if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, p = [];
  if (c) p.push(CT[c]);
  if (r) { if (r < 20) p.push(U20[r]); else { const d = Math.floor(r / 10), u = r % 10; p.push(DZ[d] + (u ? ' e ' + U20[u] : '')); } }
  return p.join(' e ');
}
function numExt(n) {
  n = Math.floor(Number(n) || 0); if (n === 0) return 'zero';
  const g = []; // [valor do grupo, texto]
  const mi = Math.floor(n / 1e6), mil = Math.floor(n % 1e6 / 1000), r = n % 1000;
  if (mi) g.push([mi, ate999(mi) + (mi === 1 ? ' milhão' : ' milhões')]);
  if (mil) g.push([mil, mil === 1 ? 'mil' : ate999(mil) + ' mil']);
  if (r) g.push([r, ate999(r)]);
  let out = g[0][1];
  for (let i = 1; i < g.length; i++) out += (i === g.length - 1 && (g[i][0] < 100 || g[i][0] % 100 === 0) ? ' e ' : ' ') + g[i][1];
  return out;
}
function valorExt(v) {
  const c = Math.round((Number(v) || 0) * 100), r = Math.floor(c / 100), ct = c % 100; let s = '';
  if (r > 0) s = numExt(r) + (r === 1 ? ' real' : (r % 1e6 === 0 ? ' de reais' : ' reais'));
  if (ct) s += (s ? ' e ' : '') + numExt(ct) + (ct === 1 ? ' centavo' : ' centavos');
  return s || 'zero real';
}
function dataLonga(iso) { if (!iso) return '__ de __________ de ____'; const [y, m, d] = iso.split('-').map(Number); return d + ' de ' + MESES[m - 1] + ' de ' + y; }
function mesesContrato(m) {
  if (!m.inicio || !m.fim) return null;
  const dias = (new Date(m.fim) - new Date(m.inicio)) / 864e5 + 1; const n = Math.round(dias / 30.4375);
  return n > 0 ? n : null;
}
const BR = '__________________';
const L = (v, alt) => (v && String(v).trim()) ? String(v).trim() : (alt || BR);

function qualLocador(c) {
  return `**${L(c.locNome).toUpperCase()}**, ${L(c.locNacionalidade, 'brasileiro(a)')}, ${L(c.locEstadoCivil, 'estado civil ______')}, ${L(c.locProfissao, 'profissão ______')}, portador(a) do RG nº ${L(c.locRg)} e inscrito(a) no CPF sob nº ${L(c.locCpf)}, residente e domiciliado(a) em ${L(c.locEndereco)}`;
}
function qualLocatario(m) {
  return `**${L(m.nome).toUpperCase()}**, ${L(m.nacionalidade, 'brasileiro(a)')}, ${L(m.estadoCivil, 'estado civil ______')}, ${L(m.profissao, 'profissão ______')}, portador(a) do RG nº ${L(m.rg)} e inscrito(a) no CPF sob nº ${L(m.cpf)}, telefone ${L(m.tel)}${m.email ? ', e-mail ' + m.email : ''}`;
}
function clausulaGarantia(m) {
  const t = m.garantia;
  if (t === 'Caução') {
    const v = m.caucao > 0 ? fmtM(m.caucao) + ' (' + valorExt(m.caucao) + ')' : 'R$ __________';
    return `O LOCATÁRIO entrega ao LOCADOR, a título de caução em dinheiro, a quantia de ${v}, valor que não excede o equivalente a três meses de aluguel (arts. 37 e 38 da Lei nº 8.245/1991). A caução será depositada em caderneta de poupança, revertendo ao LOCATÁRIO os rendimentos, e devolvida ao final da locação, após a entrega das chaves, a vistoria de saída e a quitação de todos os débitos e danos eventualmente apurados, que poderão ser abatidos do valor.`;
  }
  if (t === 'Fiador') {
    return `O(A) FIADOR(A) **${L(m.fiadorNome).toUpperCase()}**, CPF nº ${L(m.fiadorCpf)}, telefone ${L(m.fiadorTel)}, que também assina este contrato, declara-se fiador(a) e principal pagador(a), solidariamente responsável com o LOCATÁRIO por todas as obrigações deste contrato (aluguéis, encargos, multas e danos), renunciando ao benefício de ordem (art. 828, I, do Código Civil) e permanecendo obrigado(a) até a efetiva devolução do imóvel ao LOCADOR. Sendo casado(a) ou vivendo em união estável, o(a) cônjuge ou companheiro(a) também assina este instrumento, concordando com a fiança.`;
  }
  if (t === 'Seguro fiança') return 'A garantia desta locação é o seguro fiança locatícia, contratado pelo LOCATÁRIO, apólice nº __________, que deverá ser mantido válido durante toda a vigência do contrato, sob pena de rescisão.';
  return 'A presente locação é celebrada sem garantia locatícia.';
}
function contratoVars(m) {
  const c = DB.config; const k = DB.kitnets.find(x => x.id == m.kitnetId) || { nome: '' };
  const n = mesesContrato(m); const mr = Number(c.multaRescisoria) || 3;
  return {
    locador: qualLocador(c),
    locatario: qualLocatario(m),
    fiador_intro: m.garantia === 'Fiador' ? ' e, como fiador(a), **' + L(m.fiadorNome).toUpperCase() + '**' : '',
    kitnet: k.nome, imovel_endereco: L(c.imovelEndereco),
    pessoas: (m.pessoas > 0 ? m.pessoas : 1),
    prazo: n ? n + ' (' + numExt(n) + ') meses' : '______ meses',
    inicio: dataLonga(m.inicio), fim: dataLonga(m.fim),
    valor: fmtM(m.aluguel), valor_ext: valorExt(m.aluguel), dia: m.diaVenc || '__',
    pagamento_forma: c.pix ? 'mediante Pix para a chave ' + c.pix + (c.locNome ? ' (titular: ' + c.locNome + ')' : '') : 'mediante Pix, transferência ou depósito na conta indicada pelo LOCADOR',
    multa: Number(c.multa) >= 0 && c.multa !== '' ? c.multa : 10,
    reajuste_texto: m.reajuste ? 'conforme ajustado entre as partes: ' + m.reajuste : 'pela variação do IPCA/IBGE (ou, na sua falta, outro índice oficial que o substitua)',
    clausula_garantia: clausulaGarantia(m),
    multa_rescisoria: Number.isInteger(mr) ? mr + ' (' + numExt(mr) + ')' : String(mr),
    foro: L(c.cidade),
    local_data: L(c.cidade, '______________') + ', ' + dataLonga(today()),
    nome_locador: L(c.locNome).toUpperCase(), nome_locatario: L(m.nome).toUpperCase(),
    assinatura_fiador: m.garantia === 'Fiador'
      ? '\n\n\n______________________________________\n**' + L(m.fiadorNome).toUpperCase() + '** – FIADOR(A)\n\n\n______________________________________\nCônjuge ou companheiro(a) do(a) fiador(a), que concorda com a fiança'
      : ''
  };
}
function contratoHtml(m) {
  const txt = fill(DB.templates.contrato, contratoVars(m));
  return esc(txt).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

function faltasContrato(m) {
  const c = DB.config; const f = [];
  [['locNome', 'seu nome (locador)'], ['locCpf', 'seu CPF'], ['locEndereco', 'seu endereço'], ['imovelEndereco', 'endereço do imóvel'], ['cidade', 'cidade do foro']].forEach(([k, l]) => { if (!String(c[k] || '').trim()) f.push(l); });
  [['cpf', 'CPF do morador'], ['rg', 'RG do morador'], ['estadoCivil', 'estado civil do morador'], ['profissao', 'profissão do morador'], ['inicio', 'início do contrato'], ['fim', 'fim do contrato']].forEach(([k, l]) => { if (!String(m[k] || '').trim()) f.push(l); });
  if (!(m.aluguel > 0)) f.push('valor do aluguel');
  return f;
}
function gerarContrato(mid) {
  const m = mById(mid); const f = faltasContrato(m);
  if (f.length && !confirm('Ainda faltam estes dados:\n\n• ' + f.join('\n• ') + '\n\nGerar assim mesmo? As lacunas saem em branco (______) para você preencher no texto ou à mão.')) return;
  if (m.garantia === 'Caução' && m.aluguel > 0 && m.caucao > 3 * m.aluguel) alert('Atenção: a caução (' + fmtM(m.caucao) + ') é maior que 3 aluguéis. A Lei do Inquilinato limita a caução em dinheiro a três meses de aluguel. Corrija o valor no cadastro ou edite o texto.');
  document.getElementById('modal').innerHTML = `<div class="ov"><div class="box" style="max-width:860px"><h3 style="margin-top:0">Contrato — ${esc(m.nome)} (${esc(kn(m.kitnetId))})</h3>
 <p class="mut noprint">Revise o texto. Você pode clicar e editar direto na folha antes de imprimir ou salvar o PDF.</p>
 <div id="contratoDoc" contenteditable="true" spellcheck="false">${contratoHtml(m)}</div>
 <div class="row end"><button class="ghost" onclick="closeM()">Fechar</button><button class="ghost" onclick="imprimirContrato()">🖨️ Imprimir</button><button onclick="pdfContrato(${m.id})">📄 Salvar PDF para assinar</button></div></div></div>`;
}
function imprimirContrato() {
  document.body.classList.add('pc');
  setTimeout(() => { try { window.print(); } finally { document.body.classList.remove('pc'); } }, 60);
}
async function pdfContrato(mid) {
  const m = mById(mid);
  if (!window.api) { imprimirContrato(); return; }
  document.body.classList.add('pc');
  await new Promise(r => setTimeout(r, 120));
  let r;
  try { r = await window.api.savePdf('Contrato ' + String(m.nome).replace(/[^\p{L}\p{N} ]/gu, '').trim() + ' ' + kn(m.kitnetId)); }
  catch (e) { r = { ok: false }; }
  finally { document.body.classList.remove('pc'); }
  if (r && r.ok) alert('PDF salvo! A pasta foi aberta para você.\n\nPróximos passos para assinar pelo gov.br:\n1. Acesse assinador.iti.br e entre com sua conta gov.br.\n2. Envie esse PDF e assine.\n3. O morador (e as testemunhas) assinam o mesmo arquivo, um depois do outro, cada um com a sua conta gov.br.\n4. Baixe o PDF assinado e anexe em Documentos > Contrato assinado.');
  else if (r && !r.cancel) alert('Não consegui gerar o PDF. Tente "Imprimir" e escolha "Salvar como PDF".');
}

function configForm() {
  openForm('Dados do locador e do imóvel', [
    { k: 'locNome', l: 'Seu nome completo (locador)', full: 1 }, { k: 'locNacionalidade', l: 'Nacionalidade' }, { k: 'locEstadoCivil', l: 'Estado civil' },
    { k: 'locProfissao', l: 'Profissão' }, { k: 'locRg', l: 'RG' }, { k: 'locCpf', l: 'CPF' },
    { k: 'locEndereco', l: 'Seu endereço completo', full: 1 }, { k: 'imovelEndereco', l: 'Endereço do imóvel (onde ficam as kitnets)', full: 1 },
    { k: 'cidade', l: 'Cidade/UF do foro e da assinatura (ex.: São Paulo/SP)' }, { k: 'pix', l: 'Chave Pix para receber (opcional)' }, { k: 'pixTipo', l: 'Tipo da chave Pix', t: 'select', o: [['auto', 'Detectar sozinho'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['tel', 'Telefone'], ['email', 'E-mail'], ['aleatoria', 'Chave aleatória']] }, { k: 'pixNome', l: 'Nome do recebedor no Pix (se for diferente do seu)' }, { k: 'pixCopia', l: 'Mandar o Pix copia e cola com o valor nas mensagens?', t: 'select', o: [['sim', 'Sim'], ['nao', 'Só a chave']] },
    { k: 'multa', l: 'Multa por atraso (%)', t: 'number' }, { k: 'multaRescisoria', l: 'Multa por saída antecipada (nº de aluguéis)', t: 'number' }
  ], Object.assign({}, DB.config, { pixTipo: DB.config.pixTipo || 'auto', pixCopia: DB.config.pixCopia === false ? 'nao' : 'sim' }), o => { o.pixCopia = o.pixCopia !== 'nao'; Object.assign(DB.config, o); save(); });
}
function salvarModelo() { DB.templates.contrato = document.getElementById('tplc').value; save(); alert('Modelo salvo. Os próximos contratos usarão este texto.'); }
function restaurarModelo() { if (confirm('Voltar o modelo do contrato ao texto original? Suas alterações no modelo serão perdidas.')) { DB.templates.contrato = CONTRATO_TPL; save(); render(); } }

function contratosView() {
  const c = DB.config; const falta = ['locNome', 'locCpf', 'locEndereco', 'imovelEndereco', 'cidade'].filter(k => !String(c[k] || '').trim());
  const ativos = DB.moradores.filter(m => m.ativo).sort((a, b) => a.kitnetId - b.kitnetId);
  return `<h2>Contratos</h2>
 <div class="card"><b>Como funciona</b>
  <ol style="margin:8px 0 0;padding-left:20px;line-height:1.6">
   <li>Preencha uma vez os <b>dados do locador e do imóvel</b> (botão abaixo).</li>
   <li>Clique em <b>Gerar contrato</b> no morador. O texto sai preenchido com os dados dele, e você pode ajustar na própria folha.</li>
   <li>Clique em <b>Imprimir</b>, ou em <b>Salvar PDF para assinar</b> e envie em <b>assinador.iti.br</b> (gov.br) para você, o morador e as testemunhas assinarem.</li>
   <li>Quando voltar assinado, anexe em <b>Documentos &gt; Contrato assinado</b>.</li>
  </ol></div>
 ${falta.length ? '<div class="warn" style="margin-top:12px">Preencha os <b>dados do locador e do imóvel</b> antes. Sem eles, o contrato sai com linhas em branco.</div>' : ''}
 <div class="bar" style="margin-top:12px"><button onclick="configForm()">⚙️ Dados do locador e do imóvel</button></div>
 <div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Início</th><th>Fim</th><th>Contrato assinado</th><th></th></tr>
 ${ativos.map(m => `<tr><td>${esc(kn(m.kitnetId))}</td><td>${esc(m.nome)}</td><td>${fmtD(m.inicio)}</td><td>${fmtD(m.fim)}</td><td>${docsDe(m.id, 'Contrato assinado').length ? '<span class="tag t-pago">anexado ✓</span>' : '<span class="tag t-aberto">pendente</span>'}</td>
 <td style="white-space:nowrap"><button class="sm" onclick="gerarContrato(${m.id})">📄 Gerar contrato</button> <button class="sm ghost" onclick="abrirDocs(${m.id})">📎 Documentos</button></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Nenhum morador ativo. Cadastre em Moradores.</td></tr>'}</table></div>
 <details><summary>✏️ Editar o modelo do contrato</summary>
  <p class="mut">As partes entre chaves, como {locatario} e {valor}, são preenchidas sozinhas. Use **texto** para negrito.</p>
  <textarea id="tplc" rows="26" style="font-family:Consolas,monospace;font-size:13px">${esc(DB.templates.contrato)}</textarea>
  <div class="row"><button onclick="salvarModelo()">Salvar modelo</button><button class="ghost" onclick="restaurarModelo()">Restaurar modelo original</button></div></details>
 <p class="mut" style="margin-top:14px">⚖️ Este é um <b>modelo genérico</b> de locação residencial, baseado na Lei do Inquilinato (Lei 8.245/1991). Peça a um advogado para revisá-lo uma vez antes de usar, principalmente as cláusulas de garantia, multa e reajuste. Para o contrato ter força de título executivo, vale colher a assinatura de duas testemunhas.</p>`;
}
