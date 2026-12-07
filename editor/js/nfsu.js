// Setas do carrossel, ícones das abas e botão "Como usar".
(() => {
  const painel = document.getElementById('dashboardMain');
  const abas = [...document.querySelectorAll('.studio-nav button')];
  const icones = { garage: 'garagem', profile: 'perfil', unlocks: 'cadeado', map: 'mapa' };
  for (const aba of abas) aba.insertAdjacentHTML('afterbegin', `<img class="arte" src="assets/jogo/${icones[aba.dataset.view]}.png" alt="">`);

  const ajuda = () => {
    const sobre = document.getElementById('about');
    sobre.open = true;
    sobre.scrollIntoView({ behavior: 'smooth' });
  };
  document.getElementById('btnGuia').addEventListener('click', ajuda);

  const opcoes = ['dropZone', 'btnGuia'].map(id => document.getElementById(id));
  let opcao = 0;
  for (const seta of document.querySelectorAll('.seta')) {
    seta.addEventListener('click', () => {
      const passo = Number(seta.dataset.seta);
      if (painel.classList.contains('is-disabled')) {
        opcao = (opcao + passo + opcoes.length) % opcoes.length;
        opcoes[opcao].focus({ focusVisible: true });
      } else {
        const atual = abas.findIndex(a => a.hasAttribute('aria-current'));
        abas[(atual + passo + abas.length) % abas.length].click();
      }
    });
  }

  // Logo da montadora (textura original do jogo) nas vagas e no catálogo.
  const marcas = ['acura', 'audi', 'cadillac', 'ford', 'honda', 'hummer', 'hyundai', 'infiniti', 'lexus', 'lincoln',
    'mazda', 'mitsubishi', 'nissan', 'opel', 'peugeot', 'pontiac', 'subaru', 'toyota', 'vauxhall', 'volkswagen'];
  function marcar() {
    for (const vaga of document.querySelectorAll('.slot-num:not([data-numero])')) {
      vaga.dataset.numero = vaga.textContent.replace(/\D/g, '');
      vaga.title = vaga.textContent.trim();
    }
    for (const alvo of document.querySelectorAll('.slot-car-name, .cp-option')) {
      if (alvo.querySelector('.marca-carro')) continue;
      // No catálogo o nome fica no <strong>; o texto todo colaria a categoria na marca ("JDMNissan").
      const texto = (alvo.querySelector('strong') || alvo).textContent.toLowerCase();
      const marca = marcas.find(m => new RegExp('\\b' + m + '\\b').test(texto))
        || (/\bcorolla\b/.test(texto) ? 'toyota' : undefined);
      if (!marca) continue;
      const logo = document.createElement('img');
      logo.className = 'marca-carro';
      logo.src = `assets/jogo/marca-${marca}.png`;
      logo.alt = '';
      const nome = alvo.querySelector('strong');
      if (nome) nome.before(logo); else alvo.prepend(logo);
    }
  }
  new MutationObserver(marcar).observe(document.body, { childList: true, subtree: true });
  marcar();

  // Mostra nos botões o que já foi liberado. O editor original só avisa por mensagem,
  // então as marcas vêm dessas mensagens e dos números do resumo da carreira.
  const texto = id => document.getElementById(id).textContent.trim();
  const visuais = ['UNLOCK_GRAPHICS', 'UNLOCK_BODY', 'UNLOCK_SPECIALITIES'];
  const avisos = [
    [/vinis e adesivos desbloquead/i, ['UNLOCK_GRAPHICS']],
    [/carroceria desbloquead/i, ['UNLOCK_BODY']],
    [/peças especiais desbloquead/i, ['UNLOCK_SPECIALITIES']],
    [/desempenho adquirid/i, ['SHOP_PARTS_ALL']],
    [/lojas? (descobert|disponíveis)|revelar lojas/i, ['HIDDEN_SHOPS']],
    [/carreira 100/i, [...visuais, 'HIDDEN_SHOPS']],
  ];
  const feitos = new Set();
  const completa = () => texto('statCompletionPct') === '100%';
  let antesDoCem = [];

  document.querySelector('#panelUnlocks .unlock-grid').insertAdjacentHTML('afterend',
    '<p class="legenda-desbloqueio">O selo <strong>✓ Liberado</strong> mostra o que já foi aplicado neste save. Baixe o save e carregue no jogo: os itens aparecem nas lojas de personalização.</p>');

  function pintar() {
    const aberto = !painel.classList.contains('is-disabled');
    const marcarBotao = (botao, sim) => botao.toggleAttribute('data-feito', aberto && sim);
    const lojas = texto('statShopsFound').split('/').map(n => parseInt(n, 10));
    for (const botao of document.querySelectorAll('.btn-unlock-cat')) {
      const chave = botao.dataset.unlockCat;
      marcarBotao(botao, feitos.has(chave) || (chave === 'HIDDEN_SHOPS' && lojas[0] > 0 && lojas[0] === lojas[1]));
    }
    marcarBotao(document.getElementById('btnMasterUnlock100'), completa());
    marcarBotao(document.getElementById('btnUnlockAllSlots'), /^5\s*\/\s*5/.test(texto('statUnlockedSlots')));
  }

  // As marcas ficam guardadas pela "impressão digital" do arquivo baixado, para reaparecerem ao reabri-lo.
  const digital = async blob => 'liberado:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
  const criarUrl = URL.createObjectURL.bind(URL);
  URL.createObjectURL = objeto => {
    const marcas = JSON.stringify([...feitos]);
    if (feitos.size && objeto instanceof Blob) digital(objeto).then(chave => localStorage.setItem(chave, marcas));
    return criarUrl(objeto);
  };
  async function abrir(arquivo) {
    feitos.clear();
    pintar();
    if (!arquivo) return;
    for (const chave of JSON.parse(localStorage.getItem(await digital(arquivo)) || '[]')) feitos.add(chave);
    pintar();
  }
  document.getElementById('fileInput').addEventListener('change', e => abrir(e.target.files[0]), true);
  document.getElementById('dropZone').addEventListener('drop', e => abrir(e.dataTransfer.files[0]), true);
  document.getElementById('btnLoadDemo').addEventListener('click', () => abrir(), true);
  document.getElementById('zipProfileSelect').addEventListener('change', () => abrir(), true);

  new MutationObserver(registros => {
    for (const registro of registros) {
      for (const aviso of registro.addedNodes) {
        const frase = aviso.textContent;
        if (/voltou ao estado original/i.test(frase)) { feitos.clear(); continue; }
        const desfez = /^Ação desfeita/i.test(frase);
        if (desfez && /carreira 100/i.test(frase)) {
          // Volta às marcas que existiam antes da carreira 100%.
          feitos.clear();
          antesDoCem.forEach(chave => feitos.add(chave));
          continue;
        }
        for (const [padrao, chaves] of avisos) {
          if (padrao.test(frase)) for (const chave of chaves) desfez ? feitos.delete(chave) : feitos.add(chave);
        }
      }
    }
    pintar();
  }).observe(document.getElementById('toastContainer'), { childList: true });

  // A carreira 100% não manda mensagem: percebe pelo progresso do resumo.
  document.getElementById('btnMasterUnlock100').addEventListener('click', () => {
    const eraCompleta = completa();
    const marcasAntes = [...feitos];
    setTimeout(() => {
      if (!eraCompleta && completa()) {
        antesDoCem = marcasAntes;
        [...visuais, 'HIDDEN_SHOPS'].forEach(chave => feitos.add(chave));
      }
      pintar();
    }, 50);
  }, true);
  new MutationObserver(pintar).observe(document.getElementById('panelProfile'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(pintar).observe(painel, { attributes: true, attributeFilter: ['class'] });

  // Textos do resumo de download que o editor original deixa pela metade em inglês/técnico.
  const resumo = document.getElementById('downloadSummaryList');
  new MutationObserver(() => {
    for (const item of resumo.querySelectorAll('li')) {
      const niveis = { stock: 'original', street: 'rua', pro: 'profissional', extreme: 'extremo' };
      const novo = item.textContent.replace(/\bspecialt(y|ies)\b/i, 'acessórios').replace(/\s*tabelas:\s*/i, ' — ')
        .replace(/desempenho (stock|street|pro|extreme) → (stock|street|pro|extreme)/g, (_, de, para) => `desempenho ${niveis[de]} → ${niveis[para]}`)
        .replace(/(\d+) outro\(s\) byte\(s\)s? alterados?/i, (_, n) => n === '1' ? '1 outro byte alterado' : `${n} outros bytes alterados`);
      if (novo !== item.textContent) item.textContent = novo;
    }
  }).observe(resumo, { childList: true, subtree: true });
})();
