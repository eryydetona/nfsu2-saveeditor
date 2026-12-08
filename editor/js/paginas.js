// Tradução das páginas fora do editor (guias, sons e página não encontrada).
// Os textos ficam em js/idiomas/paginas/<idioma>.js, na ordem em que aparecem na página.
(() => {
  if (!window.idioma) return;
  const base = document.currentScript.src.replace(/paginas\.js.*$/, 'idiomas/paginas/');
  const GUIAS = ['nfsu2-save-file-location', 'nfsu2-money-trainer', 'nfsu2-garage-dat-editor', 'rachel-350z-nfsu2',
    'nfsu2-outrun-unique-parts', 'nfsu2-career-stages-completion', 'nfsu2-hidden-shops', 'nfsu2-unlock-vinyls-body-kits',
    'nfsu2-unlock-all-cars', 'nfsu2-100-percent-save', 'nfsu2-save-not-loading-fix', 'nfsu2-cheat-codes-pc'];
  const guia = GUIAS.findIndex(g => location.pathname.includes('/' + g));
  const indice = !!document.querySelector('.related-grid');
  const sons = !!document.getElementById('linhas');
  const erro = !document.querySelector('.page-shell');

  const flags = window.idioma.bandeiras();
  flags.classList.add('bandeiras-pagina');
  (document.querySelector('.site-header') || document.querySelector('main')).append(flags);

  // Cada "alvo" guarda o português uma vez e sabe trocar de texto.
  const alvos = [];
  const alvo = (el, pegar) => {
    if (!el) return;
    const pt = el.innerHTML;
    const links = [...el.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.className]);
    alvos.push(t => {
      const novo = t && pegar(t);
      el.innerHTML = novo || pt;
      el.querySelectorAll('a').forEach((a, i) => {
        if (!links[i]) return;
        a.setAttribute('href', links[i][0]);
        a.className = links[i][1];
      });
    });
  };
  const um = s => document.querySelector(s);

  alvo(um('.brand-title'), t => t.comum[0]);
  alvo(um('.site-nav a'), t => t.comum[1]);
  alvo(um('.site-footer > span'), t => t.comum[5]);
  alvo(um('.site-footer .footer-pills a'), t => t.comum[6]);
  alvo(um('.breadcrumbs'), t => (guia < 0
    ? `<a>Editor</a> / ${t.comum[2]}`
    : `<a>Editor</a> / <a>${t.comum[2]}</a> / ${t.titulos[guia][0]}`));

  let titulo = null;
  if (indice) {
    alvo(um('.article h1'), t => t.comum[3]);
    alvo(um('.article .lead'), t => t.comum[4]);
    document.querySelectorAll('.guide-card').forEach(c => {
      const i = GUIAS.findIndex(g => c.getAttribute('href').includes(g));
      alvo(c.querySelector('.gc-title'), t => t.titulos[i]?.[0]);
      alvo(c.querySelector('.gc-sub'), t => t.titulos[i]?.[1]);
    });
    titulo = t => t.comum[3];
  } else if (guia >= 0) {
    alvo(um('.article h1'), t => t.titulos[guia][0]);
    alvo(um('.article .lead'), t => t.titulos[guia][1]);
    const temLetra = el => {
      const c = el.cloneNode(true);
      c.querySelectorAll('code, kbd').forEach(x => x.remove());
      return /\p{L}/u.test(c.textContent);
    };
    const blocos = [...document.querySelectorAll('.article :is(h2, h3, p:not(.lead), li, th, td)')].filter(temLetra);
    blocos.forEach((el, i) => alvo(el, t => (t.paginas[GUIAS[guia]]?.length === blocos.length ? t.paginas[GUIAS[guia]][i] : null)));
    titulo = t => t.titulos[guia][0];
  } else if (sons) {
    alvo(um('.article h1'), t => t.sons[0]);
    alvo(um('.article .lead'), t => t.sons[1]);
    alvo(document.getElementById('voltar'), t => t.sons[2]);
    titulo = t => t.sons[0];
    const trocarLinhas = t => {
      document.querySelectorAll('.linha-som').forEach((l, i) => {
        const nome = l.querySelector('span');
        nome.dataset.pt ||= nome.textContent;
        nome.textContent = t ? t.sons[5][i] : nome.dataset.pt;
        const sel = l.querySelector('select');
        sel.setAttribute('aria-label', nome.textContent);
        [...sel.options].forEach(o => { o.textContent = `${t ? t.sons[4] : 'Som'} ${o.value}`; });
        l.querySelector('button').textContent = '▶ ' + (t ? t.sons[3] : 'Ouvir');
      });
    };
    alvos.push(trocarLinhas);
    document.getElementById('voltar').addEventListener('click', () => setTimeout(() => trocarLinhas(atual), 0));
  } else if (erro) {
    alvo(um('main h1'), t => t.erro[0]);
    alvo(um('main p'), t => t.erro[1]);
    document.querySelectorAll('main nav a').forEach((a, i) => alvo(a, t => t.erro[2 + i]));
    titulo = t => t.erro[0];
  }

  const tituloPt = document.title;
  let atual = null;
  const carregar = codigo => new Promise(certo => {
    if (window.I18N_PAGINAS?.[codigo]) return certo(window.I18N_PAGINAS[codigo]);
    const s = document.createElement('script');
    s.src = base + codigo + '.js';
    s.onload = () => certo(window.I18N_PAGINAS?.[codigo]);
    s.onerror = () => certo(null);
    document.head.append(s);
  });
  let pedido = 0;
  async function mostrar() {
    const vez = ++pedido;
    const codigo = window.idioma.linguas[window.idioma.coluna()][0];
    const textos = codigo === 'pt' ? null : await carregar(codigo);
    if (vez !== pedido) return;
    atual = textos;
    alvos.forEach(f => f(textos));
    document.title = textos && titulo ? `${titulo(textos)} · NFSU2` : tituloPt;
  }
  document.addEventListener('idiomamudou', mostrar);
  mostrar();
})();
