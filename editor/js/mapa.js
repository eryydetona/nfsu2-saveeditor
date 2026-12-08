// Aba "Mapa": o mapa de Bayview para escolher onde o carro vai nascer (alimentado por inicio.js).
(() => {
  const dados = window.MAPA_BAYVIEW;
  if (!dados) return;
  const TIPOS = [
    ['componentes', 'Loja de Componentes', '#148a1c'],
    ['concessionaria', 'Concessionária', '#62c8cc'],
    ['acessorios', 'Loja de Acessórios', '#a09c00'],
    ['pinturas', 'Loja de Pinturas', '#96142a'],
    ['desempenho', 'Loja de Desempenho', '#3478d0'],
    ['garagem', 'Garagem', '#74009c'],
    ['corridas', 'Corridas', '#ffe93c'],
    ['encontros', 'Encontros de carros', '#7cff6c'],
    ['meus', 'Meus lugares', '#ffffff'],
  ];
  const escondidos = new Set();
  const noDesenho = xyz => [dados.x0 + dados.escala * xyz[0], dados.y0 - dados.escala * xyz[1]];

  const aba = document.getElementById('panelMap');
  if (!aba) return;
  aba.innerHTML = `
    <div class="mapa-topo">
      <strong>Onde o carro vai nascer</strong>
      <span id="mapaEscolhido" aria-live="polite"></span>
      <button type="button" class="btn btn-ghost btn-sm" id="mapaLimpar">Manter o do save</button>
      <small>Vale a partir do próximo download.</small>
    </div>
    <div class="mapa-corpo">
      <ul class="mapa-legenda"></ul>
      <div class="mapa-area">
        <div class="mapa-quadro">
          <img alt="Mapa de Bayview" width="2000" height="2000">
          <div class="mapa-pontos"></div>
        </div>
      </div>
    </div>`;
  const legenda = aba.querySelector('.mapa-legenda');
  const camada = aba.querySelector('.mapa-pontos');
  const texto = aba.querySelector('#mapaEscolhido');

  let pedido = null;   // { lugares, escolhido, atual, aoEscolher, aoMarcar }

  const posicionar = (el, [u, v]) => { el.style.left = u / 20 + '%'; el.style.top = v / 20 + '%'; };

  function desenhar() {
    const { lugares, escolhido, atual } = pedido;
    const itens = [];
    if (atual) {
      const eu = document.createElement('span');
      eu.className = 'mapa-agora';
      eu.title = 'Onde o carro está neste save';
      posicionar(eu, noDesenho(atual));
      itens.push(eu);
    }
    lugares.forEach((l, i) => {
      const tipo = l.tipo || 'meus';
      if (l.semMapa || escondidos.has(tipo)) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mapa-ponto tipo-' + tipo + (String(i) === escolhido ? ' escolhido' : '');
      b.style.setProperty('--cor', TIPOS.find(t => t[0] === tipo)[2]);
      b.title = l.nome;
      b.setAttribute('aria-label', l.nome);
      b.dataset.lugar = i;
      posicionar(b, l.icone || noDesenho(l.xyz));
      itens.push(b);
    });
    const alvo = escolhido === '' ? null : lugares[Number(escolhido)];
    if (alvo) {
      // A seta mostra o ponto exato da rua onde o carro vai nascer.
      const seta = document.createElement('span');
      seta.className = 'mapa-nasce';
      seta.title = 'O carro nasce aqui';
      posicionar(seta, noDesenho(alvo.xyz));
      itens.push(seta);
    }
    camada.replaceChildren(...itens);
    texto.textContent = alvo ? alvo.nome : 'Clique em um ponto ou em qualquer rua';
    legenda.querySelectorAll('input').forEach(c => { c.checked = !escondidos.has(c.value); });
  }

  legenda.innerHTML = TIPOS.map(([id, nome, cor]) =>
    `<li><label><input type="checkbox" value="${id}" checked><i style="--cor:${cor}"></i>${nome}</label></li>`).join('')
    + '<li class="mapa-chave"><span class="mapa-nasce"></span>Vai nascer aqui</li>'
    + '<li class="mapa-chave"><span class="mapa-agora"></span>Carro no save agora</li>';
  legenda.addEventListener('change', e => {
    escondidos[e.target.checked ? 'delete' : 'add'](e.target.value);
    desenhar();
  });
  const escolher = valor => pedido.aoEscolher(valor);
  // Altura das ruas: registros de 7 bytes (u/2, v/2, altura em decímetros, folga até a beirada).
  let chao = null;
  const carregarChao = () => (chao ??= fetch('assets/chao-bayview.bin')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => new DataView(b))
    .catch(erro => { chao = null; throw erro; }));

  /** Ponto de rua mais perto do clique (u, v no desenho), dando preferência ao meio da pista. */
  function ruaEm(v7, u, v) {
    let melhor = null, nota = Infinity;
    for (let i = 0; i < v7.byteLength; i += 7) {
      const pu = v7.getUint16(i, true) * 2, pv = v7.getUint16(i + 2, true) * 2;
      const dist = Math.hypot(pu - u, pv - v);
      if (dist > 20) continue;
      const n = dist - 3 * Math.min(v7.getUint8(i + 6), 4);
      if (n < nota) { nota = n; melhor = [pu, pv, v7.getInt16(i + 4, true) / 10]; }
    }
    if (!melhor) return null;
    const [pu, pv, z] = melhor;
    // O save guarda o carro meio metro acima do chão.
    return [(pu - dados.x0) / dados.escala, (dados.y0 - pv) / dados.escala, z + .5];
  }

  camada.addEventListener('click', async e => {
    const b = e.target.closest('.mapa-ponto');
    if (b) return escolher(b.dataset.lugar);
    const caixa = camada.getBoundingClientRect();
    const u = (e.clientX - caixa.left) / caixa.width * 2000;
    const v = (e.clientY - caixa.top) / caixa.height * 2000;
    let xyz;
    try { xyz = ruaEm(await carregarChao(), u, v); }
    catch { texto.textContent = 'Não consegui carregar as ruas. Recarregue a página.'; return; }
    if (!xyz) { texto.textContent = 'Aí não tem rua. Clique em cima de uma.'; return; }
    pedido.aoMarcar(xyz);
  });
  aba.querySelector('#mapaLimpar').addEventListener('click', () => escolher(''));

  // ---------- zoom e arrastar ----------
  const area = aba.querySelector('.mapa-area');
  const quadro = aba.querySelector('.mapa-quadro');
  area.insertAdjacentHTML('afterbegin', `<div class="mapa-zoom">
    <button type="button" data-zoom="1.5" aria-label="Aproximar" title="Aproximar">+</button>
    <button type="button" data-zoom="0.667" aria-label="Afastar" title="Afastar">−</button>
    <button type="button" data-zoom="0" aria-label="Ver o mapa inteiro" title="Ver o mapa inteiro">⤢</button></div>`);
  let escala = 1, dx = 0, dy = 0, arrastou = false;
  const dedos = new Map();
  function posicionarMapa() {
    const w = quadro.offsetWidth, h = quadro.offsetHeight;
    escala = Math.min(8, Math.max(1, escala));
    dx = Math.min(0, Math.max(w * (1 - escala), dx));
    dy = Math.min(0, Math.max(h * (1 - escala), dy));
    quadro.style.transform = escala === 1 ? '' : `translate(${dx}px, ${dy}px) scale(${escala})`;
    quadro.style.setProperty('--zoom', escala);
    area.classList.toggle('ampliado', escala > 1);
  }
  /** Aproxima mantendo parado o ponto (x, y) da tela. */
  function zoom(fator, x, y) {
    const caixa = quadro.getBoundingClientRect();
    const antes = escala;
    const nova = Math.min(8, Math.max(1, fator ? escala * fator : 1));
    const px = (x - caixa.left) / antes, py = (y - caixa.top) / antes;
    const origemX = caixa.left - dx, origemY = caixa.top - dy;
    escala = nova;
    dx = x - origemX - px * nova;
    dy = y - origemY - py * nova;
    posicionarMapa();
  }
  area.querySelector('.mapa-zoom').addEventListener('click', e => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    const caixa = area.getBoundingClientRect();
    zoom(Number(b.dataset.zoom), caixa.left + caixa.width / 2, caixa.top + caixa.height / 2);
  });
  quadro.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY);
  }, { passive: false });
  quadro.addEventListener('pointerdown', e => {
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    if (dedos.size === 1) arrastou = false;
  });
  window.addEventListener('pointermove', e => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const agora = [e.clientX, e.clientY];
    if (dedos.size === 2) {
      const outro = [...dedos].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(antes[0] - outro[0], antes[1] - outro[1]), d1 = Math.hypot(agora[0] - outro[0], agora[1] - outro[1]);
      if (d0) zoom(d1 / d0, (agora[0] + outro[0]) / 2, (agora[1] + outro[1]) / 2);
      arrastou = true;
    } else if (escala > 1) {
      const mx = agora[0] - antes[0], my = agora[1] - antes[1];
      if (!arrastou && Math.hypot(mx, my) < 4) return;
      arrastou = true;
      dx += mx;
      dy += my;
      posicionarMapa();
    }
    dedos.set(e.pointerId, agora);
  });
  const soltar = e => dedos.delete(e.pointerId);
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  // depois de arrastar, o clique não escolhe um lugar sem querer
  quadro.addEventListener('click', e => { if (arrastou) { e.stopPropagation(); e.preventDefault(); arrastou = false; } }, true);
  quadro.addEventListener('dragstart', e => e.preventDefault());

  window.mapaDeBayview = {
    atualizar(novo) {
      pedido = novo;
      const img = aba.querySelector('img');
      if (!img.getAttribute('src')) img.src = 'assets/mapa-bayview.webp';
      desenhar();
    },
  };
})();
