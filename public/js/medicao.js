// Medição do site: Pixel da Meta, GA4, Google Ads e Google Tag Manager.
// Só é incluído nas páginas quando há algum ID em src/data/medicao.json, e só carrega
// os scripts de terceiros depois que o visitante aceita (LGPD). Não é gerado da prévia.
(function () {
  var cfg = window.MEDICAO || {};
  if (!cfg.metaPixelId && !cfg.ga4Id && !cfg.googleAdsId && !cfg.gtmId) return;
  var CHAVE = 'arsenal-medicao', ligado = false;
  function le() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function grava(v) { try { localStorage.setItem(CHAVE, v); } catch (e) {} }

  // Página -> nome do conteúdo, para o ViewContent.
  var PAGINAS = { '/degustacao': 'Régua de degustação', '/kits': 'Kits e presentes', '/cardapio': 'Cardápio', '/cervejas-de-monte-verde': 'Cervejas de Monte Verde', '/o-que-fazer-em-monte-verde': 'O que fazer em Monte Verde' };
  var caminho = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';

  function evento(nome, meta, params) {
    if (!ligado) return;
    params = params || {};
    if (window.gtag) window.gtag('event', nome, params);
    // Conversão do Google Ads: só os eventos que têm rótulo em medicao.json (googleAdsConversoes).
    var rotulo = cfg.googleAdsConversoes && cfg.googleAdsConversoes[nome];
    if (window.gtag && rotulo) window.gtag('event', 'conversion', { send_to: rotulo, value: 1.0, currency: 'BRL' });
    // Para o Tag Manager: o mesmo evento como evento de dataLayer, para servir de acionador.
    if (cfg.gtmId) { var ev = { event: nome }; for (var k in params) ev[k] = params[k]; window.dataLayer.push(ev); }
    if (window.fbq) {
      if (meta) window.fbq('track', meta, params);
      else window.fbq('trackCustom', nome, params);
    }
  }

  function liga() {
    if (ligado) return; ligado = true;
    if (cfg.metaPixelId) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', cfg.metaPixelId);
      window.fbq('track', 'PageView');
    }
    var gid = cfg.ga4Id || cfg.googleAdsId;
    if (gid) {
      var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gid); document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      if (cfg.ga4Id) window.gtag('config', cfg.ga4Id);
      if (cfg.googleAdsId) window.gtag('config', cfg.googleAdsId);
    }
    if (cfg.gtmId) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(cfg.gtmId); document.head.appendChild(g);
    }
    if (PAGINAS[caminho]) evento('ver_pagina_oferta', 'ViewContent', { content_name: PAGINAS[caminho] });
  }

  // Cliques que valem como intenção de visita.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a,button'); if (!a) return;
    var h = a.getAttribute('href') || '', p = { pagina: caminho };
    if (h.indexOf('google.com/maps/dir') > -1) evento('como_chegar', 'FindLocation', p);
    else if (h.indexOf('google.com/maps/search') > -1) evento('ver_no_google', null, p);
    else if (h.indexOf('wa.me') > -1) evento('whatsapp', 'Contact', p);
    else if (a.id === 'btn-degustacao' && a.getAttribute('aria-expanded') === 'true') evento('abrir_regua', null, p);
    else if (a.getAttribute('data-rola') === '#lojas') evento('ver_lojas', null, p);
  });

  var escolha = le();
  if (escolha === 'sim') { liga(); return; }
  if (escolha === 'nao') return;

  // Aviso de cookies: aparece uma vez, acima da barra de atalhos.
  var st = document.createElement('style');
  st.textContent = '.avc{position:fixed;left:12px;right:12px;bottom:76px;z-index:60;max-width:520px;margin-inline:auto;background:#f8f2e4;color:#14291f;border:1px solid rgba(20,41,31,.16);border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(20,41,31,.22);font:400 .9375rem/1.4 "Source Sans 3",system-ui,sans-serif}.avc p{margin:0 0 10px}.avc a{color:#16302a;text-decoration:underline}.avc div{display:flex;gap:8px}.avc button{flex:1;min-height:44px;border-radius:999px;font:600 .9375rem/1 inherit;cursor:pointer;border:1px solid #1d3b2f;background:transparent;color:#1d3b2f}.avc button[data-ok]{background:#1d3b2f;color:#f8f2e4}';
  document.head.appendChild(st);
  var d = document.createElement('div');
  d.className = 'avc'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Aviso de cookies');
  d.innerHTML = '<p>Podemos usar cookies para melhorar o site e os nossos anúncios? É só um toque.' + (cfg.politicaUrl ? ' <a href="' + cfg.politicaUrl + '">Política de privacidade</a>' : '') + '</p><div><button type="button">Recusar</button><button type="button" data-ok>Aceitar</button></div>';
  d.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var ok = b.hasAttribute('data-ok'); grava(ok ? 'sim' : 'nao'); d.remove(); if (ok) liga();
  });
  document.body.appendChild(d);
})();
