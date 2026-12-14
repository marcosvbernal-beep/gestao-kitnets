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
  const opcoes = (tsi.https && tsi.dns ? [{ ip: tsi.dns, tipo: 'https', nome: 'Tailscale HTTPS' }] : []).concat(rede, ts);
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
    h += passo(2, 'Conectar o celular (mesmo Wi-Fi do PC)', `
      ${opcoes.length > 1 ? `<label>Endereço do PC<select onchange="S.celIp=this.value;celularCarregar()">${opcoes.map(i => `<option value="${esc(i.ip)}" ${i.ip === S.celIp ? 'selected' : ''}>${esc(i.ip)} — ${i.tipo === 'https' ? 'endereço seguro (HTTPS) — abre mesmo com o PC desligado' : i.tipo === 'tailscale' ? 'Tailscale (fora de casa)' : 'rede de casa (' + esc(i.nome) + ')'}</option>`).join('')}</select></label>` : ''}
      ${base ? `<div class="pair"><div id="qrbox" class="qr">…</div><div>
        <p><b>1.</b> Conecte o celular no <b>mesmo Wi-Fi</b> do PC.<br><b>2.</b> Abra a <b>câmera</b> do celular e aponte para o QR code ao lado (ou digite no Chrome do celular o endereço abaixo).<br><b>3.</b> Vai abrir o programa já conectado. No Chrome toque em <b>⋮ → Adicionar à tela inicial</b> para ter um ícone.</p>
        <p>Endereço: <code>${esc(base)}</code><br>Código de acesso: <code class="big">${esc(cod)}</code></p>
        <div class="bar"><button class="ghost" onclick="celCopiar(1)">Copiar link com código</button><button class="ghost" onclick="celCopiar(2)">Copiar só o endereço</button></div></div></div>`
        : '<div class="warn">Não encontrei a rede deste PC. Conecte o PC ao Wi-Fi ou cabo de rede e abra esta tela de novo.</div>'}
      <p class="mut">Se não abrir no celular: confira o Wi-Fi, o aviso do Firewall (passo 1) e se o endereço começa com os mesmos números do Wi-Fi.</p>`, !!info.ultimaSyncCel);

    h += passo(3, 'Usar fora de casa (opcional) — Tailscale', ts.length
      ? `<p>✅ Tailscale detectado neste PC. Escolha o endereço <b>${esc(ts[0].ip)}</b> no passo 2 e conecte o celular de novo. No celular o Tailscale também precisa estar instalado e ligado, com a mesma conta.</p>
         <div class="card" style="background:#f7fafd"><b>🌐 Abrir o programa no celular mesmo com o PC desligado (HTTPS)</b>
         <p class="mut">Com o endereço seguro do Tailscale, o celular guarda o programa no Chrome e ele abre até com o PC desligado ou fechado. As alterações ficam salvas no celular e sincronizam quando o PC voltar.</p>
         ${tsi.https ? `<p>✅ Ativado: <code>https://${esc(tsi.dns)}</code></p><div class="bar"><button class="ghost" onclick="celHttps(false)">Desativar</button></div>` : `<ol><li>No site do Tailscale, em <b>DNS</b>, ligue <b>MagicDNS</b> e <b>HTTPS Certificates</b>. <button class="sm" onclick="window.api.abrirUrl('https://login.tailscale.com/admin/dns')">Abrir</button></li><li>Depois clique: <button class="sm" onclick="celHttps(true)">Ativar endereço seguro</button></li><li>No passo 2, escolha o endereço "HTTPS", escaneie o QR de novo no celular e, no Chrome, toque em <b>⋮ → Instalar app</b> (ou Adicionar à tela inicial).</li></ol>`}</div>`
      : `<p class="mut">Sem isso o celular só sincroniza com o PC dentro do mesmo Wi-Fi. O Tailscale é gratuito, cria uma "rede privada" entre seus aparelhos e não abre o seu PC para a internet.</p>
         <ol><li>No PC: <button class="sm" onclick="window.api.abrirUrl('https://tailscale.com/download')">Baixar Tailscale</button>, instale e entre com uma conta (Google serve).</li>
         <li>No celular: <button class="sm" onclick="window.api.abrirUrl('https://play.google.com/store/apps/details?id=com.tailscale.ipn')">Abrir na Play Store</button>, instale e entre com a <b>mesma conta</b>.</li>
         <li>Volte aqui e <button class="sm" onclick="celularCarregar()">Verificar de novo</button>. Vai aparecer um novo endereço (100.x.x.x) no passo 2.</li></ol>`, ts.length > 0);

    h += passo(4, 'Aplicativo Android (APK) — recomendado', `<p>O aplicativo guarda os dados no celular, <b>abre sem internet e com o PC desligado</b>, e sincroniza com o PC quando ele estiver ligado. É a mesma tela do programa.</p>
      <ol><li>Neste PC: <button class="sm" onclick="window.api.abrirUrl(APK_LINK)">Abrir a página de download</button> <button class="sm ghost" onclick="celCopiarApk()">Copiar o link</button> (envie o link para o seu celular, por exemplo pelo WhatsApp).</li>
      <li>No celular, abra o link e baixe o arquivo <b>app-debug.apk</b>. Quando o Android perguntar, permita <b>instalar apps desta fonte</b> e toque em <b>Instalar</b>.</li>
      <li>Abra o aplicativo <b>Kitnets</b>. Na tela de sincronização, cole o <b>link com código</b> (botão "Copiar link com código" no passo 2) e toque em <b>Conectar</b>. Ou digite o endereço do PC e o código <code>${esc(cod)}</code>.</li></ol>
      <p class="mut">Se a página não tiver o arquivo ainda, o APK precisa ser gerado uma vez (veja a pasta android-app, arquivo LEIA-ME). Sem o aplicativo, o Chrome do celular também funciona usando o QR code do passo 2.</p>`, false);

    h += passo(5, 'Segurança e última sincronização', `
      <p>Última sincronização de um celular: <b>${info.ultimaSyncCel ? esc(fmtDT(info.ultimaSyncCel)) : 'nenhuma ainda'}</b></p>
      <div class="bar"><button class="ghost bad" onclick="celNovoCodigo()">Gerar novo código</button></div>
      <p class="mut">Perdeu o celular ou quer tirar o acesso dele? Gere um novo código: os celulares conectados deixam de sincronizar até digitarem o novo. Não abra portas no roteador para este programa.</p>`, false);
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
