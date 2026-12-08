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
    for (const s of document.querySelectorAll('.escolher-idioma')) s.value = LINGUAS[i][0];
  }

  function lista() {
    const s = document.createElement('select');
    s.className = 'escolher-idioma';
    s.setAttribute('data-nao-traduzir', '');
    s.setAttribute('aria-label', 'Language / Idioma');
    for (const [codigo, nome] of LINGUAS) s.add(new Option(nome, codigo));
    s.value = LINGUAS[atual][0];
    s.addEventListener('change', () => aplicar(s.value, true));
    return s;
  }

  const doNavegador = () => (navigator.languages || [navigator.language])
    .map(l => String(l).slice(0, 2).toLowerCase()).find(c => LINGUAS.some(x => x[0] === c));

  window.idioma = { aplicar, traduzir, lista, linguas: LINGUAS };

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

  document.querySelector('.menu-pagina')?.prepend(lista());
  aplicar(localStorage.getItem(CHAVE) || doNavegador() || 'pt', false);
})();
