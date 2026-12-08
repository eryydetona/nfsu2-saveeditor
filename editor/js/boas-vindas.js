// Janela de entrada: idioma, área para abrir o save e convite para o canal.
(() => {
  const entrada = document.getElementById('fileInput');
  if (!entrada || !window.idioma) return;
  const janela = document.createElement('dialog');
  janela.id = 'boasVindas';
  janela.innerHTML = `
    <button type="button" class="bv-fechar" aria-label="Fechar">×</button>
    <label class="bv-idioma"><span data-nao-traduzir>🌐 Language</span></label>
    <button type="button" class="bv-soltar">
      <img src="assets/jogo/carregar.png" alt="">
      <strong>Arraste seu save (PC, PS2, GameCube ou Xbox), um ZIP ou GARAGE.DAT</strong>
      <span>Ou clique para selecionar o arquivo</span>
    </button>
    <p>Gostou do editor? Apoie se inscrevendo no YouTube.</p>
    <a class="bv-canal" href="https://youtube.com/ericlesgamer" target="_blank" rel="noopener">
      <span aria-hidden="true">▶</span> <span>Inscreva-se no canal</span>
      <small data-nao-traduzir>youtube.com/ericlesgamer</small>
    </a>
    <button type="button" class="btn btn-ghost btn-sm bv-entrar">Entrar no editor</button>`;
  janela.querySelector('.bv-idioma').append(window.idioma.lista());
  document.body.append(janela);

  const fechar = () => janela.open && janela.close();
  janela.querySelector('.bv-fechar').addEventListener('click', fechar);
  janela.querySelector('.bv-entrar').addEventListener('click', fechar);
  janela.querySelector('.bv-soltar').addEventListener('click', () => { entrada.value = ''; entrada.click(); });
  // Escolheu um arquivo por qualquer caminho: a janela sai da frente.
  window.addEventListener('change', e => { if (e.target === entrada && entrada.files.length) fechar(); }, true);

  janela.addEventListener('dragover', e => { e.preventDefault(); janela.classList.add('bv-arrastando'); });
  janela.addEventListener('dragleave', () => janela.classList.remove('bv-arrastando'));
  janela.addEventListener('drop', e => {
    e.preventDefault();
    janela.classList.remove('bv-arrastando');
    const arquivos = e.dataTransfer.files;
    if (!arquivos.length) return;
    const dt = new DataTransfer();
    for (const a of arquivos) dt.items.add(a);
    entrada.files = dt.files;
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  });

  janela.showModal();
})();
