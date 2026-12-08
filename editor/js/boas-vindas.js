// Janela de entrada: idioma, área para abrir o save, novidades e convite para o canal.
(() => {
  const entrada = document.getElementById('fileInput');
  if (!entrada || !window.idioma) return;
  const janela = document.createElement('dialog');
  janela.id = 'boasVindas';
  const nova = localStorage.getItem('versao-vista') !== window.VERSAO;
  janela.innerHTML = `
    <button type="button" class="bv-fechar" aria-label="Fechar">×</button>
    <div class="bv-idioma"></div>
    <button type="button" class="bv-soltar">
      <img src="assets/jogo/carregar.png" alt="">
      <strong>Arraste seu save (PC, PS2, GameCube ou Xbox), um ZIP ou GARAGE.DAT</strong>
      <span>Ou clique para selecionar o arquivo</span>
    </button>
    <details class="bv-novidades"${nova ? ' open' : ''}>
      <summary>Novidades desta versão</summary>
      <ul>${(window.NOVIDADES || []).map(n => `<li>${n}</li>`).join('')}</ul>
    </details>
    <p>Gostou do editor? Apoie se inscrevendo no YouTube.</p>
    <a class="bv-canal" href="https://youtube.com/ericlesgamer" target="_blank" rel="noopener">
      <span aria-hidden="true">▶</span> <span>Inscreva-se no canal</span>
      <small data-nao-traduzir>youtube.com/ericlesgamer</small>
    </a>
    <button type="button" class="btn btn-ghost btn-sm bv-entrar">Entrar no editor</button>`;
  janela.querySelector('.bv-idioma').append(window.idioma.bandeiras());
  document.body.append(janela);

  const fechar = () => janela.open && janela.close();
  janela.addEventListener('close', () => localStorage.setItem('versao-vista', window.VERSAO));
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
