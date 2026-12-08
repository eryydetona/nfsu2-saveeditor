// Dinamômetro: curva atual de cada carro, gráfico, ajuste por prova, curvas salvas e cópia entre carros.
// Lê e grava pelo .json do próprio editor (ver carros.js), então o Desfazer continua valendo.
(() => {
  const lista = document.getElementById('garageSlotsContainer');
  const presets = window.presetsDinamometro;
  if (!presets) return;

  const nomes = { maxpower: 'Potência máxima', accel: 'Arrancada', drift: 'Drift' };
  const FABRICA = Array(18).fill(100);
  const INICIO = 0x354, TAM = 41, CURVA = 23;   // 5 ajustes de 41 bytes; a curva são os 18 últimos
  const abertos = new Set();
  const provaAberta = new Map();

  const salvas = () => { try { return JSON.parse(localStorage.getItem('curvas-dino')) || []; } catch { return []; } };
  const guardar = x => localStorage.setItem('curvas-dino', JSON.stringify(x));

  async function ler(cartao) {
    const json = await window.carros.exportar(cartao);
    if (!json) return null;
    return [0, 1, 2, 3, 4].map(p => window.carros.lerBytes(json, INICIO + p * TAM + CURVA, 18));
  }

  const igual = (a, b) => a.every((v, i) => v === b[i]);
  function nomear(provas) {
    if (provas.some(p => !igual(p, provas[0]))) return 'Diferente em cada prova';
    if (igual(provas[0], FABRICA)) return 'Fábrica';
    const chave = Object.keys(nomes).find(c => presets[c] && igual(provas[0], [...presets[c].ecu, ...presets[c].turbo]));
    return chave ? nomes[chave] : salvas().find(s => igual(provas[0], s.valores))?.nome || 'Ajuste manual';
  }

  function grafico(valores, referencia) {
    const x = i => 24 + i * 33;
    const y = v => 90 - v * 0.4;
    const pontos = parte => parte.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    const linha = (parte, classe) => `<polyline class="${classe}" points="${pontos(parte)}"/>` +
      parte.map((v, i) => `<circle class="${classe}" cx="${x(i)}" cy="${y(v)}" r="2.5"/>`).join('');
    const antes = referencia && !igual(valores, referencia)
      ? `<polyline class="ref ecu" points="${pontos(referencia.slice(0, 9))}"/><polyline class="ref turbo" points="${pontos(referencia.slice(9))}"/>` : '';
    return `<svg viewBox="0 0 300 108" role="img" aria-label="Gráfico da curva de ECU e turbo">
      ${[0, 100, 200].map(v => `<line class="${v === 100 ? 'fabrica' : 'grade'}" x1="22" x2="290" y1="${y(v)}" y2="${y(v)}"/><text x="18" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('')}
      ${antes}${linha(valores.slice(9), 'turbo')}${linha(valores.slice(0, 9), 'ecu')}
      <text x="24" y="104">baixa rotação</text><text x="290" y="104" text-anchor="end">alta rotação</text></svg>`;
  }

  const cartaoDa = vaga => window.carros.cartoes().find(c => window.carros.numero(c) === vaga);

  /** Grava a curva em um ajuste (0 a 4) ou em todos (-1). */
  async function aplicar(vaga, valores, prova) {
    const C = window.carros;
    const json = await C.exportar(cartaoDa(vaga));
    if (!json) return;
    for (let p = 0; p < 5; p++) if (prova < 0 || prova === p) C.porBytes(json, INICIO + p * TAM + CURVA, valores);
    if (await C.gravar(cartaoDa(vaga), json)) window.janelas.avisar(`Dinamômetro da vaga ${vaga} atualizado.`);
  }

  /** Copia a preparação inteira do dinamômetro (os cinco ajustes) para outros carros. */
  async function copiar(vaga, destino) {
    const C = window.carros;
    const origem = await C.exportar(cartaoDa(vaga));
    if (!origem) return;
    const bloco = C.lerBytes(origem, INICIO, TAM * 5);
    const alvos = C.cartoes().filter(c => c.matches('.status-in_use') && C.numero(c) !== vaga && (destino === 'todos' || C.numero(c) === destino)).map(C.numero);
    let feitos = 0;
    for (const alvo of alvos) {
      const json = await C.exportar(cartaoDa(alvo));
      if (!json) continue;
      C.porBytes(json, INICIO, bloco);
      if (await C.gravar(cartaoDa(alvo), json)) feitos++;
    }
    window.janelas.avisar(feitos ? `Ajuste copiado para ${feitos} carro(s).` : 'Não há outro carro para receber o ajuste.', !feitos);
  }

  function montar(cartao, provas) {
    if (!cartao.isConnected || cartao.querySelector('.dino-painel')) return;
    const C = window.carros;
    const vaga = C.numero(cartao);
    let prova = provaAberta.get(vaga) ?? -1;
    const referencia = () => provas[prova < 0 ? 0 : prova];
    const valores = [...referencia()];

    const selo = document.createElement('span');
    selo.className = 'dino-selo';
    selo.innerHTML = `Dinamômetro: <strong>${nomear(provas).replace(/</g, '&lt;')}</strong>`;
    cartao.querySelector('.slot-car-name')?.after(selo);

    const controles = (rotulo, inicio, classe) => `<fieldset class="${classe}"><legend>${rotulo}</legend>${valores.slice(inicio, inicio + 9).map((v, i) =>
      `<label><span>${i + 1}</span><input type="range" min="0" max="200" step="5" value="${v}" data-ponto="${inicio + i}" aria-label="${rotulo}, ponto ${i + 1}"><output>${v}</output></label>`).join('')}</fieldset>`;

    const painel = document.createElement('div');
    painel.className = 'dino-painel';
    painel.innerHTML = `<div class="dino-grafico">${grafico(valores)}</div>
      <p class="dino-legenda"><span class="ecu">ECU</span><span class="turbo">Turbo</span><span class="fabrica">Fábrica (100)</span><span class="ref">Tracejado: como está no save</span></p>
      <details class="dino-manual"${abertos.has(vaga) ? ' open' : ''}><summary>Ajuste manual</summary>
        <label class="dino-linha"><span>Prova</span><select class="dino-prova">
          <option value="-1">Todas as provas</option>${[0, 1, 2, 3, 4].map(p => `<option value="${p}">Ajuste ${p + 1}</option>`).join('')}
        </select></label>
        <label class="dino-linha"><span>Curvas salvas</span><select class="dino-salvas"></select></label>
        ${controles('ECU', 0, 'ecu')}${controles('Turbo', 9, 'turbo')}
        <button type="button" class="btn btn-secondary dino-aplicar" disabled>Aplicar ajuste</button>
        <div class="dino-linha"><button type="button" class="btn btn-ghost btn-sm dino-salvar">Salvar curva</button>
          <button type="button" class="btn btn-ghost btn-sm dino-apagar" hidden>Apagar curva</button></div>
        <label class="dino-linha"><span>Copiar o ajuste deste carro</span><select class="dino-copiar"></select></label>
        <p class="dino-nota">O jogo guarda cinco ajustes por carro, um para cada tipo de prova.</p>
      </details>`;

    const botao = painel.querySelector('.dino-aplicar');
    const selSalvas = painel.querySelector('.dino-salvas');
    const apagar = painel.querySelector('.dino-apagar');
    const desenhar = () => {
      painel.querySelector('.dino-grafico').innerHTML = grafico(valores, referencia());
      const diferente = prova < 0 ? provas.some(p => !igual(p, valores)) : !igual(valores, referencia());
      botao.disabled = !diferente;
    };
    const mostrarValores = () => {
      for (const i of painel.querySelectorAll('input[data-ponto]')) {
        i.value = valores[i.dataset.ponto];
        i.nextElementSibling.textContent = valores[i.dataset.ponto];
      }
      desenhar();
    };
    const encherSalvas = () => {
      selSalvas.replaceChildren(new Option(salvas().length ? 'Escolha uma curva…' : 'Nenhuma ainda', ''),
        ...salvas().map((s, i) => new Option(s.nome, i)));
      apagar.hidden = true;
    };
    encherSalvas();
    painel.querySelector('.dino-prova').value = String(prova);
    const selCopiar = painel.querySelector('.dino-copiar');
    const encherCopiar = () => selCopiar.replaceChildren(new Option('Escolha o destino…', ''), new Option('Todos os carros', 'todos'),
      ...C.cartoes().filter(c => c.matches('.status-in_use') && C.numero(c) !== vaga).map(c => new Option('Vaga ' + C.numero(c), C.numero(c))));
    encherCopiar();
    selCopiar.addEventListener('focus', encherCopiar);

    painel.addEventListener('input', e => {
      const ponto = e.target.dataset.ponto;
      if (ponto === undefined) return;
      valores[ponto] = Number(e.target.value);
      e.target.nextElementSibling.textContent = e.target.value;
      desenhar();
    });
    painel.addEventListener('change', e => {
      if (e.target.matches('.dino-prova')) {
        prova = Number(e.target.value);
        provaAberta.set(vaga, prova);
        valores.splice(0, 18, ...referencia());
        mostrarValores();
      } else if (e.target === selSalvas) {
        const curva = salvas()[selSalvas.value];
        apagar.hidden = !curva;
        if (curva) { valores.splice(0, 18, ...curva.valores); mostrarValores(); }
      } else if (e.target === selCopiar && selCopiar.value) {
        const destino = selCopiar.value;
        selCopiar.value = '';
        copiar(vaga, destino);
      }
    });
    painel.querySelector('.dino-salvar').addEventListener('click', () => {
      const nome = prompt('Nome da curva:')?.trim().slice(0, 30);
      if (!nome) return;
      guardar([...salvas().filter(s => s.nome !== nome), { nome, valores: [...valores] }]);
      encherSalvas();
    });
    apagar.addEventListener('click', () => {
      const x = salvas();
      x.splice(Number(selSalvas.value), 1);
      guardar(x);
      encherSalvas();
    });
    painel.querySelector('details').addEventListener('toggle', e => e.target.open ? abertos.add(vaga) : abertos.delete(vaga));
    botao.addEventListener('click', () => aplicar(vaga, [...valores], prova));
    desenhar();
    cartao.append(painel);
  }

  function atualizar() {
    for (const cartao of lista.querySelectorAll('.slot-card.status-in_use')) {
      if (cartao.querySelector('.dino-painel')) continue;
      ler(cartao).then(provas => provas && montar(cartao, provas));
    }
  }
  let espera = 0;
  const agendar = () => { clearTimeout(espera); espera = setTimeout(atualizar, 30); };
  new MutationObserver(agendar).observe(lista, { childList: true });
  agendar();
})();
