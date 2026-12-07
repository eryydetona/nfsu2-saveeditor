// Botão "Ver no YouTube" em cada carro do catálogo. Vídeos de canais variados do YouTube,
// escolhidos pelo título (busca feita em 07/12/2026). Para trocar um vídeo, troque o código abaixo.
(() => {
  const videos = {
    '106': 'ACa7unDde3c', '206': '7-FnezBvBCU', rsx: 'Pb4Y-UQ6nn0', a3: '2Nkmvk4v7yA', tt: '3SLs_TEgOhk',
    escalade: 'DFBKevy-2g0', focus: 'knlnatGOKyE', mustang: 'Lhk5ckoORQ4', civic: 'eYMIbuXz9MI', h2: 'm_T23nQVho0',
    tiburon: '1bvYgynNovg', g35: '_a-yYYAHfdo', is300: 'b7UaZw5I_rU', navigator: 'fuq-qhkLkac', mx5: 'h4P4DNV2V0A',
    rx7: 'FtqdmdqNWGU', rx8: 'tHLeBsFDDPY', '3000gt': 'J6dXvkrGdS4', eclipse: 'xjdYymw9tY8', evo: 'dI5ysyQ9Yfo',
    '240sx': 'p1Yoj8xE5qE', '350z': 'Ee5O8xwGkJg', sentra: 'yhToU5JTJnY', skyline: 'oDfP96rfBZ8', gto: 'Fuj_Gd6PY4o',
    wrx: 'slrZXEHZTjI', celica: 'EO2AMh3rIcg', corolla: 'IOCYFL0iU4k', supra: 'rfh9KtzgCd8', corsa: 'tjIDT11ABMk',
    golf: 'JBSs7dU8gQw', s2000: 'GHUbmAB6iss', integra: 'Bw7TMsU1Xss', impreza: '2QyxCf_gRtM',
  };
  const grade = document.querySelector('.cp-grid');
  const vagas = document.getElementById('garageSlotsContainer');

  // Também nos carros que já estão na garagem (o Impreza 2.5 RS, por exemplo, não está no catálogo).
  function acrescentarNasVagas() {
    for (const titulo of vagas.querySelectorAll('.slot-car-name')) {
      if (titulo.parentElement.querySelector('.link-video')) continue;
      const nome = titulo.textContent.trim();
      if (!videos[window.carModel?.(nome)]) continue;
      titulo.after(criarLink(nome));
    }
  }
  function criarLink(nome) {
    const link = document.createElement('a');
    link.className = 'link-video';
    link.href = endereco(nome);
    link.target = '_blank';
    link.rel = 'noopener';
    link.draggable = false;
    link.textContent = 'Ver no YouTube';
    link.setAttribute('aria-label', 'Ver vídeo no YouTube: ' + nome);
    return link;
  }
  if (vagas) {
    new MutationObserver(acrescentarNasVagas).observe(vagas, { childList: true, subtree: true });
    acrescentarNasVagas();
  }
  if (!grade) return;

  function endereco(nome) {
    const id = videos[window.carModel?.(nome)];
    return id ? 'https://www.youtube.com/watch?v=' + id
      : 'https://www.youtube.com/results?search_query=' + encodeURIComponent('NFS Underground 2 ' + nome);
  }
  function acrescentar() {
    for (const cartao of grade.querySelectorAll(':scope > .cp-option')) {
      const nome = cartao.querySelector('strong')?.textContent || '';
      const caixa = document.createElement('div');
      caixa.className = 'cp-item';
      cartao.replaceWith(caixa);
      caixa.append(cartao, criarLink(nome));
    }
  }
  new MutationObserver(acrescentar).observe(grade, { childList: true });
  acrescentar();
})();
