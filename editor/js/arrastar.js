// Arrastar um carro para outra vaga. Usa o "Mover ou trocar com…" do próprio editor,
// então os avisos de confirmação e o Desfazer continuam valendo.
(() => {
  const lista = document.getElementById('garageSlotsContainer');
  const numero = cartao => cartao.querySelector('.slot-num')?.textContent.replace(/\D/g, '');
  let origem = null;

  function opcaoPara(cartaoOrigem, destino) {
    const select = cartaoOrigem.querySelector('.sel-slot-move');
    const alvo = numero(destino);
    const opcao = select && [...select.options].find(o => !o.disabled && o.value !== '' && o.text.match(/^\D*(\d+)/)?.[1] === alvo);
    return opcao ? { select, opcao } : null;
  }

  function preparar() {
    for (const cartao of lista.querySelectorAll('.slot-card.status-in_use')) cartao.draggable = true;
  }
  new MutationObserver(preparar).observe(lista, { childList: true });
  preparar();

  // Controles dentro do cartão (listas, barras do dinamômetro) não podem iniciar o arrasto.
  lista.addEventListener('pointerdown', e => {
    const cartao = e.target.closest('.slot-card.status-in_use');
    if (cartao) cartao.draggable = !e.target.closest('input, select, summary, .dino-painel, .slot-v11-row, .slot-patch-actions');
  });

  const limpar = () => lista.querySelectorAll('.soltar-aqui, .arrastando').forEach(c => c.classList.remove('soltar-aqui', 'arrastando'));

  lista.addEventListener('dragstart', e => {
    origem = e.target.closest?.('.slot-card.status-in_use') || null;
    if (!origem) return;
    origem.classList.add('arrastando');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'Vaga ' + numero(origem));
  });
  lista.addEventListener('dragover', e => {
    const destino = e.target.closest('.slot-card');
    if (!origem || !destino || destino === origem || !opcaoPara(origem, destino)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    for (const outro of lista.querySelectorAll('.soltar-aqui')) if (outro !== destino) outro.classList.remove('soltar-aqui');
    destino.classList.add('soltar-aqui');
  });
  lista.addEventListener('drop', e => {
    const destino = e.target.closest('.slot-card');
    const escolha = origem && destino && destino !== origem && opcaoPara(origem, destino);
    limpar();
    origem = null;
    if (!escolha) return;
    e.preventDefault();
    // Espera o arrasto terminar antes de o editor abrir a confirmação.
    setTimeout(() => {
      escolha.select.value = escolha.opcao.value;
      escolha.select.dispatchEvent(new Event('change', { bubbles: true }));
    }, 0);
  });
  lista.addEventListener('dragend', () => { limpar(); origem = null; });

  document.querySelector('.garage-header .subtitle-inline')?.insertAdjacentHTML('afterend',
    '<span class="dica-arrastar">Dica: arraste um carro para outra vaga para trocar de posição.</span>');
})();
