// Horários das lojas (fuso de São Paulo). Mesma tabela do texto das páginas: mudar nos dois lugares.
const H = {
  gs: {0:[10,19],3:[10,19],4:[10,19],5:[10,23],6:[10,24]},
  vg: {0:[10,22],1:[10,22],2:[10,22],3:[10,22],4:[10,22],5:[10,23],6:[10,24]}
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
  if (hoje && h < hoje[0]) return {e:'fechado', dias:0, hora:hoje[0], t:'Abre hoje às ' + hoje[0] + 'h'};
  for (let i = 1; i <= 7; i++){ const n = (d + i) % 7; if (H[id][n]) return {e:'fechado', dias:i, hora:H[id][n][0], t:'Abre ' + (i === 1 ? 'amanhã' : DIAS[n]) + ' às ' + H[id][n][0] + 'h'}; }
  return {e:'fechado', dias:9, hora:0, t:'Fechado'};
}
const est = {}; let abertas = 0;
for (const id of ['gs','vg']){
  const s = est[id] = status(id); if (s.e === 'aberto') abertas++;
  document.querySelectorAll('[data-loja="'+id+'"]').forEach(el => el.dataset.e = s.e);
  document.querySelectorAll('[data-loja-txt="'+id+'"]').forEach(el => el.textContent = s.t);
}
document.getElementById('dot-geral').dataset.e = abertas ? 'aberto' : 'fechado';
document.getElementById('txt-geral').textContent = abertas === 2 ? '2 lojas abertas' : abertas === 1 ? '1 loja aberta'
  : [est.gs, est.vg].sort((a,b) => a.dias - b.dias || a.hora - b.hora)[0].t;

// Menu do topo.
const btnMenu = document.getElementById('btn-menu'), menu = document.getElementById('menu');
function fechaMenu(){ menu.hidden = true; btnMenu.setAttribute('aria-expanded','false'); btnMenu.setAttribute('aria-label','Abrir menu'); }
btnMenu.addEventListener('click', () => {
  const abrir = menu.hidden; menu.hidden = !abrir;
  btnMenu.setAttribute('aria-expanded', String(abrir)); btnMenu.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
});
menu.addEventListener('click', e => { if (e.target.closest('a')) fechaMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') fechaMenu(); });

// Links que só rolam a página (não mudam de página).
document.addEventListener('click', e => {
  const a = e.target.closest('[data-rola]'); if (!a) return;
  e.preventDefault();
  const alvo = document.querySelector(a.dataset.rola);
  if (alvo) alvo.scrollIntoView({behavior:'smooth', block:'start'});
});

// Carrossel da régua: passa sozinho, aceita dedo, setas e teclado.
(function(){
  const c=document.getElementById('carrossel-regua'); if(!c) return;
  const t=c.querySelector('.carrossel__trilho'), n=t.children.length, pts=c.querySelector('.carrossel__pontos');
  for(let i=0;i<n;i++) pts.appendChild(document.createElement('i'));
  const atual=()=>t.clientWidth?Math.round(t.scrollLeft/t.clientWidth):0;
  const marca=()=>{const k=atual();[...pts.children].forEach((p,i)=>p.classList.toggle('on',i===k));};
  const ir=i=>t.scrollTo({left:((i%n)+n)%n*t.clientWidth,behavior:'smooth'});
  let timer=null, visivel=false, pausado=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const liga=()=>{clearInterval(timer); if(visivel&&!pausado) timer=setInterval(()=>ir(atual()+1),3500);};
  const pausa=()=>{pausado=true;clearInterval(timer);};
  t.addEventListener('scroll',marca,{passive:true}); marca();
  c.querySelector('.carrossel__seta--ant').addEventListener('click',()=>{pausa();ir(atual()-1);});
  c.querySelector('.carrossel__seta--prox').addEventListener('click',()=>{pausa();ir(atual()+1);});
  t.addEventListener('pointerdown',pausa); t.addEventListener('touchstart',pausa,{passive:true});
  c.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){pausa();ir(atual()-1);}if(e.key==='ArrowRight'){pausa();ir(atual()+1);}});
  if('IntersectionObserver' in window) new IntersectionObserver(es=>{visivel=es[0].isIntersecting;liga();},{threshold:.4}).observe(c);
  else {visivel=true;liga();}
})();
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
// Esteira de cervejas: anda sozinha e devagar, aceita o dedo (ou o mouse) e dá a volta sem emenda.
(function(){
  const e=document.getElementById('esteira'); if(!e) return;
  const t=e.querySelector('.esteira__trilho'), n=t.children.length;
  for(let i=0;i<n;i++){ const c=t.children[i].cloneNode(true); c.setAttribute('aria-hidden','true'); t.appendChild(c); }
  const volta=()=>t.children[n].offsetLeft-t.children[0].offsetLeft;   // largura de uma volta completa
  const ajusta=()=>{ const v=volta(); if(v>0 && e.scrollLeft>=v) e.scrollLeft-=v; };
  let visivel=false, mao=false, pos=0, ant=0, raf=0, retoma=null;
  const parado=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function passo(agora){
    raf=0;
    if(!visivel||mao||parado) return;
    const dt=ant?Math.min(64,agora-ant):16; ant=agora;
    pos+=dt*0.034; const v=volta(); if(v>0 && pos>=v) pos-=v;
    const px=Math.floor(pos);                       // parte inteira no scroll, fração no transform: movimento liso
    if(e.scrollLeft!==px) e.scrollLeft=px;
    t.style.transform='translate3d('+(px-pos).toFixed(2)+'px,0,0)';
    raf=requestAnimationFrame(passo);
  }
  const liga=()=>{ if(!raf && visivel && !mao && !parado){ ant=0; pos=e.scrollLeft; raf=requestAnimationFrame(passo); } };
  const pega=()=>{ mao=true; clearTimeout(retoma); t.style.transform=''; };
  const solta=(espera)=>{ clearTimeout(retoma); retoma=setTimeout(()=>{ ajusta(); mao=false; liga(); }, espera||1600); };
  e.addEventListener('touchstart',pega,{passive:true});
  e.addEventListener('touchend',()=>solta(),{passive:true});
  e.addEventListener('touchcancel',()=>solta(),{passive:true});
  e.addEventListener('wheel',()=>{ pega(); solta(); },{passive:true});
  // teclado: só pausa quando o foco veio do teclado (um toque na tela não pode travar a esteira)
  e.addEventListener('focusin',()=>{ if(e.matches(':focus-visible')) pega(); }); e.addEventListener('focusout',()=>solta(400));
  // mouse: passar por cima pausa, arrastar rola (eventos de ponteiro, para não confundir com o toque)
  let x0=null, s0=0;
  e.addEventListener('pointerenter',ev=>{ if(ev.pointerType==='mouse') pega(); });
  e.addEventListener('pointerleave',ev=>{ if(ev.pointerType==='mouse' && x0===null) solta(400); });
  e.addEventListener('pointerdown',ev=>{ if(ev.pointerType!=='mouse') return; x0=ev.clientX; s0=e.scrollLeft; e.classList.add('arrasta'); e.setPointerCapture(ev.pointerId); });
  e.addEventListener('pointermove',ev=>{ if(x0===null) return; e.scrollLeft=s0-(ev.clientX-x0); });
  const larga=()=>{ if(x0===null) return; x0=null; e.classList.remove('arrasta'); if(!e.matches(':hover')) solta(400); };
  e.addEventListener('pointerup',larga); e.addEventListener('pointercancel',larga);
  if('IntersectionObserver' in window) new IntersectionObserver(es=>{ visivel=es[0].isIntersecting; liga(); },{threshold:.1}).observe(e);
  else { visivel=true; liga(); }
})();
