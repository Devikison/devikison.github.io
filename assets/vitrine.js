/* =====================================================================
   VITRINE DE PROJETOS
   - carrossel com o projeto ativo no centro e os vizinhos nas bordas
   - fundo da seção = capa do projeto ativo, desfocada, trocando com fade
   - cada slide tem 2 mockups (notebook e celular): o lead escolhe qual abrir
   - o visualizador mostra o print da página inteira, com rolagem, e uma barra
     flutuante embaixo para voltar ao site ou trocar desktop/mobile
   Animação só em transform/opacity. Nada lê layout durante a rolagem.
   ===================================================================== */
(function(){
  'use strict';
  var sec = document.querySelector('[data-vt]'); if (!sec) return;
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DATA = JSON.parse($('#vt-data').textContent);
  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ===================== CARROSSEL =====================
  var vp = $('.vt-vp', sec), track = $('.vt-track', sec), slides = $$('.vt-slide', sec);
  var bgs = $$('.vt-bg img', sec), count = $('[data-vt-count]', sec);
  var prev = $('[data-vt-prev]', sec), next = $('[data-vt-next]', sec);
  var cur = 0, sw = 0, gap = 0, vw = 0, base = 0, N = slides.length;

  function measure(){
    sw = slides[0].offsetWidth;
    gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    vw = vp.offsetWidth;
    place(true);
  }
  function xOf(i){ return (vw - sw) / 2 - i * (sw + gap); }
  function place(instant, dx){
    base = xOf(cur);
    if (instant) track.style.transition = 'none';
    track.style.transform = 'translate3d(' + (base + (dx || 0)).toFixed(1) + 'px,0,0)';
    if (instant){ void track.offsetWidth; track.style.transition = ''; }
  }
  function go(i, instant){
    cur = Math.max(0, Math.min(N - 1, i));
    slides.forEach(function(s, k){
      var on = k === cur;
      s.classList.toggle('is-active', on);
      s.setAttribute('aria-hidden', on ? 'false' : 'true');
      $$('button', s).forEach(function(b){ b.tabIndex = on ? 0 : -1; });
    });
    bgs.forEach(function(b, k){ b.classList.toggle('on', k === cur); });
    // carrega a capa do vizinho antes de ele chegar
    [cur - 1, cur + 1].forEach(function(k){ if (slides[k]) $$('img', slides[k]).forEach(function(im){ im.loading = 'eager'; }); });
    count.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0');
    prev.disabled = cur === 0; next.disabled = cur === N - 1;
    place(instant);
  }
  prev.addEventListener('click', function(){ go(cur - 1); });
  next.addEventListener('click', function(){ go(cur + 1); });
  sec.addEventListener('keydown', function(e){
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowLeft'){ go(cur - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight'){ go(cur + 1); e.preventDefault(); }
  });

  // arrastar com mouse ou dedo
  var drag = null, dragEnd = 0;
  vp.addEventListener('pointerdown', function(e){
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), on: false, id: e.pointerId };
  });
  vp.addEventListener('pointermove', function(e){
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on){
      if (Math.abs(dx) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)){ drag = null; return; } // rolagem vertical: deixa a página rolar
      drag.on = true; vp.setPointerCapture(drag.id); vp.classList.add('is-drag');
      track.style.transition = 'none';
    }
    var edge = (cur === 0 && dx > 0) || (cur === N - 1 && dx < 0) ? .35 : 1; // resistência nas pontas
    track.style.transform = 'translate3d(' + (base + dx * edge).toFixed(1) + 'px,0,0)';
  });
  function endDrag(e){
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.on) return;
    vp.classList.remove('is-drag'); track.style.transition = '';
    var dx = e.clientX - d.x, v = dx / Math.max(1, performance.now() - d.t);
    var step = Math.abs(dx) > sw * .18 || Math.abs(v) > .45 ? (dx < 0 ? 1 : -1) : 0;
    dragEnd = performance.now();
    go(cur + step);
  }
  vp.addEventListener('pointerup', endDrag);
  vp.addEventListener('pointercancel', endDrag);
  vp.addEventListener('dragstart', function(e){ e.preventDefault(); });

  // clique: slide vizinho vira o ativo; mockup do ativo abre o visualizador
  vp.addEventListener('click', function(e){
    if (performance.now() - dragEnd < 300){ e.preventDefault(); return; }
    var s = e.target.closest('.vt-slide'); if (!s) return;
    var i = slides.indexOf(s);
    if (i !== cur){ e.preventDefault(); go(i); return; }
    var b = e.target.closest('[data-vt-open]'); if (!b) return;
    Viewer.open(i, b.getAttribute('data-vt-open'), b);
  });

  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(measure, 120); });
  go(0, true); measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // ===================== VISUALIZADOR =====================
  var Viewer = (function(){
    var vw_ = $('[data-vw]'), stage = $('.vw-stage', vw_);
    var frames = { desktop: $('.vw-desk', vw_), mobile: $('.vw-phone', vw_) };
    var scrollers = { desktop: $('.vw-desk .vw-scroll', vw_), mobile: $('.vw-phone .vw-scroll', vw_) };
    var url = $('[data-vw-url]', vw_), urlM = $('[data-vw-url-m]', vw_),nameEl = $('[data-vw-name]', vw_), hint = $('.vw-hint', vw_);
    var modeBtns = $$('[data-vw-mode]', vw_), closeBtn = $('[data-vw-close]', vw_);
    var focusables = [closeBtn].concat(modeBtns);
    var lives = { desktop: $('.vw-desk .vw-live', vw_), mobile: $('.vw-phone .vw-live', vw_) };
    var hintTxt = $('[data-vw-hint]', vw_), liveT = null, token = 0;
    var isSmall = function(){ return window.matchMedia('(max-width:760px),(max-height:520px)').matches; };
    var idx = 0, mode = 'desktop', from = null, isOpen = false, pushed = false, io = null;

    function load(im){ if (im.dataset.src){ im.src = im.dataset.src; im.removeAttribute('data-src'); } }
    function render(){
      var p = DATA[idx], set = p[mode], sc = scrollers[mode];
      Object.keys(frames).forEach(function(k){ frames[k].hidden = k !== mode; });
      modeBtns.forEach(function(b){ var on = b.getAttribute('data-vw-mode') === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      url.textContent = p.host; urlM.textContent = p.host; nameEl.textContent = p.name + (mode === 'desktop' ? ' · versão desktop' : ' · versão mobile');
      vw_.setAttribute('aria-label', 'Página de ' + p.name + ', versão ' + mode);
      if (io) io.disconnect();
      sc.innerHTML = '';
      sc.scrollTop = 0;
      sc.classList.add('is-loading');
      set.forEach(function(t, k){
        var im = new Image();
        im.width = t[1]; im.height = t[2]; im.alt = k ? '' : 'Print da página de ' + p.name + ' (' + mode + ')';
        im.decoding = 'async'; im.draggable = false;
        if (k === 0){ im.src = t[0]; im.onload = function(){ sc.classList.remove('is-loading'); }; }
        else im.dataset.src = t[0];
        sc.appendChild(im);
      });
      // demais partes carregam quando a rolagem chega perto
      if ('IntersectionObserver' in window){
        io = new IntersectionObserver(function(en){ en.forEach(function(x){ if (x.isIntersecting){ load(x.target); io.unobserve(x.target); } }); }, { root: sc, rootMargin: '1600px 0px' });
        $$('img[data-src]', sc).forEach(function(im){ io.observe(im); });
      } else $$('img[data-src]', sc).forEach(load);
      hint.classList.remove('off');
      // site ao vivo por cima do print: anima, rola e responde como o real, sem sair daqui
      var lv = lives[mode];
      Object.keys(lives).forEach(function(k){ lives[k].innerHTML = ''; lives[k].classList.remove('on'); });
      // todos os modelos abrem navegáveis (o print só fica de reserva se o site não carregar)
      var live = p.live;
      vw_.classList.toggle('is-live', !!live); vw_.classList.remove('live-on');
      clearTimeout(liveT);
      if (live){
        var t = token = (token || 0) + 1, resets = 0, noteT;
        // os exemplos são só para ver: nenhum botão ou link leva para outro lugar.
        // O sandbox já barra nova aba, formulário e troca da página principal; se um link tentar
        // trocar a página dentro do exemplo, o quadro é refeito na página do projeto (sem sujar o "voltar").
        var mk = function(){
          var fr = document.createElement('iframe');
          fr.title = 'Site de ' + p.name + ' ao vivo (exemplo, os botões não levam a outro lugar)';
          fr.src = p.live;
          fr.setAttribute('sandbox', 'allow-scripts allow-same-origin');
          fr.setAttribute('referrerpolicy', 'no-referrer');
          fr.setAttribute('loading', 'eager');
          var loads = 0;
          fr.addEventListener('load', function(){
            if (t !== token) return;
            loads++;
            if (loads === 1){ setTimeout(showLive, 700); return; }
            if (!shown || resets > 8) return;
            resets++;
            lv.innerHTML = ''; mk(); lv.firstChild.addEventListener('load', function(){ lv.classList.add('on'); }, { once: true });
            hintTxt.textContent = 'Exemplo ao vivo: os botões não levam a outro lugar';
            hint.classList.remove('off'); clearTimeout(noteT);
            noteT = setTimeout(function(){ hint.classList.add('off'); }, 3500);
          });
          lv.appendChild(fr); fitLive();
        };
        // enquanto o site carrega, o print fica parado (sem rolagem) para o lead não rolar uma tela que vai ser trocada
        var shown = false, showLive = function(){
          if (t !== token || shown) return; shown = true; clearTimeout(liveT);
          lv.classList.add('on'); vw_.classList.add('live-on'); sc.classList.remove('is-loading');
          hintTxt.textContent = mode === 'desktop' ? 'Site ao vivo · role dentro da tela' : 'Site ao vivo · deslize dentro da tela';
          liveT = setTimeout(function(){ hint.classList.add('off'); }, 4500);
        };
        mk();
        // site que não abre: desiste do ao vivo e libera o print rolável
        liveT = setTimeout(function(){ if (t === token && !shown){ shown = true; lv.innerHTML = ''; vw_.classList.remove('is-live'); hintTxt.textContent = 'Role para ver a página inteira'; } }, 12000);
        hintTxt.textContent = 'Carregando o site ao vivo…';
      } else hintTxt.textContent = 'Role para ver a página inteira';
    }
    function fitLive(){
      var lv = lives[mode], fr = $('iframe', lv); if (!fr) return;
      var cs = getComputedStyle(lv), pt = parseFloat(cs.paddingTop) || 0;
      var w = lv.clientWidth, h = lv.clientHeight - pt;
      // no celular de verdade a versão mobile usa a largura da tela; na moldura, a de um iPhone (390)
      var base = mode === 'desktop' ? 1440 : (isSmall() ? w : 390);
      var s = w / base;
      fr.style.width = base + 'px'; fr.style.height = Math.ceil(h / s) + 'px';
      fr.style.transform = s === 1 ? '' : 'scale(' + s + ')';
    }
    window.addEventListener('resize', function(){ if (isOpen) fitLive(); });
    function setMode(m){ if (m === mode) return; mode = m; render(); }
    function open(i, m, origin){
      idx = i; mode = m; from = origin || document.activeElement;
      render();
      vw_.classList.add('open'); root.classList.add('vw-open'); document.body.style.overflow = 'hidden';
      isOpen = true;
      // o "voltar" do celular fecha o visualizador em vez de sair do site
      try { history.pushState({ vw: 1 }, ''); pushed = true; } catch(_) { pushed = false; }
      setTimeout(function(){ closeBtn.focus({ preventScroll: true }); }, 60);
    }
    function shut(){
      if (!isOpen) return;
      isOpen = false;
      vw_.classList.remove('open'); root.classList.remove('vw-open'); document.body.style.overflow = '';
      if (io) io.disconnect();
      token++; clearTimeout(liveT);
      setTimeout(function(){ if (!isOpen){ scrollers.desktop.innerHTML = ''; scrollers.mobile.innerHTML = ''; lives.desktop.innerHTML = ''; lives.mobile.innerHTML = ''; } }, 450);
      if (from && from.focus) from.focus({ preventScroll: true });
    }
    function close(){ if (pushed){ pushed = false; history.back(); } else shut(); }
    window.addEventListener('popstate', function(){ if (isOpen){ pushed = false; shut(); } });

    closeBtn.addEventListener('click', close);
    modeBtns.forEach(function(b){ b.addEventListener('click', function(){ setMode(b.getAttribute('data-vw-mode')); }); });
    vw_.addEventListener('click', function(e){ if (e.target === vw_ || e.target === stage) close(); });
    Object.keys(scrollers).forEach(function(k){
      scrollers[k].addEventListener('scroll', function(){ if (scrollers[k].scrollTop > 40) hint.classList.add('off'); }, { passive: true });
    });
    document.addEventListener('keydown', function(e){
      if (!isOpen) return;
      if (e.key === 'Escape'){ e.preventDefault(); close(); }
      else if (e.key === 'Tab'){
        var k = focusables.indexOf(document.activeElement), n = (k + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
        e.preventDefault(); focusables[n].focus();
      }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp' || e.key === ' '){
        if (vw_.classList.contains('is-live')) return; // no ao vivo quem rola é o próprio site
        var sc = scrollers[mode], d = sc.clientHeight * (e.key.indexOf('Page') === 0 || e.key === ' ' ? .85 : .15);
        sc.scrollBy({ top: (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) ? -d : d, behavior: reduced ? 'auto' : 'smooth' });
        e.preventDefault();
      }
    });
    return { open: open };
  })();
})();
