/* ---------- Ajustes para o aplicativo Android (APK). No computador e no navegador não faz nada. ---------- */
(function () {
  const C = window.Capacitor;
  if (!C || !(C.isNativePlatform && C.isNativePlatform())) return;
  window.APK = true;
  const P = n => (C.Plugins || {})[n];
  // abrir links (WhatsApp, arquivos do PC) fora do aplicativo
  const abrirFora = u => { const L = P('AppLauncher'); if (L && L.openUrl) return L.openUrl({ url: u }).catch(() => { location.href = u; }); location.href = u; };
  window.open = function (u) { if (u) abrirFora(String(u)); return null; };
  // salvar/compartilhar arquivos (backup, planilhas): o celular não "baixa" como o computador
  window.download = function (name, content, type) {
    const F = P('Filesystem'), S = P('Share');
    if (!F || !S) { alert('Não consegui salvar o arquivo neste celular.'); return; }
    const txt = typeof content === 'string' ? content : String(content);
    F.writeFile({ path: name, data: txt, directory: 'CACHE', encoding: 'utf8' })
      .then(r => S.share({ title: name, url: r.uri, dialogTitle: 'Salvar ou enviar ' + name }))
      .catch(e => { if (!/cancel/i.test(String(e && e.message))) alert('Não consegui salvar o arquivo.'); });
  };
  // impressão / PDF não existem no celular
  window.imprimirContrato = function () { alert('Para imprimir ou salvar em PDF, use o programa no computador. No celular dá para ler o documento na tela.'); };
})();
