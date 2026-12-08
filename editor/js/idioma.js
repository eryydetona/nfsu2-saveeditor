// Idiomas. O editor é escrito em português; aqui o texto é trocado na tela, sem mexer no save.
// As traduções ficam em js/idiomas/: cada linha é [pt, en, es, fr, de, ru, tr, zh, ja, th].
(() => {
  const LINGUAS = [
    ['pt', 'Português', 'pt-BR'], ['en', 'English', 'en'], ['es', 'Español', 'es'], ['fr', 'Français', 'fr'],
    ['de', 'Deutsch', 'de'], ['ru', 'Русский', 'ru'], ['tr', 'Türkçe', 'tr'], ['zh', '中文', 'zh-CN'],
    ['ja', '日本語', 'ja'], ['th', 'ไทย', 'th'],
  ];
  const CHAVE = 'idioma';
  const limpo = t => t.replace(/\s+/g, ' ').trim();

  const exatas = new Map(), padroes = [];
  const escapar = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const linha of window.I18N_LINHAS || []) {
    const pt = limpo(linha[0]);
    if (!/\{\d\}/.test(pt)) { exatas.set(pt, linha); continue; }
    const ordem = [];
    const fonte = pt.split(/(\{\d\})/).map(p => {
      const m = p.match(/^\{(\d)\}$/);
      if (!m) return escapar(p);
      ordem.push(m[1]);
      return '(.+?)';
    }).join('');
    padroes.push({ regra: new RegExp('^' + fonte + '$'), ordem, linha, peso: pt.replace(/\{\d\}/g, '').length });
  }
  padroes.sort((a, b) => b.peso - a.peso);

  let atual = 0;   // coluna do idioma escolhido (0 = português)

  // "Nissan 350Z de Rachel" e afins
  const DONO = /^(.+?) (?:de|da) (Rachel|Marcus|Scott|Nigel|Nikki|Caleb|Capone|Tom|D3|David Choe|Snoop Dogg|GreenCar|YellowCar|Eddie)(.*)$/;
  const POSSE = [null, "{n}'s {c}", '{c} de {n}', '{c} de {n}', '{c} von {n}', '{c} ({n})', '{n}: {c}', '{n} 的 {c}', '{n}の{c}', '{c} ของ {n}'];

  function traduzir(texto, nivel = 0) {
    const chave = limpo(texto);
    if (!atual || !chave || nivel > 3) return texto;
    const linha = exatas.get(chave);
    if (linha) return linha[atual] ?? texto;
    for (const p of padroes) {
      const m = chave.match(p.regra);
      if (!m) continue;
      const valores = {};
      p.ordem.forEach((n, i) => { valores[n] = traduzir(m[i + 1], nivel + 1); });
      return (p.linha[atual] ?? chave).replace(/\{(\d)\}/g, (_, n) => valores[n] ?? '');
    }
    const solto = chave.match(/^([—·] )(.+)$/);   // pedaço que começa no travessão
    if (solto) return solto[1] + traduzir(solto[2], nivel + 1);
    const dono = chave.match(DONO);
    if (dono) return POSSE[atual].replace('{c}', dono[1]).replace('{n}', dono[2]) + traduzir(dono[3], nivel + 1);
    for (const corte of [' · ', ' — ', /(?<=[.!?]) /]) {
      const partes = chave.split(corte);
      if (partes.length < 2) continue;
      const novas = partes.map(p => traduzir(p, nivel + 1));
      if (novas.some((n, i) => n !== partes[i])) return novas.join(typeof corte === 'string' ? corte : ' ');
    }
    return texto;
  }

  // ---------- aplicação na página ----------
  const ATRIBUTOS = ['title', 'placeholder', 'aria-label', 'data-tooltip', 'data-formato', 'alt', 'label'];
  const FORA = 'script, style, code, select.sel-slot-inject, #about, [data-nao-traduzir]';
  const memoria = new WeakMap();     // nó -> {chave: {pt, saida}}

  function trocar(no, chave, valor, gravar) {
    let m = memoria.get(no);
    if (!m) memoria.set(no, m = {});
    const antes = m[chave];
    const pt = antes && antes.saida === valor ? antes.pt : valor;
    let saida = traduzir(pt);
    if (saida !== pt && chave === '#') saida = pt.match(/^\s*/)[0] + saida.trim() + pt.match(/\s*$/)[0];
    m[chave] = { pt, saida };
    if (saida !== valor) gravar(saida);
  }
  function noTexto(no) {
    if (no.parentElement && !no.parentElement.closest(FORA)) trocar(no, '#', no.nodeValue, v => { no.nodeValue = v; });
  }
  function noElemento(el) {
    if (el.closest(FORA)) return;
    for (const a of ATRIBUTOS) {
      const v = el.getAttribute(a);
      if (v) trocar(el, a, v, novo => el.setAttribute(a, novo));
    }
  }
  function percorrer(raiz) {
    if (raiz.nodeType === Node.TEXT_NODE) return noTexto(raiz);
    if (raiz.nodeType !== Node.ELEMENT_NODE) return;
    noElemento(raiz);
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) n.nodeType === Node.TEXT_NODE ? noTexto(n) : noElemento(n);
  }

  // O guia "Como usar o editor" é trocado por blocos inteiros, na ordem em que aparecem.
  const blocos = [...document.querySelectorAll('#about :is(summary, h2, h3, li, p)')];
  const originais = blocos.map(b => b.innerHTML);
  function guia() {
    const textos = (window.I18N_GUIA || [])[atual];
    blocos.forEach((b, i) => { b.innerHTML = (atual && textos?.[i]) || originais[i]; });
  }

  function aplicar(codigo, guardar) {
    const i = Math.max(0, LINGUAS.findIndex(l => l[0] === codigo));
    atual = i;
    document.documentElement.lang = LINGUAS[i][2];
    if (guardar) localStorage.setItem(CHAVE, LINGUAS[i][0]);
    percorrer(document.body);
    guia();
    for (const b of document.querySelectorAll('.bandeiras [data-lingua]')) b.setAttribute('aria-pressed', String(b.dataset.lingua === LINGUAS[i][0]));
    document.dispatchEvent(new CustomEvent('idiomamudou'));
  }

  // Bandeiras desenhadas (o Windows não mostra os emojis de bandeira).
  const faixasH = (...c) => c.map((cor, i) => `<rect y="${i * 20 / c.length}" width="30" height="${20 / c.length}" fill="${cor}"/>`).join('');
  const faixasV = (...c) => c.map((cor, i) => `<rect x="${i * 10}" width="10" height="20" fill="${cor}"/>`).join('');
  const fundo = cor => `<rect width="30" height="20" fill="${cor}"/>`;
  const BANDEIRAS = {
    pt: fundo('#009c3b') + '<path d="M15 2 28 10 15 18 2 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.2" fill="#002776"/>',
    en: fundo('#012169') + '<path d="M0 0 30 20M30 0 0 20" stroke="#fff" stroke-width="4"/><path d="M0 0 30 20M30 0 0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="4"/>',
    es: fundo('#aa151b') + '<rect y="5" width="30" height="10" fill="#f1bf00"/>',
    fr: faixasV('#002395', '#fff', '#ed2939'),
    de: faixasH('#000', '#d00', '#ffce00'),
    ru: faixasH('#fff', '#0039a6', '#d52b1e'),
    tr: fundo('#e30a17') + '<circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.5" cy="10" r="4" fill="#e30a17"/><path d="m17 10 4.8-1.6-3 4.1V7.500l3 4.1z" fill="#fff"/>',
    zh: fundo('#de2910') + '<path d="m6 2.500 1.100 3.400h3.500L7.800 8l1.1 3.400L6 9.300l-2.900 2.100L4.200 8 1.400 5.900h3.500z" fill="#ffde00"/><g fill="#ffde00"><circle cx="12" cy="3" r="1"/><circle cx="14" cy="5.500" r="1"/><circle cx="14" cy="8.500" r="1"/><circle cx="12" cy="11" r="1"/></g>',
    ja: fundo('#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>',
    th: faixasH('#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931'),
  };

  function bandeiras() {
    const d = document.createElement('div');
    d.className = 'bandeiras';
    d.setAttribute('data-nao-traduzir', '');
    d.setAttribute('role', 'group');
    d.setAttribute('aria-label', 'Language / Idioma');
    d.innerHTML = LINGUAS.map(([codigo, nome]) =>
      `<button type="button" data-lingua="${codigo}" aria-pressed="${codigo === LINGUAS[atual][0]}"><svg viewBox="0 0 30 20" aria-hidden="true">${BANDEIRAS[codigo]}</svg><span>${nome}</span></button>`).join('');
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-lingua]');
      if (b) aplicar(b.dataset.lingua, true);
    });
    return d;
  }

  const doNavegador = () => (navigator.languages || [navigator.language])
    .map(l => String(l).slice(0, 2).toLowerCase()).find(c => LINGUAS.some(x => x[0] === c));

  window.idioma = { aplicar, traduzir, bandeiras, linguas: LINGUAS, coluna: () => atual };

  for (const nome of ['confirm', 'alert', 'prompt']) {
    const original = window[nome].bind(window);
    window[nome] = (mensagem, ...resto) => original(String(mensagem).split('\n').map(l => traduzir(l)).join('\n'), ...resto);
  }

  new MutationObserver(registros => {
    for (const r of registros) {
      if (r.type === 'childList') r.addedNodes.forEach(percorrer);
      else if (r.type === 'characterData') noTexto(r.target);
      else noElemento(r.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });

  document.querySelector('.menu-pagina')?.prepend(bandeiras());
  aplicar(localStorage.getItem(CHAVE) || doNavegador() || 'pt', false);
})();
