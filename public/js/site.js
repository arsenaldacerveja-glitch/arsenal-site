// Horários das lojas (fuso de São Paulo). Gerado da prévia por scripts/portar-previa.py.
const H = {
  gs: {0:[10,19],3:[10,19],4:[10,19],5:[10,23],6:[10,24]},
  vg: {0:[10,19],1:[10,19],2:[10,19],3:[10,19],4:[10,19],5:[10,23],6:[10,24]}
};
const DIAS = ['dom','seg','ter','qua','qui','sex','sáb'];
function agoraSP(){
  const p = new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date());
  const g = t => p.find(x => x.type === t).value;
  const d = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(g('weekday'));
  return {d, h: (parseInt(g('hour'),10) % 24) + parseInt(g('minute'),10)/60};
}
function status(id){
  const {d,h} = agoraSP(), hoje = H[id][d];
  if (hoje && h >= hoje[0] && h < hoje[1]) return {e:'aberto', dias:0, hora:0, t:'Aberto · fecha ' + (hoje[1] === 24 ? 'à meia-noite' : 'às ' + hoje[1] + 'h')};
  if (hoje && h < hoje[0]) return {e:'fechado', dias:0, hora:hoje[0], t:'Abre hoje às ' + hoje[0] + 'h', c:'Abre às ' + hoje[0] + 'h'};
  for (let i = 1; i <= 7; i++){ const n = (d + i) % 7; if (H[id][n]) return {e:'fechado', dias:i, hora:H[id][n][0], t:'Abre ' + (i === 1 ? 'amanhã' : DIAS[n]) + ' às ' + H[id][n][0] + 'h', c:'Abre ' + (i === 1 ? 'amanhã' : DIAS[n])}; }
  return {e:'fechado', dias:9, hora:0, t:'Fechado'};
}
const est = {}; let abertas = 0;
for (const id of ['gs','vg']){
  const s = est[id] = status(id); if (s.e === 'aberto') abertas++;
  document.querySelectorAll('[data-loja="'+id+'"]').forEach(el => el.dataset.e = s.e);
  document.querySelectorAll('[data-loja-txt="'+id+'"]').forEach(el => el.textContent = s.t);
}
document.getElementById('dot-geral').dataset.e = abertas ? 'aberto' : 'fechado';
// Loja aberta primeiro nas listas marcadas com data-ordena (empate: Galeria Suíça primeiro).
{ const peso = id => (est[id].e === 'aberto' ? 0 : 1);
  const ordem = ['gs','vg'].sort((a,b) => peso(a) - peso(b) || est[a].dias - est[b].dias || est[a].hora - est[b].hora);
  document.querySelectorAll('[data-ordena]').forEach(box => ordem.forEach(id => { const el = box.querySelector(':scope > [data-ordem="'+id+'"]'); if (el) box.appendChild(el); })); }
const prox = [est.gs, est.vg].sort((a,b) => a.dias - b.dias || a.hora - b.hora)[0];
document.getElementById('txt-geral').textContent = abertas === 2 ? '2 lojas abertas' : abertas === 1 ? '1 loja aberta' : prox.t;
document.getElementById('txt-curto').textContent = abertas === 2 ? 'Aberto agora' : abertas === 1 ? '1 loja aberta' : (prox.c || prox.t);
// Tabelas de horário: marca a linha de hoje.
{ const d = String(agoraSP().d); document.querySelectorAll('[data-dias]').forEach(li => { if (li.dataset.dias.split(' ').includes(d)) li.dataset.hoje = ''; }); }

// Menu do topo.
const btnMenu = document.getElementById('btn-menu'), menu = document.getElementById('menu');
function fechaMenu(){ menu.hidden = true; btnMenu.setAttribute('aria-expanded','false'); btnMenu.setAttribute('aria-label','Abrir menu'); }
btnMenu.addEventListener('click', () => {
  const abrir = menu.hidden; menu.hidden = !abrir;
  if (abrir){ const hdr = btnMenu.closest('.hdr'), topo = hdr.getBoundingClientRect().top; if (topo > 0) window.scrollBy({top: topo, behavior: 'instant'}); menu.scrollTop = 0; }
  btnMenu.setAttribute('aria-expanded', String(abrir)); btnMenu.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
});
menu.addEventListener('click', e => { if (e.target.closest('a')) fechaMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') fechaMenu(); });

// Fotos: começa a baixar uma tela e meia antes de chegar (o lazy do Safari espera demais).
(function () {
  var fotos = document.querySelectorAll('img[loading="lazy"]');
  if (!('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var img = e.target; img.loading = 'eager'; io.unobserve(img);
      var trilho = img.closest('.carrossel__trilho, .esteira');
      if (trilho) trilho.querySelectorAll('img[loading="lazy"]').forEach(function (i) { i.loading = 'eager'; io.unobserve(i); });
    });
  }, { rootMargin: '150% 0px 150% 0px' });
  fotos.forEach(function (i) { io.observe(i); });
})();
// Links que só rolam a página (não mudam de página).
document.addEventListener('click', e => {
  const a = e.target.closest('[data-rola]'); if (!a) return;
  e.preventDefault();
  const alvo = document.querySelector(a.dataset.rola);
  if (alvo) alvo.scrollIntoView({behavior:'smooth', block:'start'});
});

// Carrosséis de fotos (régua e lojas): passam sozinhos, aceitam dedo, setas e teclado.
document.querySelectorAll('.carrossel').forEach(c => {
  const t=c.querySelector('.carrossel__trilho'), n=t.children.length, pts=c.querySelector('.carrossel__pontos');
  const tempo=+c.dataset.tempo||3500;
  for(let i=0;i<n;i++) pts.appendChild(document.createElement('i'));
  const atual=()=>t.clientWidth?Math.round(t.scrollLeft/t.clientWidth):0;
  const marca=()=>{const k=atual();[...pts.children].forEach((p,i)=>p.classList.toggle('on',i===k));};
  const ir=i=>t.scrollTo({left:((i%n)+n)%n*t.clientWidth,behavior:'smooth'});
  let timer=null, visivel=false, pausado=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const liga=()=>{clearInterval(timer); if(visivel&&!pausado) timer=setInterval(()=>ir(atual()+1),tempo);};
  const pausa=()=>{pausado=true;clearInterval(timer);};
  t.addEventListener('scroll',marca,{passive:true}); marca();
  c.querySelector('.carrossel__seta--ant').addEventListener('click',()=>{pausa();ir(atual()-1);});
  c.querySelector('.carrossel__seta--prox').addEventListener('click',()=>{pausa();ir(atual()+1);});
  t.addEventListener('pointerdown',pausa); t.addEventListener('touchstart',pausa,{passive:true});
  c.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){pausa();ir(atual()-1);}if(e.key==='ArrowRight'){pausa();ir(atual()+1);}});
  if('IntersectionObserver' in window) new IntersectionObserver(es=>{visivel=es[0].isIntersecting;liga();},{threshold:.4}).observe(c);
  else {visivel=true;liga();}
});
// Botão "Fazer degustação": abre e fecha as informações.
(function(){
  const b=document.getElementById('btn-degustacao'), p=document.getElementById('painel-degustacao'); if(!b||!p) return;
  b.addEventListener('click',()=>{
    const abrir=p.hidden; p.hidden=!abrir; b.setAttribute('aria-expanded',String(abrir));
    b.querySelector('.pulsa__txt').textContent=abrir?'Fechar':'Fazer degustação';
    if(abrir) b.scrollIntoView({behavior:'smooth',block:'start'});
  });
})();
// Calendário de eventos: esconde o que já passou e diz quanto falta para cada um.
(function(){
  const evs=document.querySelectorAll('.evento'); if(!evs.length) return;
  const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());   // AAAA-MM-DD
  const dias=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  const br=s=>s.slice(8)+'/'+s.slice(5,7);
  let vivos=0;
  evs.forEach(ev=>{
    const ini=ev.dataset.ini, fim=ev.dataset.fim, q=ev.querySelector('[data-quando]');
    if(hoje>fim){ ev.hidden=true; return; }
    vivos++;
    if(hoje>=ini){ q.textContent = ini===fim ? 'Hoje' : 'Acontecendo agora · até '+br(fim); q.dataset.agora=''; }
    else { const n=dias(hoje,ini); q.textContent = n===1 ? 'Amanhã' : 'Em '+n+' dias'; }
    ev.querySelectorAll('[data-dia]').forEach(li=>{ if(li.dataset.dia<hoje) li.hidden=true; else if(li.dataset.dia===hoje) li.dataset.hoje=''; });
    const ag=ev.querySelector('.evento__agenda'); if(ag && !ag.querySelector('li:not([hidden])')) ag.hidden=true;
  });
  const vazio=document.getElementById('eventos-vazio'); if(vazio) vazio.hidden=vivos>0;
})();
// Esteiras: cada cartão anda por transform, sem rolagem nativa (no iPhone, rolar por script trava e pisca).
// Anda sozinha e devagar; o dedo segura, arrasta e solta com inércia; dá a volta sem emenda.
function esteira(e, vel){
  const t = e.querySelector('.esteira__trilho'); if (!t || !t.children.length) return;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)');
  const originais = [...t.children];
  let itens = [], L = 1, larg = 0;
  let pos = 0, v = 0, raf = 0, ant = 0, visivel = false, pausa = false, dedo = null, arrastou = false;
  e.classList.add('esteira--viva'); e.scrollLeft = 0;
  function pinta(){
    for (const i of itens){
      let y = i.n - pos;
      y = ((y + i.w) % L + L) % L - i.w;                 // sai pela esquerda, volta pela direita
      i.el.style.transform = 'translate3d(' + (y - i.n).toFixed(2) + 'px,0,0)';
    }
  }
  function mede(){
    t.querySelectorAll('[data-copia]').forEach(c => c.remove());
    originais.forEach(c => { c.style.transform = ''; });
    const cs = getComputedStyle(t), vao = parseFloat(cs.columnGap) || 0;
    larg = e.clientWidth; if (!larg) return;             // página escondida: mede quando aparecer
    const volta = originais.reduce((s, c) => s + c.offsetWidth + vao, 0);
    const maior = Math.max(...originais.map(c => c.offsetWidth + vao));
    for (let k = 1; volta * k < larg + maior && k < 5; k++)   // telas muito largas: repete o conjunto
      originais.forEach(c => { const d = c.cloneNode(true); d.dataset.copia = ''; d.setAttribute('aria-hidden', 'true'); t.appendChild(d); });
    itens = [...t.children].map(c => ({el: c, n: c.offsetLeft, w: c.offsetWidth + vao}));
    L = itens.reduce((s, i) => s + i.w, 0) || 1;
    pinta();
  }
  function passo(agora){
    raf = 0;
    const dt = ant ? Math.min(50, agora - ant) : 16; ant = agora;
    const meta = (dedo || pausa || reduz.matches) ? 0 : vel;
    if (!(dedo && arrastou)){
      v += (meta - v) * (1 - Math.exp(-dt / 320));
      if (Math.abs(v - meta) < 0.0005) v = meta;
      pos += v * dt;
    }
    pos = ((pos % L) + L) % L;
    pinta();
    if (visivel && (dedo || v !== 0 || meta !== 0)) raf = requestAnimationFrame(passo); else ant = 0;
  }
  const liga = () => { if (!raf && visivel && larg){ ant = 0; raf = requestAnimationFrame(passo); } };
  e.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    dedo = {id: ev.pointerId, x0: ev.clientX, pos0: pos, am: [[ev.timeStamp, ev.clientX]]}; arrastou = false; liga();
  });
  e.addEventListener('pointermove', ev => {
    if (!dedo || ev.pointerId !== dedo.id) return;
    if (!arrastou){
      if (Math.abs(ev.clientX - dedo.x0) < 6) return;
      arrastou = true; dedo.x0 = ev.clientX; dedo.pos0 = pos; e.classList.add('arrasta');
      try { e.setPointerCapture(ev.pointerId); } catch (_){}
    }
    pos = dedo.pos0 - (ev.clientX - dedo.x0);
    dedo.am.push([ev.timeStamp, ev.clientX]); if (dedo.am.length > 5) dedo.am.shift();
    liga();
  });
  function solta(ev){
    if (!dedo || ev.pointerId !== dedo.id) return;
    if (arrastou){
      const a = dedo.am[0], b = dedo.am[dedo.am.length - 1], dt = b[0] - a[0];
      v = (dt > 0 && ev.timeStamp - b[0] < 90) ? Math.max(-3, Math.min(3, (a[1] - b[1]) / dt)) : 0;   // inércia do arrasto
    }
    dedo = null; e.classList.remove('arrasta'); liga();
  }
  e.addEventListener('pointerup', solta); e.addEventListener('pointercancel', solta);
  e.addEventListener('click', ev => { if (arrastou){ ev.preventDefault(); ev.stopPropagation(); arrastou = false; } }, true);
  e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse'){ pausa = true; } });
  e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse'){ pausa = false; liga(); } });
  e.addEventListener('focusin', () => { if (e.matches(':focus-visible')){ pausa = true; } });
  e.addEventListener('focusout', () => { pausa = false; liga(); });
  e.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault(); v = (ev.key === 'ArrowRight' ? 1 : -1) * larg * 0.6 / 320; liga();
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (e.clientWidth !== larg){ mede(); liga(); } }).observe(e);
  else window.addEventListener('resize', () => { mede(); liga(); });
  if ('IntersectionObserver' in window){
    new IntersectionObserver(es => { visivel = es[0].isIntersecting; liga(); }, {threshold: 0}).observe(e);
    // as fotos carregam um pouco antes de a esteira aparecer, para nenhum cartão entrar em branco
    const perto = new IntersectionObserver(es => { if (es[0].isIntersecting){ e.querySelectorAll('img').forEach(i => { i.loading = 'eager'; if (i.decode) i.decode().catch(() => {}); }); perto.disconnect(); } }, {rootMargin: '900px 0px'});
    perto.observe(e);
  } else { visivel = true; }
  mede(); liga();
}
document.querySelectorAll('.esteira').forEach(e => esteira(e, +e.dataset.vel || 0.034));
