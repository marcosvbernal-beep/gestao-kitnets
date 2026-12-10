/* ---------- TELA "CELULAR" E BACKUP DUPLO (só no programa do PC) ---------- */
let PCINFO = null;
const fmtDT = iso => iso ? new Date(iso).toLocaleString('pt-BR') : '';

function aposRender() {
  if (S.view === 'docs') hidratarMiniaturas();
  if (window.api && S.view === 'celular') celularCarregar();
  if (window.api && S.view === 'backup') backupExtraCarregar();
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
  const opcoes = rede.concat(ts);
  if (!S.celIp || !opcoes.some(i => i.ip === S.celIp)) S.celIp = (opcoes[0] || {}).ip || '';
  const base = S.celIp ? `http://${S.celIp}:${info.porta}` : '';
  const link = base ? `${base}/?c=${cod.replace('-', '')}` : '';

  let h = `<p class="mut">Passo a passo para ver e alterar tudo do programa no seu celular Android. Os dados ficam no PC (que faz o backup) e o celular guarda uma cópia, sincronizando sozinho.</p>`;

  h += passo(1, 'Ligar o servidor do PC', `
    <p>Estado: ${on ? '<b class="green">🟢 ligado</b>' : '<b class="mut">⚪ desligado</b>'}</p>
    ${info.erroServidor ? `<div class="warn">${esc(info.erroServidor)}</div>` : ''}
    <div class="bar">${on ? '<button class="ghost" onclick="celLigar(false)">Desligar</button>' : '<button onclick="celLigar(true)">Ligar o servidor</button>'}</div>
    <p class="mut">Na primeira vez o Windows mostra um aviso de segurança (Firewall). Clique em <b>Permitir acesso</b> (marque "Redes particulares"). O PC precisa estar ligado e com este programa aberto para sincronizar.</p>`, on);

  if (on) {
    h += passo(2, 'Conectar o celular (mesmo Wi-Fi do PC)', `
      ${opcoes.length > 1 ? `<label>Endereço do PC<select onchange="S.celIp=this.value;celularCarregar()">${opcoes.map(i => `<option value="${esc(i.ip)}" ${i.ip === S.celIp ? 'selected' : ''}>${esc(i.ip)} — ${i.tipo === 'tailscale' ? 'Tailscale (fora de casa)' : 'rede de casa (' + esc(i.nome) + ')'}</option>`).join('')}</select></label>` : ''}
      ${base ? `<div class="pair"><div id="qrbox" class="qr">…</div><div>
        <p><b>1.</b> Conecte o celular no <b>mesmo Wi-Fi</b> do PC.<br><b>2.</b> Abra a <b>câmera</b> do celular e aponte para o QR code ao lado (ou digite no Chrome do celular o endereço abaixo).<br><b>3.</b> Vai abrir o programa já conectado. No Chrome toque em <b>⋮ → Adicionar à tela inicial</b> para ter um ícone.</p>
        <p>Endereço: <code>${esc(base)}</code><br>Código de acesso: <code class="big">${esc(cod)}</code></p>
        <div class="bar"><button class="ghost" onclick="celCopiar(1)">Copiar link com código</button><button class="ghost" onclick="celCopiar(2)">Copiar só o endereço</button></div></div></div>`
        : '<div class="warn">Não encontrei a rede deste PC. Conecte o PC ao Wi-Fi ou cabo de rede e abra esta tela de novo.</div>'}
      <p class="mut">Se não abrir no celular: confira o Wi-Fi, o aviso do Firewall (passo 1) e se o endereço começa com os mesmos números do Wi-Fi.</p>`, !!info.ultimaSyncCel);

    h += passo(3, 'Usar fora de casa (opcional) — Tailscale', ts.length
      ? `<p>✅ Tailscale detectado neste PC. Escolha o endereço <b>${esc(ts[0].ip)}</b> no passo 2 e conecte o celular de novo. No celular o Tailscale também precisa estar instalado e ligado, com a mesma conta.</p>`
      : `<p class="mut">Sem isso o celular só sincroniza com o PC dentro do mesmo Wi-Fi. O Tailscale é gratuito, cria uma "rede privada" entre seus aparelhos e não abre o seu PC para a internet.</p>
         <ol><li>No PC: <button class="sm" onclick="window.api.abrirUrl('https://tailscale.com/download')">Baixar Tailscale</button>, instale e entre com uma conta (Google serve).</li>
         <li>No celular: <button class="sm" onclick="window.api.abrirUrl('https://play.google.com/store/apps/details?id=com.tailscale.ipn')">Abrir na Play Store</button>, instale e entre com a <b>mesma conta</b>.</li>
         <li>Volte aqui e <button class="sm" onclick="celularCarregar()">Verificar de novo</button>. Vai aparecer um novo endereço (100.x.x.x) no passo 2.</li></ol>`, ts.length > 0);

    h += passo(4, 'Aplicativo Android (APK)', `<p class="mut">Nesta versão o celular usa o navegador Chrome e precisa do PC ligado para <b>abrir</b> o programa. O aplicativo instalável (APK), que abre e funciona mesmo com o PC desligado, guardando os dados no celular, chega na <b>próxima atualização</b>. Ela chega sozinha e este passo vai mostrar como instalar.</p>`, false);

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

async function celLigar(on) {
  const r = await window.api.srvLigar(on);
  if (on && r && !r.ok) alert(r.erro || 'Não consegui ligar o servidor.');
  celularCarregar();
}
async function celNovoCodigo() {
  if (!confirm('Gerar um novo código? Os celulares conectados vão parar de sincronizar até você digitar o novo código.')) return;
  await window.api.srvNovoCodigo();
  celularCarregar();
}
function celCopiar(tipo) {
  if (!PCINFO || !S.celIp) return;
  const base = `http://${S.celIp}:${PCINFO.porta}`;
  window.api.copy(tipo === 1 ? `${base}/?c=${PCINFO.token.replace('-', '')}` : base);
  alert('Copiado!');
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
