// Dinamômetro: mostra a curva atual de cada carro, desenha o gráfico e permite o ajuste manual.
// A leitura usa o "Exportar .json" do próprio editor (sem baixar nada) e a gravação usa a
// mesma lista de curvas do editor, então desfazer e somas de verificação continuam iguais.
(() => {
  const lista = document.getElementById('garageSlotsContainer');
  const presets = window.presetsDinamometro;
  if (!presets) return;

  const nomes = { maxpower: 'Potência máxima', accel: 'Arrancada', drift: 'Drift' };
  const FABRICA = Array(18).fill(100);
  const abertos = new Set();

  // O bloco do dinamômetro tem 5 registros (um por tipo de prova) de 41 bytes; a curva são os 18 últimos.
  function ler(cartao) {
    const exportar = [...cartao.querySelectorAll('button')].find(b => b.textContent.trim() === 'Exportar .json');
    if (!exportar || exportar.disabled) return null;
    const avisos = document.getElementById('toastContainer');
    const antes = new Set(avisos.children);
    const criarUrl = URL.createObjectURL;
    const clicar = HTMLAnchorElement.prototype.click;
    let arquivo = null;
    URL.createObjectURL = blob => { arquivo = blob; return 'about:blank'; };
    HTMLAnchorElement.prototype.click = () => {};
    try {
      exportar.click();
    } finally {
      URL.createObjectURL = criarUrl;
      HTMLAnchorElement.prototype.click = clicar;
    }
    for (const aviso of [...avisos.children]) if (!antes.has(aviso)) aviso.remove();
    return arquivo && arquivo.text().then(json => {
      const bloco = JSON.parse(json).blocks.map(b => b.hex.split(' ')).find(b => b.length === 205);
      if (!bloco) return null;
      return [0, 1, 2, 3, 4].map(prova => bloco.slice(prova * 41 + 23, prova * 41 + 41).map(h => parseInt(h, 16)));
    });
  }

  const igual = (a, b) => a.every((v, i) => v === b[i]);
  function nomear(provas) {
    if (provas.some(p => !igual(p, provas[0]))) return 'Diferente em cada prova';
    if (igual(provas[0], FABRICA)) return 'Fábrica';
    const chave = Object.keys(nomes).find(c => presets[c] && igual(provas[0], [...presets[c].ecu, ...presets[c].turbo]));
    return chave ? nomes[chave] : 'Ajuste manual';
  }

  function grafico(valores) {
    const x = i => 24 + i * 33;
    const y = v => 90 - v * 0.4;
    const linha = (parte, classe) => `<polyline class="${classe}" points="${parte.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>` +
      parte.map((v, i) => `<circle class="${classe}" cx="${x(i)}" cy="${y(v)}" r="2.5"/>`).join('');
    return `<svg viewBox="0 0 300 108" role="img" aria-label="Gráfico da curva de ECU e turbo">
      ${[0, 100, 200].map(v => `<line class="${v === 100 ? 'fabrica' : 'grade'}" x1="22" x2="290" y1="${y(v)}" y2="${y(v)}"/><text x="18" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('')}
      ${linha(valores.slice(9), 'turbo')}${linha(valores.slice(0, 9), 'ecu')}
      <text x="24" y="104">baixa rotação</text><text x="290" y="104" text-anchor="end">alta rotação</text></svg>`;
  }

  function aplicar(cartao, valores) {
    const select = cartao.querySelector('.sel-slot-dyno');
    if (!select) return;
    presets.manual = { id: 'manual', label: 'Ajuste manual', ecu: valores.slice(0, 9), turbo: valores.slice(9) };
    select.add(new Option('Ajuste manual', 'manual'));
    select.value = 'manual';
    try {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      delete presets.manual;
    }
  }

  function montar(cartao, provas) {
    if (!cartao.isConnected || cartao.querySelector('.dino-painel')) return;
    const vaga = cartao.querySelector('.slot-num')?.textContent.trim() || '';
    const nome = nomear(provas);
    const valores = [...provas[0]];

    const selo = document.createElement('span');
    selo.className = 'dino-selo';
    selo.innerHTML = `Dinamômetro: <strong>${nome}</strong>`;
    cartao.querySelector('.slot-car-name')?.after(selo);

    const controles = (rotulo, inicio, classe) => `<fieldset class="${classe}"><legend>${rotulo}</legend>${valores.slice(inicio, inicio + 9).map((v, i) =>
      `<label><span>${i + 1}</span><input type="range" min="0" max="200" step="5" value="${v}" data-ponto="${inicio + i}" aria-label="${rotulo}, ponto ${i + 1}"><output>${v}</output></label>`).join('')}</fieldset>`;

    const painel = document.createElement('div');
    painel.className = 'dino-painel';
    painel.innerHTML = `<div class="dino-grafico">${grafico(valores)}</div>
      <p class="dino-legenda"><span class="ecu">ECU</span><span class="turbo">Turbo</span><span class="fabrica">Fábrica (100)</span></p>
      <details class="dino-manual"${abertos.has(vaga) ? ' open' : ''}><summary>Ajuste manual</summary>
        ${controles('ECU', 0, 'ecu')}${controles('Turbo', 9, 'turbo')}
        <button type="button" class="btn btn-secondary dino-aplicar" disabled>Aplicar ajuste</button>
        <p class="dino-nota">Vale para os cinco tipos de prova deste carro.</p>
      </details>`;
    const botao = painel.querySelector('.dino-aplicar');
    painel.addEventListener('input', e => {
      const ponto = e.target.dataset.ponto;
      if (ponto === undefined) return;
      valores[ponto] = Number(e.target.value);
      e.target.nextElementSibling.textContent = e.target.value;
      painel.querySelector('.dino-grafico').innerHTML = grafico(valores);
      botao.disabled = igual(valores, provas[0]);
    });
    painel.querySelector('details').addEventListener('toggle', e => e.target.open ? abertos.add(vaga) : abertos.delete(vaga));
    botao.addEventListener('click', () => aplicar(cartao, valores));
    cartao.append(painel);
  }

  function atualizar() {
    for (const cartao of lista.querySelectorAll('.slot-card.status-in_use')) {
      if (cartao.querySelector('.dino-painel')) continue;
      ler(cartao)?.then(provas => provas && montar(cartao, provas));
    }
  }
  let espera = 0;
  const agendar = () => { clearTimeout(espera); espera = setTimeout(atualizar, 30); };
  new MutationObserver(agendar).observe(lista, { childList: true });
  agendar();
})();
