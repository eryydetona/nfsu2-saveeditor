// Menu de configurações (idioma, tema, fundo, atalhos), número da versão e tela de carregamento.
(() => {
  const menu = document.querySelector('.menu-pagina');
  if (!menu) return;

  // ---------- fundo ----------
  const FUNDOS = [
    ['cidade', 'Cidade', 'assets/fundo-cidade.jpg'],
    ['rua', 'Rua à noite', 'assets/fundos/rua.jpg'],
    ['pintura', 'Loja de pintura', 'assets/fundos/pintura.jpg'],
    ['concessionaria', 'Concessionária', 'assets/fundos/concessionaria.webp'],
  ];
  function usarFundo(id) {
    const fundo = FUNDOS.find(f => f[0] === id) || FUNDOS[0];
    document.querySelector('.cenario').style.backgroundImage = `var(--veu), url('${fundo[2]}')`;
    localStorage.setItem('fundo', fundo[0]);
    for (const b of menu.querySelectorAll('[data-fundo]')) b.setAttribute('aria-pressed', String(b.dataset.fundo === fundo[0]));
  }

  const secao = (titulo, ...conteudo) => {
    const s = document.createElement('section');
    const h = document.createElement('h3');
    h.textContent = titulo;
    s.append(h, ...conteudo);
    return s;
  };

  const fundos = document.createElement('div');
  fundos.className = 'cfg-fundos';
  fundos.innerHTML = FUNDOS.map(([id, nome, url]) =>
    `<button type="button" data-fundo="${id}"><img src="${url}" alt="" loading="lazy"><span>${nome}</span></button>`).join('');
  fundos.addEventListener('click', e => {
    const b = e.target.closest('[data-fundo]');
    if (b) usarFundo(b.dataset.fundo);
  });
  menu.append(secao('Imagem de fundo', fundos));

  const atalhos = document.createElement('dl');
  atalhos.className = 'cfg-atalhos';
  atalhos.innerHTML = [['Ctrl + O', 'Abrir arquivo'], ['Ctrl + S', 'Baixar save'], ['Ctrl + Z', 'Desfazer'],
    ['1 – 4', 'Trocar de aba'], ['C', 'Configurações'], ['H', 'Ajuda']]
    .map(([tecla, o]) => `<dt data-nao-traduzir>${tecla}</dt><dd>${o}</dd>`).join('');
  menu.append(secao('Atalhos do teclado', atalhos));

  const versao = document.createElement('p');
  versao.className = 'cfg-versao';
  versao.textContent = 'Versão ' + window.VERSAO;
  menu.append(versao);
  usarFundo(localStorage.getItem('fundo'));

  // Botão visível, com o nome.
  const caixa = document.querySelector('.config-pagina');
  caixa.querySelector('summary').insertAdjacentHTML('beforeend', '<span>Configurações</span>');

  document.querySelector('.app-footer .creditos')?.insertAdjacentHTML('afterend',
    `<p class="versao-rodape">Versão ${window.VERSAO}</p>`);

  // Tira os avisos técnicos (CRC-32) da linha de situação do arquivo.
  const situacao = document.getElementById('fileStatusSub');
  const limpar = () => {
    const novo = situacao.textContent.replace(/\s*[—·-]\s*[^—·]*CRC-?32[^—·]*/i, '').replace(/\s*\([^)]*CRC[^)]*\)/i, '');
    if (novo !== situacao.textContent) situacao.textContent = novo;
  };
  new MutationObserver(limpar).observe(situacao, { childList: true, characterData: true, subtree: true });
  limpar();

  // ---------- atalhos ----------
  document.addEventListener('keydown', e => {
    const tecla = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (tecla === 's') {
        e.preventDefault();
        document.getElementById('btnDownloadSave').click();
      } else if (tecla === 'o') {
        e.preventDefault();
        const entrada = document.getElementById('fileInput');
        entrada.value = '';
        entrada.click();
      }
      return;
    }
    if (e.altKey || e.target.closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
    const abas = document.querySelectorAll('.studio-nav button');
    if (/^[1-9]$/.test(tecla) && abas[tecla - 1]) abas[tecla - 1].click();
    else if (tecla === 'c') caixa.open = !caixa.open;
    else if (tecla === 'h') document.getElementById('btnGuia').click();
  });

  // ---------- tela de carregamento ----------
  const carga = document.getElementById('carregando');
  if (carga) {
    const sair = () => {
      carga.classList.add('saindo');
      setTimeout(() => carga.remove(), 450);
    };
    if (document.readyState === 'complete') sair();
    else window.addEventListener('load', sair, { once: true });
    setTimeout(sair, 4000);
  }
})();
