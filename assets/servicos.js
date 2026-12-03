/* Serviços por objetivo: um objetivo aberto por vez.
   Computador: o painel do serviço aparece ao lado. Celular: abre logo abaixo do objetivo. */
(function(){
  'use strict';
  var box = document.querySelector('[data-goals]');
  if (!box) return;
  var items = [].slice.call(box.querySelectorAll('.gl-item'));
  var mobile = window.matchMedia('(max-width:900px)');

  function show(item, focusMove){
    items.forEach(function(it){
      var on = it === item, tab = it.querySelector('.gl-tab'), panel = it.querySelector('.gl-panel');
      it.classList.toggle('is-on', on);
      tab.setAttribute('aria-expanded', on ? 'true' : 'false');
      panel.hidden = !on;
      panel.classList.toggle('is-in', on);
    });
    // no celular, traz o objetivo escolhido para o topo da tela se ele ficou acima dela
    if (focusMove && mobile.matches){
      var r = item.getBoundingClientRect();
      if (r.top < 70) window.scrollBy({ top: r.top - 80, behavior: 'smooth' });
    }
  }
  items.forEach(function(it, i){
    var tab = it.querySelector('.gl-tab');
    tab.addEventListener('click', function(){
      // celular: tocar no aberto fecha; computador: sempre fica um aberto
      if (mobile.matches && it.classList.contains('is-on')){
        it.classList.remove('is-on'); tab.setAttribute('aria-expanded', 'false');
        it.querySelector('.gl-panel').hidden = true; return;
      }
      show(it, true);
    });
    tab.addEventListener('keydown', function(e){
      if (mobile.matches) return;
      var n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1;
      if (n < 0 || n >= items.length) return;
      e.preventDefault();
      var nx = items[n].querySelector('.gl-tab'); nx.focus(); show(items[n]);
    });
  });
  // voltando do celular para o computador, sempre há um serviço à mostra
  mobile.addEventListener && mobile.addEventListener('change', function(){
    if (!mobile.matches && !box.querySelector('.gl-item.is-on')) show(items[0]);
  });
})();
