(() => {
  const dashboard = document.querySelector('#dashboardMain');
  const slots = document.querySelector('#garageSlotsContainer');
  const views = [...document.querySelectorAll('.studio-nav button')];
  const expanded = new Set();
  let frame = 0;
  function selectView(selected) {
    for (const button of views) {
      const active = button === selected;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }
  views.forEach(button => button.addEventListener('click', () => selectView(button)));
  function render() {
    frame = 0;
    const loaded = !dashboard.classList.contains('is-disabled');
    const name = document.querySelector('#inputProfileName').value;
    document.querySelector('#studioHeading').textContent = loaded && name ? 'Garagem de ' + name : 'Garagem de Bayview';
    for (const card of slots.querySelectorAll('.slot-card')) {
      if (card.querySelector('.adjust-slot') || card.classList.contains('status-locked')) continue;
      const number = card.querySelector('.slot-num')?.textContent;
      if (!number) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'adjust-slot btn btn-secondary';
      button.textContent = 'Ajustes da vaga';
      button.setAttribute('aria-label', 'Ajustes da vaga ' + number.replace(/\D/g, ''));
      function update() {
        const open = expanded.has(number);
        card.classList.toggle('show-adjustments', open);
        button.setAttribute('aria-expanded', String(open));
      }
      button.addEventListener('click', () => {
        if (expanded.has(number)) expanded.delete(number); else expanded.add(number);
        update();
      });
      card.querySelector('.slot-controls-row')?.append(button);
      update();
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  new MutationObserver(schedule).observe(slots, {childList: true});
  new MutationObserver(schedule).observe(dashboard, {attributes:true, attributeFilter:['class']});
  new MutationObserver(schedule).observe(document.querySelector('#fileStatusSub'), {childList:true,characterData:true,subtree:true});
  document.querySelector('a[href="#helpSummary"]').addEventListener('click', () => {document.querySelector('#about').open = true;});
  // Os dois menus (save e página) fecham com clique fora ou Esc.
  for (const menu of document.querySelectorAll('.file-options, .config-pagina')) {
    document.addEventListener('click', e => {if (!menu.contains(e.target)) menu.open = false;});
    document.addEventListener('keydown', e => {if(e.key === 'Escape' && menu.open){menu.open = false; menu.querySelector('summary').focus();}});
  }
  render();
})();
