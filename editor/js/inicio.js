// "Ao entrar no jogo": escolhe com qual carro e em que lugar do mapa a carreira começa.
// O save guarda o carro atual (o número da vaga) e a posição (x, y, z).
// A alteração é aplicada na hora de baixar (ver plataformas.js).
(() => {
  const CARRO_ATUAL = 0xad7f, POSICAO = 0xad84;
  const idDaVaga = k => 0x586c + k * 0x7f2;
  const carroDaVaga = k => 0x5870 + k * 0x7f2 + 0x14;
  const container = document.getElementById('garageSlotsContainer');
  if (!container) return;

  const ler32 = (d, i) => new DataView(d.buffer, d.byteOffset).getUint32(i, true);
  const bytesDe = xyz => {
    const b = new Uint8Array(12), v = new DataView(b.buffer);
    xyz.forEach((n, i) => v.setFloat32(i * 4, n, true));
    return b;
  };
  const lerPosicao = d => {
    const v = new DataView(d.buffer, d.byteOffset);
    return [0, 4, 8].map(i => v.getFloat32(POSICAO + i, true));
  };

  // Pontos do mapa do jogo, dois pontos já testados e, depois, os que você guardar.
  const PRONTOS = [
    ...(window.MAPA_BAYVIEW?.lugares || []),
    { nome: 'Ponto de teste 1', semMapa: true, xyz: [-1185.8, 559.4, 30.7] },
    { nome: 'Ponto de teste 2', semMapa: true, xyz: [446.7, -1526, 14] },
  ];
  const CHAVE = 'lugares-no-mapa';
  const meus = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; } };
  const guardar = lista => localStorage.setItem(CHAVE, JSON.stringify(lista));
  let marcado = null;                 // ponto clicado direto numa rua do mapa
  const lugares = () => [...PRONTOS, ...meus(), ...(marcado ? [marcado] : [])];

  let aberto = null;                  // save aberto, no formato de PC
  let carro = '';                     // índice da vaga (0 a 4) ou '' para não mexer
  let lugar = '';                     // índice em lugares() ou ''

  const painel = document.createElement('div');
  painel.id = 'painelInicio';
  painel.hidden = true;
  painel.innerHTML = `
    <strong>Ao entrar no jogo</strong>
    <label>Carro <select id="inicioCarro"></select></label>
    <label>Lugar <select id="inicioLugar"></select></label>
    <button type="button" class="btn btn-secondary btn-sm" id="inicioGuardar" title="Para guardar um lugar: pare o carro lá no jogo, salve e abra esse save aqui.">Guardar o lugar deste save</button>
    <button type="button" class="btn btn-ghost btn-sm" id="inicioApagar" hidden>Apagar lugar</button>
    <small>Vale a partir do próximo download. Para guardar um lugar: pare o carro lá no jogo, salve e abra esse save aqui.</small>`;
  (document.getElementById('panelMap') || container.parentNode).prepend(painel);
  const selCarro = painel.querySelector('#inicioCarro');
  const selLugar = painel.querySelector('#inicioLugar');
  const btnApagar = painel.querySelector('#inicioApagar');

  // Só as vagas ocupadas, e sem o texto do link de vídeo (que muda conforme o idioma).
  const nomeNaTela = k => {
    const cartao = container.querySelectorAll('.slot-card')[k];
    const titulo = cartao?.matches('.status-in_use') && cartao.querySelector('.slot-car-name')?.cloneNode(true);
    if (!titulo) return '';
    titulo.querySelector('.link-video')?.remove();
    return titulo.textContent.trim();
  };

  function preencher() {
    painel.hidden = !aberto;
    if (!aberto) return;
    const atual = [0, 1, 2, 3, 4].find(k => ler32(aberto, idDaVaga(k)) === ler32(aberto, CARRO_ATUAL));
    const opcoes = [new Option(atual === undefined ? 'Manter o atual' : `Manter (vaga ${atual + 1})`, '')];
    for (let k = 0; k < 5; k++) {
      const nome = nomeNaTela(k);
      if (nome) opcoes.push(new Option(`Vaga ${k + 1}: ${nome}`, String(k)));
    }
    selCarro.replaceChildren(...opcoes);
    if (![...selCarro.options].some(o => o.value === carro)) carro = '';
    selCarro.value = carro;
    selLugar.replaceChildren(new Option('Manter o do save', ''), ...lugares().map((l, i) => new Option(l.nome, String(i))));
    selLugar.value = lugar;
    btnApagar.hidden = !(lugar !== '' && Number(lugar) >= PRONTOS.length && Number(lugar) < PRONTOS.length + meus().length);
    window.mapaDeBayview?.atualizar({
      lugares: lugares(), escolhido: lugar, atual: lerPosicao(aberto),
      aoEscolher: valor => { lugar = valor; preencher(); },
      aoMarcar: xyz => {
        marcado = { nome: 'Ponto marcado no mapa', semMapa: true, xyz };
        lugar = String(lugares().length - 1);
        preencher();
      },
    });
  }

  selCarro.addEventListener('change', () => { carro = selCarro.value; });
  selLugar.addEventListener('change', () => { lugar = selLugar.value; preencher(); });
  painel.querySelector('#inicioGuardar').addEventListener('click', () => {
    const nome = prompt('Nome deste lugar (ex.: Garagem, Loja de pintura):')?.trim().slice(0, 40);
    if (!nome) return;
    const eraMarcado = marcado && Number(lugar) === lugares().length - 1;
    guardar([...meus(), { nome, xyz: lerPosicao(aberto) }]);
    if (eraMarcado) lugar = String(lugares().length - 1);
    preencher();
  });
  btnApagar.addEventListener('click', () => {
    const lista = meus();
    lista.splice(Number(lugar) - PRONTOS.length, 1);
    guardar(lista);
    lugar = '';
    preencher();
  });

  document.addEventListener('saveaberto', e => {
    aberto = e.detail;
    carro = '';
    lugar = '';
    marcado = null;
    preencher();
  });
  let espera;
  new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(preencher, 60); })
    .observe(container, { childList: true });

  window.inicioNoJogo = {
    temAjuste: () => !!aberto && (carro !== '' || lugar !== ''),
    /** Recebe o save de PC que vai ser baixado e devolve a versão com o início escolhido. */
    aplicar(save) {
      const d = save.slice(), feito = [], aviso = [];
      if (carro !== '') {
        const k = Number(carro);
        if (ler32(d, carroDaVaga(k))) {
          d.set(d.subarray(idDaVaga(k), idDaVaga(k) + 4), CARRO_ATUAL);
          feito.push('carro da vaga ' + (k + 1));
        } else {
          aviso.push('a vaga ' + (k + 1) + ' está vazia, o carro não foi trocado');
        }
      }
      if (lugar !== '') {
        const l = lugares()[Number(lugar)];
        d.set(bytesDe(l.xyz), POSICAO);
        feito.push(l.nome);
      }
      return { save: d, feito, aviso };
    },
  };
})();
