// Editor de visual: pintura, rodas, carroceria, neon, vinis, vidros e faróis.
// Cada peça é guardada no save como o código (hash) do nome dela no banco de dados do jogo.
(() => {
  const C = window.carros, J = window.janelas, D = window.PECAS_U2;
  if (!C || !J || !D) return;
  const { janela, el, botao, avisar } = J;
  const { hash } = C;

  const SUV = ['HUMMER', 'ESCALADE', 'NAVIGATOR'];
  const HATCH = ['PEUGOT', 'PEUGOT106', 'CORSA', 'GOLF', 'A3', 'FOCUS', 'CIVIC', 'RSX'];
  const dlg = janela('janelaVisual', 'Visual do carro');

  const num = n => n.match(/(?:KIT|STYLE)W?(\d+)/)?.[1];
  const estilo = n => {
    const cf = /_CF$/.test(n) ? ' · fibra de carbono' : '';
    const i = Number(num(n));
    if (/_KIT00_/.test(n) || /ROOF_STYLE00/.test(n)) return 'Original' + cf;
    return `Modelo ${i}${cf}`;
  };
  const bonito = n => n.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  const corDe = n => {
    const m = n.match(/^(GLOSS|METAL|PEARL|VINYL|RIMS|CALIPERS)_?(?:L(\d))?_?(?:NEW_|COLOR|TEST)?(\d+)/);
    if (!m) return bonito(n);
    const familia = { GLOSS: 'Brilhante', METAL: 'Metálica', PEARL: 'Perolada', VINYL: 'Cor', RIMS: 'Cor', CALIPERS: 'Cor' }[m[1]];
    return `${familia} ${m[2] ? m[2] + '-' : ''}${Number(m[3])}`;
  };
  const LUZES = {
    STOCK: 'Original', XENON: 'Xenônio', RED: 'Vermelho', BLUE: 'Azul', GREEN: 'Verde', PURPLE: 'Roxo', YELLOW: 'Amarelo',
    'BRIGHT WHITE': 'Branco forte', 'BRIGHT XENON': 'Xenônio forte', 'BRIGHT RED': 'Vermelho forte', 'BRIGHT BLUE': 'Azul forte',
    'BRIGHT GREEN': 'Verde forte', 'BRIGHT PURPLE': 'Roxo forte', 'BRIGHT YELLOW': 'Amarelo forte',
  };
  const PORTAS = { STOCK: 'Original', SCISSOR: 'Tesoura', SUICIDE: 'Suicida' };
  const NEON = { NONE: 'Sem neon', RED: 'Vermelho', GREEN: 'Verde', BLUE: 'Azul', YELLOW: 'Amarelo', AQUA: 'Água', WHITE: 'Branco', GRAPE: 'Uva', PINK: 'Rosa', LIME: 'Limão', PURPLE: 'Roxo', ORANGE: 'Laranja', GOLD: 'Dourado', LAVENDER: 'Lavanda', BLACK: 'Preto', 'MED BLACK': 'Preto médio', 'MED GREEN': 'Verde médio' };
  const neonDe = n => {
    const m = n.match(/^NEON_(.+?)(_PULSE)?$/);
    return m ? (NEON[m[1]] || bonito(m[1])) + (m[2] ? ' (pulsante)' : '') : bonito(n);
  };
  const vidroDe = n => {
    const m = n.match(/^WINDSHIELD_TINT_L(\d)_(PEARL[ _])?(.+)$/);
    if (!m) return n === 'WINDOW_TINT_STOCK' ? 'Original' : bonito(n);
    const cor = NEON[m[3].replace(/_/g, ' ')] || bonito(m[3]);
    return `${cor}${m[2] ? ' · perolada' : ''} · nível ${m[1]}`;
  };
  // ---------- lista de campos de um carro ----------
  function campos(modelo) {
    const proprias = D.carro[modelo.codigo] || [];
    const sufixo = (s, cf) => proprias.filter(n => new RegExp(`_(KIT\\w*\\d+|STYLE\\d+)_${s}${cf ? '(_CF)?' : ''}$`).test(n)).filter(n => !/_KITW/.test(n));
    const op = (nomes, rotulo = estilo) => nomes.map(n => [n, rotulo(n)]);
    const cores = (pares, rotulo = corDe) => pares.map(([n, cor]) => [n, rotulo(n), cor]);
    const aerofolio = [...sufixo('SPOILER'), ...D[SUV.includes(modelo.codigo) ? 'SPOILER_SUV' : HATCH.includes(modelo.codigo) ? 'SPOILER_HATCH' : 'SPOILER']];
    const retrovisor = [...sufixo('WING_MIRROR'), ...(modelo.codigo === 'HUMMER' ? D.MIRRORS_HUMMER : SUV.includes(modelo.codigo) ? D.MIRRORS_SUV : [...D.MIRRORS_BODY, ...D.MIRRORS_POST])];
    const vinil = filtro => [['', 'Sem vinil'], ...D.VINYL.filter(filtro).map(n => [n, bonito(n)])];
    const coresDoVinil = (nome, base) => [0, 1, 2, 3].map(i => ({ aba: 'Vinis', rotulo: `${nome}: cor ${i + 1}`, pos: [base + i * 4], opcoes: cores(D.corVinil), cor: true }));
    return [
      { aba: 'Pintura', rotulo: 'Pintura do carro', pos: [0x114], opcoes: cores(D.pintura), cor: true, junto: [0x12c, 0x144, 0x148] },
      { aba: 'Pintura', rotulo: 'Cor das rodas', pos: [0x13c], opcoes: cores(D.corRoda), cor: true },
      { aba: 'Pintura', rotulo: 'Cor das pinças de freio', pos: [0x130], opcoes: cores(D.corPinca), cor: true },
      { aba: 'Rodas', rotulo: 'Rodas', pos: [0x8c, 0x90], rodas: true },
      { aba: 'Carroceria', rotulo: 'Para-choque dianteiro', pos: [0x1c], opcoes: op(sufixo('FRONT_BUMPER')) },
      { aba: 'Carroceria', rotulo: 'Para-choque traseiro', pos: [0x20], opcoes: op(sufixo('REAR_BUMPER')) },
      { aba: 'Carroceria', rotulo: 'Saias laterais', pos: [0x44], opcoes: op(sufixo('SKIRT')) },
      { aba: 'Carroceria', rotulo: 'Capô', pos: [0x3c], opcoes: op(sufixo('HOOD', true)), capo: true },
      { aba: 'Carroceria', rotulo: 'Aerofólio', pos: [0x48], opcoes: op(aerofolio) },
      { aba: 'Carroceria', rotulo: 'Entrada de ar no teto', pos: [0x34], opcoes: SUV.includes(modelo.codigo) ? [] : op(D.ROOF) },
      { aba: 'Carroceria', rotulo: 'Retrovisores', pos: [0x98], opcoes: op(retrovisor, n => estilo(n) + (/POST/.test(n) ? ' (haste)' : '')) },
      { aba: 'Carroceria', rotulo: 'Faróis', pos: [0x50], opcoes: op(sufixo('HEADLIGHT')) },
      { aba: 'Carroceria', rotulo: 'Lanternas', pos: [0x54], opcoes: op(sufixo('BRAKELIGHT')) },
      { aba: 'Carroceria', rotulo: 'Escapamento', pos: [0x58], opcoes: op([...sufixo('EXHAUST'), ...D.EXHAUST]) },
      { aba: 'Neon e luzes', rotulo: 'Neon (todos os lados)', pos: [0x280, 0x284, 0x288, 0x28c], opcoes: cores(D.neon, neonDe), cor: true },
      { aba: 'Neon e luzes', rotulo: 'Cor dos faróis', pos: [0x294], opcoes: cores(D.farol, n => LUZES[n] || bonito(n)), cor: true },
      { aba: 'Neon e luzes', rotulo: 'Película dos vidros', pos: [0x27c], opcoes: D.vidro.map(([n]) => [n, vidroDe(n)]) },
      { aba: 'Neon e luzes', rotulo: 'Portas', pos: [0x298], opcoes: D.DOOR_STYLE.map(n => [n, PORTAS[n] || bonito(n)]) },
      { aba: 'Vinis', rotulo: 'Vinil lateral', pos: [0x118], opcoes: vinil(n => !/^TOP_/.test(n)) },
      ...coresDoVinil('Vinil lateral', 0x14c),
      { aba: 'Vinis', rotulo: 'Vinil do teto', pos: [0x11c], opcoes: vinil(n => /^TOP_(?!HOOD_)/.test(n)) },
      ...coresDoVinil('Vinil do teto', 0x15c),
      { aba: 'Vinis', rotulo: 'Vinil do capô', pos: [0x124], opcoes: vinil(n => /^TOP_HOOD_/.test(n)) },
      ...coresDoVinil('Vinil do capô', 0x17c),
    ];
  }

  const codigo = nome => (nome ? hash(nome) : 0);

  function amostra(cor) {
    const i = el('i', 'amostra');
    if (cor) i.style.background = '#' + cor;
    return i;
  }

  function campoSimples(campo, json, mudou) {
    const atual = C.ler32(json, campo.pos[0]);
    const caixa = el('label', 'v-campo');
    const sel = el('select');
    let achou = false;
    for (const [nome, rotulo, cor] of campo.opcoes) {
      const o = new Option(rotulo, nome);
      if (cor) o.dataset.cor = cor;
      if (codigo(nome) === atual) { o.selected = true; achou = true; }
      sel.add(o);
    }
    if (!achou) {
      const o = new Option('Manter como está', '__manter');
      o.selected = true;
      sel.add(o, 0);
    }
    const marca = amostra();
    const pintar = () => { const cor = sel.selectedOptions[0]?.dataset.cor; marca.style.background = cor ? '#' + cor : 'transparent'; };
    pintar();
    sel.addEventListener('change', () => { pintar(); mudou(campo, sel.value); });
    const linha = el('span', 'v-linha');
    if (campo.cor) linha.append(marca);
    linha.append(sel);
    caixa.append(el('span', '', campo.rotulo), linha);
    if (campo.cor) {
      const paleta = el('div', 'v-paleta');
      for (const [nome, rotulo, cor] of campo.opcoes) {
        if (!cor) continue;
        const b = el('button');
        b.type = 'button';
        b.title = rotulo;
        b.setAttribute('aria-label', rotulo);
        b.style.background = '#' + cor;
        b.addEventListener('click', e => { e.preventDefault(); sel.value = nome; pintar(); mudou(campo, nome); });
        paleta.append(b);
      }
      caixa.append(paleta);
    }
    return caixa;
  }

  // ---------- rodas: marca (com o logotipo do jogo), modelo e aro ----------
  const LOGOS = ['advan', 'bbs', 'enkei', 'gianelle', 'konig', 'lexani', 'momo', 'oasis', 'oz', 'racinghart', 'stock'];
  function campoRodas(campo, json, mudou, modelo) {
    const rodas = D.WHEELS.map(n => n.match(/^(.+)_STYLE(\d+)_(\d+)_(\d+)$/)).filter(Boolean)
      .map(m => ({ nome: m[0], marca: m[1], estilo: Number(m[2]), aro: Number(m[3]), pneu: Number(m[4]) }));
    const atual = rodas.find(r => codigo(r.nome) === C.ler32(json, campo.pos[0]));
    let marca = atual?.marca;
    const caixa = el('div', 'v-rodas');
    const marcas = el('div', 'v-marcas');
    const sel = el('select');
    const preencher = () => {
      sel.replaceChildren(new Option(marca ? 'Escolha o modelo e o aro' : 'Escolha a marca acima', ''));
      for (const r of rodas.filter(x => x.marca === marca)) sel.add(new Option(`Modelo ${r.estilo} · aro ${r.aro}" · pneu ${r.pneu}`, r.nome));
      if (atual && atual.marca === marca) sel.value = atual.nome;
      for (const b of marcas.children) b.setAttribute('aria-pressed', String(b.dataset.marca === marca));
    };
    for (const m of [...new Set(rodas.map(r => r.marca))]) {
      const b = el('button');
      b.type = 'button';
      b.dataset.marca = m;
      b.setAttribute('data-nao-traduzir', '');
      const chave = m.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (LOGOS.includes(chave)) {
        const img = el('img');
        img.src = `assets/rodas/${chave}.png`;
        img.alt = bonito(m);
        b.append(img);
      }
      b.append(el('span', '', bonito(m)));
      b.addEventListener('click', () => { marca = m; preencher(); });
      marcas.append(b);
    }
    sel.addEventListener('change', () => sel.value && mudou(campo, sel.value));
    preencher();
    const originais = botao('Usar as rodas originais', () => {
      marca = undefined;
      preencher();
      mudou(campo, modelo.codigo + '_KIT00_FRONT_WHEEL');
      originais.setAttribute('aria-pressed', 'true');
    }, 'btn btn-ghost btn-sm');
    marcas.addEventListener('click', () => originais.removeAttribute('aria-pressed'));
    caixa.append(originais, marcas, sel);
    return caixa;
  }

  async function abrir(cartao) {
    const json = await C.exportar(cartao);
    if (!json) return;
    const modelo = C.porTipo.get(C.ler32(json, 0x14));
    if (!modelo) return avisar('O visual deste carro de mod não pode ser editado.', true);
    const vaga = C.numero(cartao);
    const mudancas = new Map();
    const lista = campos(modelo).filter(c => c.rodas || c.opcoes.length);
    const abas = el('div', 'v-abas');
    const corpo = el('div', 'v-corpo');
    const aplicar = botao('Aplicar visual', async () => {
      const novo = await C.exportar(C.cartoes().find(c => C.numero(c) === vaga));
      if (!novo) return;
      for (const [campo, nome] of mudancas) {
        const valor = codigo(nome);
        const antes = C.ler32(novo, campo.pos[0]);
        // peças que acompanhavam a cor antiga continuam acompanhando a nova
        for (const p of campo.junto || []) if (C.ler32(novo, p) === antes) C.por32(novo, p, valor);
        for (const p of campo.pos) C.por32(novo, p, valor);
        if (campo.capo) {
          const baixo = `${modelo.codigo}_KIT${num(nome)}_HOOD_UNDER`;
          if ((D.carro[modelo.codigo] || []).includes(baixo)) C.por32(novo, 0x7c, hash(baixo));
        }
      }
      dlg.close();
      if (await C.gravar(C.cartoes().find(c => C.numero(c) === vaga), novo)) avisar(`Visual aplicado na vaga ${vaga}.`);
    }, 'btn btn-primary btn-sm');
    aplicar.disabled = true;
    const mudou = (campo, nome) => {
      if (nome === '__manter') mudancas.delete(campo);
      else mudancas.set(campo, nome);
      aplicar.disabled = !mudancas.size;
    };
    const paineis = new Map();
    for (const campo of lista) {
      if (!paineis.has(campo.aba)) {
        const painel = el('div', 'v-grade');
        paineis.set(campo.aba, painel);
        const b = botao(campo.aba, () => {
          for (const [nome, p] of paineis) p.hidden = nome !== campo.aba;
          for (const x of abas.children) x.setAttribute('aria-pressed', String(x === b));
        });
        b.setAttribute('aria-pressed', String(paineis.size === 1));
        abas.append(b);
        painel.hidden = paineis.size > 1;
        corpo.append(painel);
      }
      paineis.get(campo.aba).append(campo.rodas ? campoRodas(campo, json, mudou, modelo) : campoSimples(campo, json, mudou));
    }
    const acoes = el('div', 'janela-acoes');
    acoes.append(botao('Cancelar', () => dlg.close(), 'btn btn-ghost btn-sm'), aplicar);
    dlg.corpo.replaceChildren(el('p', 'janela-nota', `Vaga ${vaga}: ${modelo.nome}. Recurso novo: guarde o save original.`), abas, corpo, acoes);
    dlg.showModal();
  }

  window.visual = { abrir };
})();
