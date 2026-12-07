// Sons de menu originais do NFSU2 (extraídos de SOUND/GLOBAL/FE_COMMON_MB.abk).
(() => {
  const PADRAO = { clique: 1, aba: 3, escolher: 4, aplicar: 5, liberar: 7, desfazer: 15, salvar: 18 };
  const ler = (chave, outro) => { try { return JSON.parse(localStorage.getItem(chave)) ?? outro; } catch { return outro; } };
  const arquivo = n => `${document.currentScript?.dataset.base || 'assets/sons/'}som-${String(n).padStart(2, '0')}.wav`;
  const cache = new Map();

  function numeroDe(nome) { return { ...PADRAO, ...ler('sons-escolha', {}) }[nome]; }
  function tocarNumero(n) {
    if (!n) return;
    if (!cache.has(n)) cache.set(n, new Audio(arquivo(n)));
    const som = cache.get(n).cloneNode();
    som.volume = 0.5;
    som.play().catch(() => {});
  }
  const tocar = nome => { if (ler('som-ligado', true)) tocarNumero(numeroDe(nome)); };
  window.sonsDoJogo = { PADRAO, tocarNumero, numeroDe };

  const REGRAS = [
    ['#btnConfirmDownload', 'salvar'],
    ['#btnUndo, #btnResetSave, .cp-close, .summary-form [value="cancel"]', 'desfazer'],
    ['.studio-nav button, .seta, .g-tab', 'aba'],
    ['.cp-option, .cp-launch, .cp-slot-photo', 'escolher'],
    ['.cp-apply, #btnApplyName, #btnApplyMoney, [data-money-add], [data-money-set], .dino-aplicar, .slot-uniques-group button', 'aplicar'],
    ['.btn-unlock-cat, #btnUnlockAllSlots, .btn-slot-unlock, #btnMasterUnlock100', 'liberar'],
    ['button, summary, a, .drop-zone', 'clique'],
  ];
  // Na fase de captura: alguns botões são redesenhados assim que clicados.
  document.addEventListener('click', e => {
    if (!e.isTrusted) return;
    const regra = REGRAS.find(([seletor]) => e.target.closest(seletor));
    if (regra && !e.target.closest(':disabled, .sem-som')) tocar(regra[1]);
  }, true);
  document.addEventListener('change', e => {
    if (e.target.matches('.slot-card select')) tocar('aplicar');
  }, true);

  const menu = document.querySelector('.menu-pagina');
  if (menu) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'btn btn-ghost btn-sm';
    const mostrar = () => { botao.textContent = ler('som-ligado', true) ? '🔊 Sons ligados' : '🔇 Sons desligados'; };
    botao.addEventListener('click', () => {
      localStorage.setItem('som-ligado', JSON.stringify(!ler('som-ligado', true)));
      mostrar();
    });
    mostrar();
    menu.append(botao);
    menu.insertAdjacentHTML('beforeend', '<a class="btn btn-ghost btn-sm escolher-sons" href="sons.html" target="_blank" rel="noopener">Escolher os sons</a>');
  }
})();
