/* The native option value and change handler remain the source of truth for every garage. */
(() => {
  'use strict';

  const garage = document.getElementById('garageSlotsContainer');
  if (!garage) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'cp-dialog';
  dialog.setAttribute('aria-labelledby', 'cp-heading');
  dialog.innerHTML = `
    <div class="cp-layout">
      <header class="cp-header">
        <div><p class="cp-slot-label" id="cp-slot"></p><h2 id="cp-heading">Escolher carro</h2></div>
        <button class="cp-close" type="button" aria-label="Fechar catálogo">×</button>
      </header>
      <div class="cp-tools">
        <label><span>Buscar no catálogo</span><input type="search" placeholder="Modelo, fabricante ou piloto" autocomplete="off" aria-controls="cp-grid"></label>
        <label><span>Categoria</span><select class="cp-categoria" aria-controls="cp-grid"></select></label>
        <label><span>Marca</span><select class="cp-marca" aria-controls="cp-grid"></select></label>
      </div>
      <div class="cp-results-line"><span class="cp-count" role="status"></span><a href="https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Cars" target="_blank" rel="noopener">Imagens do jogo · Need for Speed Wiki</a></div>
      <div id="cp-grid" class="cp-grid"></div>
      <footer class="cp-footer">
        <div class="cp-selection" aria-live="polite"><strong></strong><span></span></div>
        <button type="button" class="cp-apply" disabled>Aplicar na vaga</button>
      </footer>
    </div>`;
  document.body.append(dialog);
  const search = dialog.querySelector('input');
  const category = dialog.querySelector('.cp-categoria');
  const brand = dialog.querySelector('.cp-marca');
  const results = dialog.querySelector('.cp-grid');
  const count = dialog.querySelector('.cp-count');
  const apply = dialog.querySelector('.cp-apply');
  const selectionTitle = dialog.querySelector('.cp-selection strong');
  const selectionNote = dialog.querySelector('.cp-selection span');
  let session = null;

  const BRANDS = ['Acura', 'Audi', 'Cadillac', 'Ford', 'Honda', 'Hummer', 'Hyundai', 'Infiniti', 'Lexus', 'Lincoln',
    'Mazda', 'Mitsubishi', 'Nissan', 'Opel', 'Peugeot', 'Pontiac', 'Subaru', 'Toyota', 'Vauxhall', 'Volkswagen'];
  const brandOf = name => BRANDS.find(b => new RegExp('\\b' + b + '\\b', 'i').test(name)) || '';
  const FAVORITES = '__favoritos';
  const favorites = () => { try { return new Set(JSON.parse(localStorage.getItem('carros-favoritos')) || []); } catch { return new Set(); } };

  const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const slotNumber = card => card.querySelector('.slot-num')?.textContent.match(/\d+/)?.[0] || '';
  const slotName = card => card.querySelector('.slot-car-name')?.textContent.trim() || '';
  const photo = label => typeof window.carPhotos === 'function' ? window.carPhotos(label) : null;
  const groups = {
    'Carros da história, de chefes e patrocinadores': 'História e patrocinadores',
    'Carros de rivais e de capa de revista': 'Rivais e revistas',
    'Carros de jogadores (preparação personalizada)': 'Preparações de jogadores',
    'Carros de fábrica da carreira': 'Modelos de fábrica'
  };

  function picture(container, url) {
    if (!url) {
      container.classList.add('cp-no-photo');
      container.textContent = 'Sem foto';
      return;
    }
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      container.classList.add('cp-no-photo');
      container.textContent = 'Sem foto';
    }, { once: true });
    img.src = url;
    container.append(img);
  }

  function updateSelection() {
    const chosen = session.selected;
    apply.disabled = !chosen;
    selectionTitle.textContent = chosen ? chosen.name : 'Selecione um carro';
    selectionNote.textContent = chosen ? session.changeNote : session.currentNote;
    for (const card of results.querySelectorAll('button[data-value]')) {
      card.setAttribute('aria-pressed', String(card.dataset.value === chosen?.value));
    }
  }

  function renderCards() {
    const tokens = fold(search.value.trim()).split(/\s+/).filter(Boolean);
    const starred = favorites();
    const filtered = session.options.filter(option =>
      (!category.value || (category.value === FAVORITES ? starred.has(option.name) : category.value === option.group))
      && (!brand.value || brandOf(option.name) === brand.value)
      && tokens.every(token => option.search.includes(token)));
    if (!filtered.includes(session.selected)) session.selected = null;
    const fragment = document.createDocumentFragment();
    for (const option of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'cp-option';
      card.dataset.value = option.value;
      const image = document.createElement('span');
      image.className = 'cp-image';
      picture(image, photo(option.label));
      const caption = document.createElement('span');
      caption.className = 'cp-caption';
      const tag = document.createElement('small');
      tag.textContent = option.tag || groups[option.group] || option.group;
      const name = document.createElement('strong');
      name.textContent = option.name;
      caption.append(tag, name);
      card.append(image, caption);
      card.addEventListener('click', () => {
        session.selected = option;
        updateSelection();
      });
      const star = document.createElement('span');
      star.className = 'cp-star';
      star.setAttribute('role', 'button');
      star.tabIndex = 0;
      star.title = 'Favorito';
      star.setAttribute('aria-pressed', String(starred.has(option.name)));
      star.textContent = starred.has(option.name) ? '★' : '☆';
      const toggle = event => {
        event.preventDefault();
        event.stopPropagation();
        const all = favorites();
        if (!all.delete(option.name)) all.add(option.name);
        localStorage.setItem('carros-favoritos', JSON.stringify([...all]));
        if (category.value === FAVORITES) return renderCards();
        star.textContent = all.has(option.name) ? '★' : '☆';
        star.setAttribute('aria-pressed', String(all.has(option.name)));
      };
      star.addEventListener('click', toggle);
      star.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') toggle(event); });
      card.append(star);
      fragment.append(card);
    }
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'cp-empty';
      empty.textContent = 'Nenhum carro encontrado. Tente outro nome ou outra categoria.';
      fragment.append(empty);
    }
    results.replaceChildren(fragment);
    results.scrollTop = 0;
    count.textContent = filtered.length === 1 ? '1 opção' : `${filtered.length} opções`;
    updateSelection();
  }

  function openCatalog(select, trigger) {
    if (dialog.open || select.matches(':disabled')) return;
    const card = select.closest('.slot-card');
    const number = slotNumber(card);
    const current = slotName(card);
    const options = Array.from(select.options)
      .filter(option => option.value && !option.disabled && !option.parentElement.disabled)
      .map(option => {
        const label = option.label.trim();
        const tag = label.match(/^\[([^\]]+)\]\s*/);
        const group = option.closest('optgroup')?.label || '';
        return {
          label, value: option.value, group, name: tag ? label.slice(tag[0].length) : label,
          tag: tag?.[1], search: fold(`${label} ${group}`)
        };
      });
    const occupied = card.classList.contains('status-in_use');
    const locked = card.classList.contains('status-locked');
    session = {
      select, number, trigger, options, selected: null, current: occupied ? current : '',
      currentNote: occupied ? `Nesta vaga: ${current}` : current,
      changeNote: occupied ? `Substitui ${current} na vaga ${number}.` :
        locked ? `O carro será colocado na vaga bloqueada ${number}.` : `O carro ocupará a vaga ${number}.`
    };
    dialog.querySelector('#cp-slot').textContent = `Garagem · Vaga ${number}`;
    apply.textContent = `Aplicar na vaga ${number}`;
    search.value = '';
    category.replaceChildren(new Option('Todas as categorias', ''), new Option('★ Favoritos', FAVORITES));
    brand.replaceChildren(new Option('Todas as marcas', ''),
      ...[...new Set(options.map(option => brandOf(option.name)).filter(Boolean))].sort().map(name => new Option(name, name)));
    for (const group of new Set(options.map(option => option.group).filter(Boolean))) {
      category.add(new Option(groups[group] || group, group));
    }
    renderCards();
    dialog.showModal();
    search.focus({ preventScroll: true });
  }

  function attach(card) {
    const select = card.querySelector('.sel-slot-inject');
    if (!select || select.dataset.photoPicker) return;
    const number = slotNumber(card);
    const name = slotName(card);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cp-launch';
    button.textContent = card.classList.contains('status-in_use') ? 'Trocar carro' : 'Escolher carro';
    button.setAttribute('aria-label', `${button.textContent} na vaga ${number}`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.disabled = select.disabled;
    button.addEventListener('click', () => openCatalog(select, button));
    select.after(button);
    select.dataset.photoPicker = '1';
    select.hidden = true;
    if (card.classList.contains('status-in_use')) {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'cp-slot-photo';
      thumb.disabled = select.disabled;
      thumb.setAttribute('aria-label', `Escolher outro carro para a vaga ${number}, atualmente ${name}`);
      thumb.setAttribute('aria-haspopup', 'dialog');
      thumb.title = `Trocar ${name}`;
      picture(thumb, photo(name));
      thumb.addEventListener('click', () => openCatalog(select, thumb));
      card.querySelector('.slot-title-group')?.prepend(thumb);
    }
  }

  function refresh() {
    garage.querySelectorAll('.slot-card').forEach(attach);
    if (dialog.open && session && !session.select.isConnected) dialog.close();
  }

  dialog.querySelector('.cp-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!session || dialog.open) return;
    const { trigger, number } = session;
    session = null;
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
    else Array.from(garage.querySelectorAll('.slot-card')).find(card => slotNumber(card) === number)
      ?.querySelector('.cp-launch')?.focus({ preventScroll: true });
  });
  search.addEventListener('input', renderCards);
  category.addEventListener('change', renderCards);
  brand.addEventListener('change', renderCards);
  apply.addEventListener('click', async () => {
    if (!session?.selected) return;
    const { select, selected, number, current } = session;
    dialog.close();
    // vaga ocupada: mostra o carro que sai e o que entra
    if (current && window.carros && !await window.carros.confirmar(current, selected.name, `Substitui ${current} na vaga ${number}.`)) return;
    if (!select.isConnected || select.matches(':disabled')) return;
    select.value = selected.value;
    if (select.value === selected.value) select.dispatchEvent(new Event('change', { bubbles: true }));
  });

  const observer = new MutationObserver(refresh);
  observer.observe(garage, { childList: true, subtree: true });
  refresh();
})();
