/* ---------- TELA "CELULAR" E BACKUP DUPLO (só no programa do PC) ---------- */
let PCINFO = null;
const fmtDT = iso => iso ? new Date(iso).toLocaleString('pt-BR') : '';

function aposRender() {
  if (S.view === 'docs') hidratarMiniaturas();
  if (window.api && S.view === 'celular') celularCarregar();
  if (window.api && S.view === 'backup') { backupExtraCarregar(); senhaCarregar(); }
  if (typeof chip === 'function') chip();
}

function celularView() {
  if (!window.api) return '<h2>📱 Celular</h2><div class="warn">Esta tela só existe no programa instalado no computador.</div>';
  return '<h2>📱 Usar no celular</h2><div id="cel-root"><p class="mut">Carregando…</p></div>';
}

function passo(n, titulo, corpo, feito) {
  return `<div class="step"><div class="stepn ${feito ? 'ok' : ''}">${feito ? '✓' : n}</div><div class="stepc"><h3 style="margin-top:0">${titulo}</h3>${corpo}</div></div>`;
}

async function celularCarregar() {
  const raiz = document.getElementById('cel-root');
  if (!raiz) return;
  let info;
  try { info = await window.api.cfgInfo(); } catch (e) { raiz.innerHTML = '<div class="warn">Não consegui ler as configurações.</div>'; return; }
  if (S.view !== 'celular' || !document.getElementById('cel-root')) return;
  PCINFO = info;
  const on = info.servidorOn;
  const cod = info.token;
  const rede = info.ips.filter(i => i.tipo === 'rede'), ts = info.ips.filter(i => i.tipo === 'tailscale');
  let tsi = { dns: '', https: false };
  try { tsi = await window.api.tsInfo(); } catch (e) { /* sem tailscale */ }
  const opcoes = rede.concat(ts, tsi.https && tsi.dns ? [{ ip: tsi.dns, tipo: 'https', nome: 'Tailscale HTTPS' }] : []);
  if (!S.celIp || !opcoes.some(i => i.ip === S.celIp)) S.celIp = (opcoes[0] || {}).ip || '';
  const sel = opcoes.find(i => i.ip === S.celIp);
  const base = !sel ? '' : (sel.tipo === 'https' ? `https://${sel.ip}` : `http://${sel.ip}:${info.porta}`);
  S.celBase = base;
  const link = base ? `${base}/?c=${cod.replace('-', '')}` : '';

  let h = `<p class="mut">Passo a passo para ver e alterar tudo do programa no seu celular Android. Os dados ficam no PC (que faz o backup) e o celular guarda uma cópia, sincronizando sozinho.</p>`;

  h += passo(1, 'Ligar o servidor do PC', `
    <p>Estado: ${on ? '<b class="green">🟢 ligado</b>' : '<b class="mut">⚪ desligado</b>'}</p>
    ${info.erroServidor ? `<div class="warn">${esc(info.erroServidor)}</div>` : ''}
    <div class="bar">${on ? '<button class="ghost" onclick="celLigar(false)">Desligar</button>' : '<button onclick="celLigar(true)">Ligar o servidor</button>'}</div>
    <p class="mut">Na primeira vez o Windows mostra um aviso de segurança (Firewall). Clique em <b>Permitir acesso</b> (marque "Redes particulares"). O PC precisa estar ligado e com este programa aberto para sincronizar.</p>`, on);

  if (on) {
    h += passo(2, 'Instalar o aplicativo no celular', `<p>O aplicativo guarda os dados no celular, <b>abre sem internet e com o PC desligado</b>, e sincroniza quando o PC estiver ligado.</p>
      <ol><li>Neste PC: <button class="sm" onclick="window.api.abrirUrl(APK_LINK)">Abrir a página de download</button> <button class="sm ghost" onclick="celCopiarApk()">Copiar o link</button> e envie o link para o seu celular (pelo WhatsApp, por exemplo).</li>
      <li>No celular, abra o link, baixe o <b>app-debug.apk</b> e toque em <b>Instalar</b> (o Android pede para permitir esta fonte uma vez).</li></ol>`, false);

    h += passo(3, 'Conectar o celular ao PC', `
      ${opcoes.length > 1 ? `<label>Como o celular encontra o PC<select onchange="S.celIp=this.value;celularCarregar()">${opcoes.map(i => `<option value="${esc(i.ip)}" ${i.ip === S.celIp ? 'selected' : ''}>${i.tipo === 'rede' ? 'No Wi-Fi de casa — ' : i.tipo === 'tailscale' ? 'Fora de casa (Tailscale) — ' : 'Endereço seguro — '}${esc(i.ip)}</option>`).join('')}</select></label>` : ''}
      ${base ? `<div class="pair"><div id="qrbox" class="qr">…</div><div>
        <p>Abra o aplicativo <b>Kitnets</b> no celular (no mesmo Wi-Fi do PC), cole o link abaixo e toque em <b>Conectar</b>.</p>
        <p>Endereço: <code>${esc(base)}</code><br>Código de acesso: <code class="big">${esc(cod)}</code></p>
        <div class="bar"><button onclick="celCopiar(1)">Copiar link com código</button><button class="ghost" onclick="celCopiar(2)">Copiar só o endereço</button></div>
        <p class="mut">O QR code abre o programa no Chrome do celular, caso prefira não instalar o aplicativo.</p></div></div>`
        : '<div class="warn">Não encontrei a rede deste PC. Conecte o PC ao Wi-Fi ou cabo de rede e abra esta tela de novo.</div>'}
      <p class="mut">Se não conectar: confira se o celular está no mesmo Wi-Fi e se clicou em <b>Permitir acesso</b> no aviso do Firewall do Windows (passo 1).</p>`, !!info.ultimaSyncCel);

    h += `<details class="card" style="margin-top:10px"><summary><b>🌍 Sincronizar fora de casa (opcional)</b></summary>
      <p class="mut">Sem isso o aplicativo funciona normalmente em qualquer lugar e sincroniza quando você chega em casa com o PC ligado. Para sincronizar de fora, use o Tailscale (gratuito): ele cria uma rede privada só entre os seus aparelhos.</p>
      ${ts.length ? `<p>✅ Tailscale detectado neste PC. No passo 3, escolha <b>Fora de casa (Tailscale)</b>. O celular também precisa do Tailscale instalado e ligado, com a mesma conta.</p>`
        : `<ol><li>No PC: <button class="sm" onclick="window.api.abrirUrl('https://tailscale.com/download')">Baixar Tailscale</button>, instale e entre com uma conta.</li>
           <li>No celular: <button class="sm" onclick="window.api.abrirUrl('https://play.google.com/store/apps/details?id=com.tailscale.ipn')">Abrir na Play Store</button>, instale e entre com a <b>mesma conta</b>.</li>
           <li><button class="sm" onclick="celularCarregar()">Verificar de novo</button> e escolha a opção "Fora de casa" no passo 3.</li></ol>`}
      ${tsi.https ? `<p class="mut">O endereço seguro (HTTPS) está ligado, mas não é mais necessário com o aplicativo. <button class="sm ghost" onclick="celHttps(false)">Desativar</button></p>` : ''}
    </details>
    <details class="card" style="margin-top:10px"><summary><b>🔒 Segurança</b></summary>
      <p>Última sincronização de um celular: <b>${info.ultimaSyncCel ? esc(fmtDT(info.ultimaSyncCel)) : 'nenhuma ainda'}</b></p>
      <div class="bar"><button class="ghost bad" onclick="celNovoCodigo()">Gerar novo código</button></div>
      <p class="mut">Perdeu o celular ou quer tirar o acesso dele? Gere um novo código: os celulares conectados deixam de sincronizar até digitarem o novo. Não abra portas no roteador para este programa.</p>
    </details>`;
  }
  raiz.innerHTML = h;
  if (on && link) {
    window.api.srvQr(link).then(u => {
      const q = document.getElementById('qrbox'); if (!q) return;
      q.innerHTML = u ? `<img src="${u}" alt="QR code" width="200" height="200">` : '<span class="mut">QR indisponível. Use o endereço e o código.</span>';
    }).catch(() => {});
  }
}

const APK_LINK = 'https://github.com/marcosvbernal-beep/gestao-kitnets/releases/tag/apk-android';
function celCopiarApk() { window.api.copy(APK_LINK); alert('Link copiado!'); }
async function celLigar(on) {
  const r = await window.api.srvLigar(on);
  if (on && r && !r.ok) alert(r.erro || 'Não consegui ligar o servidor.');
  celularCarregar();
}
async function celHttps(on) {
  const r = await window.api.tsHttps(on);
  if (!r.ok) alert(r.erro || 'Não consegui ativar.');
  else if (on) alert('Pronto! Endereço seguro ativado.' + (r.saida && /https?:\/\//.test(r.saida) ? '\n\n' + r.saida : ''));
  celularCarregar();
}
async function celNovoCodigo() {
  if (!confirm('Gerar um novo código? Os celulares conectados vão parar de sincronizar até você digitar o novo código.')) return;
  await window.api.srvNovoCodigo();
  celularCarregar();
}
function celCopiar(tipo) {
  if (!PCINFO || !S.celBase) return;
  const base = S.celBase;
  window.api.copy(tipo === 1 ? `${base}/?c=${PCINFO.token.replace('-', '')}` : base);
  alert('Copiado!');
}

/* ---------- SENHA DO PROGRAMA ---------- */
function lockView() {
  return `<div style="max-width:360px;margin:12vh auto;text-align:center" class="card"><h2>🔒 Gestão de Kitnets</h2><p class="mut">Digite a senha para abrir.</p>
  <input id="lk_senha" type="password" autofocus onkeydown="if(event.key==='Enter')lkEntrar()" style="text-align:center"><div style="height:10px"></div>
  <button onclick="lkEntrar()">Entrar</button><p id="lk_msg" class="red"></p></div>`;
}
async function lkEntrar() {
  const el = document.getElementById('lk_senha'), msg = document.getElementById('lk_msg');
  msg.textContent = '';
  const ok = await window.api.destravar(el.value);
  if (ok) location.reload(); else { msg.textContent = 'Senha incorreta.'; el.value = ''; el.focus(); }
}
async function senhaCarregar() {
  const raiz = document.getElementById('bk-senha'); if (!raiz) return;
  const tem = await window.api.senhaTem();
  if (S.view !== 'backup' || !document.getElementById('bk-senha')) return;
  raiz.innerHTML = `<div class="card"><b>🔒 Senha do programa: ${tem ? '<span class="green">ativada</span>' : '<span class="mut">desativada</span>'}</b>
   <p class="mut">Pede uma senha toda vez que o programa abre. Protege quem usar o seu PC, mas <b>não criptografa</b> os arquivos: quem copiar a pasta dos dados consegue lê-los. Use também a senha do Windows. Se esquecer a senha, apague as linhas "senhaHash" e "senhaSalt" do arquivo config.json na pasta dos dados (botão "Abrir pasta dos dados").</p>
   <div class="grid">${tem ? '<label>Senha atual<input id="sn_atual" type="password"></label>' : ''}<label>${tem ? 'Nova senha (vazio = remover a senha)' : 'Criar senha'}<input id="sn_nova" type="password"></label></div>
   <div class="bar" style="margin-top:8px"><button onclick="senhaSalvar(${tem})">${tem ? 'Alterar / remover' : 'Ativar senha'}</button></div><p id="sn_msg"></p></div>`;
}
async function senhaSalvar(tem) {
  const atual = tem ? document.getElementById('sn_atual').value : '', nova = document.getElementById('sn_nova').value;
  if (!tem && !nova) { document.getElementById('sn_msg').textContent = 'Digite a senha que deseja criar.'; return; }
  const r = await window.api.senhaDefinir(atual, nova);
  if (!r.ok) { document.getElementById('sn_msg').innerHTML = '<span class="red">' + esc(r.erro) + '</span>'; return; }
  alert(r.tem ? 'Senha ativada. Ela será pedida na próxima vez que abrir o programa.' : 'Senha removida.');
  senhaCarregar();
}

/* ---------- BACKUP DUPLO ---------- */
async function backupExtraCarregar() {
  const raiz = document.getElementById('bk-extra');
  if (!raiz) return;
  let info;
  try { info = await window.api.cfgInfo(); } catch (e) { return; }
  if (S.view !== 'backup' || !document.getElementById('bk-extra')) return;
  PCINFO = info;
  let h;
  if (info.backupExtra) {
    h = `<div class="card"><b>🛡️ Backup duplo ativado</b>
      <p>Cópia extra em: <code>${esc(info.backupExtra)}</code></p>
      <p class="mut">Última cópia: ${info.ultimoEspelho ? esc(fmtDT(info.ultimoEspelho)) : 'ainda não'} — o programa copia sozinho poucos segundos depois de cada alteração (dados, backups diários e fotos/documentos).</p>
      ${info.erroEspelho ? `<div class="warn">Não consegui copiar: ${esc(info.erroEspelho)}. Confira se a pasta/unidade está disponível.</div>` : ''}
      <div class="bar"><button class="ghost" onclick="bkAgora()">Copiar agora</button><button class="ghost" onclick="bkEscolher()">Trocar pasta</button><button class="ghost bad" onclick="bkRemover()">Parar</button></div></div>`;
  } else {
    h = `<div class="card"><b>🛡️ Backup duplo (recomendado)</b>
      <p class="mut">Além da cópia no próprio PC, o programa mantém outra cópia automática em uma segunda pasta. Se essa pasta fizer parte do <b>Google Drive para computador</b>, seus dados (inclusive fotos e documentos) vão para a nuvem e sobrevivem a um defeito ou roubo do PC.</p>
      ${info.drives.length ? `<p>✅ Encontrei o Google Drive neste PC:</p><div class="bar">${info.drives.map((d, i) => `<button onclick="bkUsarDrive(${i})">Usar ${esc(d)}</button>`).join('')}</div>`
        : `<p class="mut">Não encontrei o Google Drive neste PC. Para usar: <button class="sm" onclick="window.api.abrirUrl('https://www.google.com/drive/download/')">baixe o Google Drive para computador</button>, instale e entre na sua conta (ele cria a unidade "Meu Drive"). Depois volte aqui. Também serve um pendrive ou HD externo.</p>`}
      <div class="bar" style="margin-top:8px"><button class="ghost" onclick="bkEscolher()">Escolher outra pasta…</button></div>
      <p class="mut">Cuidado (LGPD): a cópia contém CPF, RG e fotos dos moradores. Use apenas um Drive/pendrive seu e protegido.</p></div>`;
  }
  raiz.innerHTML = h;
}
async function bkUsarDrive(i) {
  const d = PCINFO && PCINFO.drives[i]; if (!d) return;
  const r = await window.api.bkEscolher(d);
  if (r && r.erro) alert(r.erro);
  backupExtraCarregar();
}
async function bkEscolher() {
  const r = await window.api.bkEscolher();
  if (r && r.erro) alert(r.erro);
  backupExtraCarregar();
}
async function bkAgora() {
  const r = await window.api.bkAgora();
  alert(r && r.ok ? 'Cópia feita!' : 'Não consegui copiar: ' + ((r && r.erro) || ''));
  backupExtraCarregar();
}
async function bkRemover() {
  if (!confirm('Parar o backup extra? O que já foi copiado continua na pasta.')) return;
  await window.api.bkRemover();
  backupExtraCarregar();
}

// avisos do programa: celular sincronizou / dados novos chegaram
if (window.api && window.api.onExterno) {
  window.api.onExterno(s => {
    if (s) { externoStr = s; aplicarExterno(); }
    else if (S.view === 'celular') celularCarregar();
  });
}
