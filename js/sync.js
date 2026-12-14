/* ---------- SINCRONIZAÇÃO (celular → PC) ----------
   No PC este arquivo não faz nada. No celular (navegador ou app), guarda os dados no aparelho
   e, quando o PC está ligado, troca as alterações com ele. */
const SYK = 'gestao_sync_v1';
const SY = (() => {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(SYK) || '{}') || {}; } catch (e) { /* vazio */ }
  return Object.assign({ endereco: '', codigo: '', ultima: '', estado: 'novo', erro: '' }, o, { rodando: false, pend: false, rerender: false });
})();
const SERVIDO_PELO_PC = REMOTO && location.hostname !== 'localhost';
function salvarSyLocal() {
  try { localStorage.setItem(SYK, JSON.stringify({ endereco: SY.endereco, codigo: SY.codigo, ultima: SY.ultima, estado: SY.estado, erro: SY.erro })); } catch (e) { /* ignora */ }
}
function syncUrl(p) { return String(SY.endereco || '').replace(/\/+$/, '') + p; }
function normEndereco(t) {
  t = String(t || '').trim();
  if (!t) return '';
  if (!/^https?:\/\//i.test(t)) t = 'http://' + t;
  if (!/^https:/i.test(t) && !/:\d+(\/|$)/.test(t.replace(/^https?:\/\//i, ''))) t = t.replace(/\/+$/, '') + ':8765';
  return t.replace(/\/+$/, '');
}
const normCodigo = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtCodigo = t => { t = normCodigo(t); return t.length === 8 ? t.slice(0, 4) + '-' + t.slice(4) : t; };

function chip() {
  const el = document.getElementById('chip');
  if (!el) return;
  if (!REMOTO) { el.style.display = 'none'; return; }
  const hora = SY.ultima ? new Date(SY.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  let t = '', c = '';
  if (!SY.codigo || !SY.endereco) { t = '📵 Não conectado ao PC'; c = 'c-off'; }
  else if (SY.rodando) { t = '🔄 Sincronizando…'; c = 'c-sync'; }
  else if (SY.estado === 'ok') { t = '🟢 Sincronizado' + (hora ? ' às ' + hora : ''); c = 'c-ok'; }
  else if (SY.estado === 'codigo') { t = '🔴 Código inválido'; c = 'c-bad'; }
  else { t = '🟠 PC fora de alcance — salvo no celular'; c = 'c-warn'; }
  el.className = 'chip ' + c; el.textContent = t; el.style.display = '';
  el.onclick = () => go('sync');
}

let tSync = null;
function agendarSync() {
  if (!REMOTO || !SY.codigo || !SY.endereco) return;
  SY.pend = true;
  clearTimeout(tSync);
  tSync = setTimeout(() => sincronizar(), 2500);
}

async function sincronizar(manual) {
  if (!REMOTO || !SY.codigo || !SY.endereco || SY.rodando) return;
  if (document.getElementById('modal').innerHTML) { SY.pend = true; return; } // não mexe enquanto edita
  SY.rodando = true; SY.pend = false; chip();
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 60000);
  try {
    const r = await fetch(syncUrl('/api/sync'), {
      method: 'POST', signal: ctl.signal,
      headers: { 'Authorization': 'Bearer ' + SY.codigo, 'Content-Type': 'application/json' },
      body: JSON.stringify({ db: DB })
    });
    if (r.status === 401) { SY.estado = 'codigo'; SY.erro = 'O código não confere.'; throw 0; }
    if (r.status === 429) { SY.estado = 'offline'; SY.erro = 'Muitas tentativas. Aguarde um minuto.'; throw 0; }
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    // junta com o que está no aparelho agora (pode ter mudado durante o envio)
    const info = Merge.mergeInfo(j.db, DB);
    if (info.difereDeB) {
      DB = migrar(info.db); SNAP = Merge.snapshot(DB);
      try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* ignora */ }
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !document.getElementById('modal').innerHTML) SY.rerender = true;
      else render();
    }
    SY.estado = 'ok'; SY.erro = ''; SY.ultima = new Date().toISOString();
    if (info.difereDeA) agendarSync(); // houve edição durante o envio: manda de novo
  } catch (e) {
    if (SY.estado !== 'codigo' && !SY.erro) SY.erro = '';
    if (SY.estado !== 'codigo') { SY.estado = 'offline'; if (!SY.erro) SY.erro = 'Não consegui falar com o PC. Ele está ligado e com o programa aberto?'; }
    SY.pend = true;
  } finally {
    clearTimeout(to); SY.rodando = false; salvarSyLocal(); chip();
    if (S.view === 'sync') render();
  }
}

async function salvarSy() {
  let bruto = document.getElementById('sy_end').value; const lk = bruto.match(/[?&]c=([A-Za-z0-9-]+)/);
  if (lk) { document.getElementById('sy_cod').value = lk[1]; bruto = bruto.split('?')[0].replace(/\/+$/, ''); document.getElementById('sy_end').value = bruto; }
  const end = normEndereco(bruto);
  const cod = normCodigo(document.getElementById('sy_cod').value);
  const msg = document.getElementById('sy_msg');
  if (!end || cod.length !== 8) { msg.innerHTML = '<span class="red">Preencha o endereço do PC e o código de 8 letras/números.</span>'; return; }
  msg.textContent = 'Testando conexão…';
  try {
    const r = await fetch(end + '/api/ping?t=' + encodeURIComponent(cod));
    const j = await r.json();
    if (!j || j.app !== 'gestao-kitnets') throw 0;
    if (!j.auth) { msg.innerHTML = '<span class="red">O PC respondeu, mas o código está errado. Confira na tela "📱 Celular" do programa no PC.</span>'; return; }
  } catch (e) {
    msg.innerHTML = '<span class="red">Não encontrei o PC nesse endereço. Confira se o celular está no mesmo Wi-Fi, se o programa está aberto no PC e se o servidor está ligado.</span>'; return;
  }
  SY.endereco = end; SY.codigo = cod; SY.estado = 'novo'; SY.erro = ''; salvarSyLocal();
  await sincronizar(true);
  render();
}
function desconectarSy() {
  if (!confirm('Desconectar este celular do PC? Os dados continuam salvos aqui no celular.')) return;
  SY.codigo = ''; SY.estado = 'novo'; salvarSyLocal(); chip(); render();
}

function syncView() {
  if (!REMOTO) return '<h2>🔄 Sincronização</h2><p class="mut">Esta tela é usada no celular.</p>';
  const conectado = SY.codigo && SY.endereco;
  const quando = SY.ultima ? new Date(SY.ultima).toLocaleString('pt-BR') : 'nunca';
  return `<h2>🔄 Sincronização com o PC</h2>
 <div class="card">${conectado
    ? `<b>${SY.estado === 'ok' ? '🟢 Conectado' : SY.estado === 'codigo' ? '🔴 Código inválido' : '🟠 PC fora de alcance'}</b> a <code>${esc(SY.endereco)}</code><br><span class="mut">Última sincronização: ${esc(quando)}</span>${SY.estado !== 'ok' && SY.erro ? `<div class="warn" style="margin-top:8px">${esc(SY.erro)}</div>` : ''}`
    : '<b>📵 Ainda não conectado ao PC.</b> Preencha abaixo, ou escaneie o QR code mostrado no programa do PC (tela "📱 Celular").'}</div>
 <h3>Dados da conexão</h3>
 <div class="grid">
  <label class="full">Endereço do PC<input id="sy_end" value="${esc(SY.endereco || (SERVIDO_PELO_PC ? location.origin : ''))}" placeholder="http://192.168.0.10:8765 (ou cole o link com código)" autocapitalize="off" autocorrect="off"></label>
  <label class="full">Código de acesso<input id="sy_cod" value="${esc(fmtCodigo(SY.codigo))}" placeholder="XXXX-XXXX" autocapitalize="characters" autocorrect="off"></label>
 </div>
 <div class="bar" style="margin-top:10px"><button onclick="salvarSy()">${conectado ? 'Salvar e sincronizar agora' : 'Conectar'}</button>${conectado ? '<button class="ghost" onclick="sincronizar(true)">Sincronizar agora</button><button class="ghost bad" onclick="desconectarSy()">Desconectar</button>' : ''}</div>
 <p id="sy_msg" class="mut"></p>
 <h3>Como funciona</h3>
 <p class="mut">Tudo que você faz aqui fica salvo no celular na hora. Quando o PC está ligado e com o programa aberto, as alterações são enviadas e as do PC chegam aqui automaticamente (a cada minuto e a cada alteração). Se o PC estiver desligado, nada se perde: assim que ele ligar, tudo é sincronizado. Se a mesma informação for alterada nos dois lugares, vale a alteração mais recente.</p>`;
}

function backupViewRemoto() {
  return `<h2>Backup dos dados</h2>
 <div class="card"><b>🛡️ O PC guarda o backup.</b> Seus dados ficam neste celular e são copiados para o computador a cada sincronização. Veja o estado na tela <a href="#" onclick="go('sync');return false">🔄 Sincronização</a>.</div>
 <div class="bar" style="margin-top:12px"><button class="ghost" onclick="exportJSON()">⬇️ Baixar cópia dos dados (sem as fotos)</button><button class="ghost" onclick="exportCSV()">Exportar planilhas (CSV)</button></div>
 <p class="mut">Último backup baixado: ${DB.ultimoBackup ? new Date(DB.ultimoBackup).toLocaleString('pt-BR') : 'nunca'}</p>
 <h3>Aviso sobre dados pessoais (LGPD)</h3>
 <p class="mut">Este sistema guarda CPF, RG e telefones de terceiros. Mantenha o celular com bloqueio de tela e não compartilhe o código de acesso.</p>`;
}

// ---- inicialização (só no celular) ----
(function () {
  if (window.api) { const n = document.getElementById('nav-cel'); if (n) n.style.display = ''; }
  if (!REMOTO) return;
  const n = document.getElementById('nav-sync'); if (n) n.style.display = '';
  // pareamento pelo QR code: endereço do PC + ?c=CODIGO
  try {
    const q = new URLSearchParams(location.search);
    const c = normCodigo(q.get('c'));
    if (c.length === 8 && SERVIDO_PELO_PC) {
      SY.codigo = c; SY.endereco = location.origin; SY.estado = 'novo'; SY.erro = ''; salvarSyLocal();
      history.replaceState(null, '', location.pathname);
    }
  } catch (e) { /* ignora */ }
  if (!SY.codigo) S.view = 'sync';
  chip();
  document.addEventListener('focusout', () => {
    if (!SY.rerender) return;
    setTimeout(() => {
      const ae = document.activeElement;
      if (SY.rerender && (!ae || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) { SY.rerender = false; render(); }
    }, 300);
  });
  // com endereço seguro (https), o Chrome guarda o programa e ele abre mesmo com o PC desligado
  if (SERVIDO_PELO_PC && window.isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  setInterval(() => sincronizar(), 60000);
  window.addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
  setTimeout(() => sincronizar(), 600);
})();
