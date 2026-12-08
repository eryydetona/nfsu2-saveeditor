// Carreira: corridas vencidas, patrocinadores e reinício. As mudanças são aplicadas ao baixar o save.
(() => {
  const J = window.janelas;
  if (!J) return;
  const { janela, el, botao, avisar } = J;

  const ETAPAS = 0x9962, TAM_ETAPA = 0x101, ETAPA_ATUAL = 0xa175, DINHEIRO = 0xa16a;
  const QUANTOS = 0xa179, EVENTOS = 0xa17d, MAXIMO = 384;
  const hash = s => { let v = 0xffffffff; for (let i = 0; i < s.length; i++) v = (Math.imul(v, 33) + s.charCodeAt(i)) >>> 0; return v; };

  // Corridas da carreira: nome interno -> etapa e tipo.
  const TIPOS = { CIRCUIT: 'Circuito', SPRINT: 'Sprint', DRAG: 'Arrancada', DRIFT: 'Drift', STREET: 'Street X', SHORT: 'Circuito curto', URL: 'URL', SUV: 'SUV' };
  const NOMES = [];
  for (let etapa = 1; etapa <= 5; etapa++) {
    for (const prefixo of [`S${etapa}_`, `S${etapa}_H_`, `S${etapa}_SPON_`, `STAGE_${etapa}_`]) {
      for (const tipo of Object.keys(TIPOS)) for (let n = 1; n <= 40; n++) NOMES.push({ nome: prefixo + tipo + '_' + n, etapa, tipo, n, patro: /SPON/.test(prefixo), dificil: /_H_/.test(prefixo) });
    }
  }
  const porHash = new Map(NOMES.map(c => [hash(c.nome), c]));
  const PATROCINADORES = ['ALPINE', 'BILSTEIN', 'BREMBO', 'BRIDE', 'EDELBROCK', 'ENKEI', 'EUROLITE', 'GREDDY', 'KENWOOD', 'KONIG', 'NEUSPEED',
    'NITROUS_EXPRESS', 'NOS', 'OZ_WHEELS', 'PIAA', 'PLASMAGLOW', 'SPARCO', 'STILLEN', 'STREETGLOW', 'TOYO', 'YOKOHAMA'];
  const marca = n => n.replace(/_/g, ' ').replace(/\B\w+/g, x => x.toLowerCase());

  const ler32 = (d, i) => new DataView(d.buffer, d.byteOffset).getUint32(i, true);
  const por32 = (d, i, v) => new DataView(d.buffer, d.byteOffset).setUint32(i, v >>> 0, true);
  const perfilDe = d => String.fromCharCode(...d.subarray(0xd225, 0xd22d)).replace(/\0.*$/s, '');

  let aberto = null;                    // save aberto, no formato de PC
  let referencia = null, inicio = null; // save completo (lista de corridas) e save do começo (reinício)
  const mudancas = new Map();           // perfil -> { corridas: Map, patro: Map, reinicio }
  const doPerfil = () => {
    const p = perfilDe(aberto);
    if (!mudancas.has(p)) mudancas.set(p, { corridas: new Map(), patro: new Map(), reinicio: null });
    return mudancas.get(p);
  };
  document.addEventListener('saveaberto', e => {
    const novo = e.detail;
    if (!novo) { aberto = null; mudancas.clear(); return; }
    aberto = novo.slice();
  });

  const baixar = async url => new Uint8Array(await (await fetch(url)).arrayBuffer());

  const eventos = d => {
    const lista = new Map();
    const n = Math.min(MAXIMO, ler32(d, QUANTOS));
    for (let i = 0; i < n; i++) lista.set(ler32(d, EVENTOS + i * 8), EVENTOS + i * 8);
    return lista;
  };

  // ---------- aplicação no save baixado ----------
  function marcarCorrida(d, codigo, vencida) {
    const corrida = porHash.get(codigo);
    let pos = eventos(d).get(codigo);
    if (pos === undefined) {
      if (!vencida) return true;
      const n = ler32(d, QUANTOS);
      if (n >= MAXIMO) return false;
      pos = EVENTOS + n * 8;
      d.fill(0, pos, pos + 8);
      por32(d, pos, codigo);
      por32(d, QUANTOS, n + 1);
    }
    if (vencida) { d[pos + 4] = 1; d[pos + 6] = 1; } else d[pos + 6] = 0;
    // lista de resultados da etapa: URL (4), patrocinador (10) ou comuns (35)
    const base = ETAPAS + corrida.etapa * TAM_ETAPA;
    const [ini, max] = corrida.tipo === 'URL' ? [0x8c, 4] : corrida.patro ? [0x9c, 10] : [0, 35];
    const casas = [...Array(max).keys()].map(i => base + ini + i * 4);
    const ja = casas.find(p => ler32(d, p) === codigo);
    if (vencida && ja === undefined) {
      const livre = casas.find(p => !ler32(d, p));
      if (livre !== undefined) por32(d, livre, codigo);
    } else if (!vencida && ja !== undefined) {
      const resto = casas.map(p => ler32(d, p)).filter(v => v && v !== codigo);
      casas.forEach((p, i) => por32(d, p, resto[i] || 0));
    }
    return true;
  }

  function reiniciar(d, manterDinheiro) {
    const dinheiro = ler32(d, DINHEIRO);
    const carroAtual = d.slice(0xad7f, 0xad83);
    d.set(inicio.subarray(ETAPAS, 0xc390), ETAPAS);
    d.set(carroAtual, 0xad7f);
    if (manterDinheiro) por32(d, DINHEIRO, dinheiro);
  }

  const descrever = m => {
    const t = [];
    if (m.reinicio) t.push(m.reinicio.manterDinheiro ? 'Carreira reiniciada (mantendo o dinheiro)' : 'Carreira reiniciada');
    const v = [...m.corridas.values()].filter(Boolean).length;
    if (v) t.push(`${v} corrida(s) marcada(s) como vencida(s)`);
    if (m.corridas.size - v) t.push(`${m.corridas.size - v} corrida(s) desmarcada(s)`);
    for (const [etapa, nome] of m.patro) t.push(`Patrocinador da etapa ${etapa}: ${marca(nome)}`);
    return t;
  };
  const temAlgo = m => m && (m.reinicio || m.corridas.size || m.patro.size);

  (window.ajustesNoDownload ||= []).push({
    titulo: 'Carreira',
    temAjuste: () => [...mudancas.values()].some(temAlgo),
    resumo: () => [...mudancas].flatMap(([p, m]) => descrever(m).map(t => `${p} · ${t}`)),
    aplicar(save) {
      const m = mudancas.get(perfilDe(save));
      if (!temAlgo(m)) return { save, feito: [], aviso: [] };
      const d = save.slice(), aviso = [];
      if (m.reinicio) reiniciar(d, m.reinicio.manterDinheiro);
      for (const [codigo, vencida] of m.corridas) if (!marcarCorrida(d, codigo, vencida)) aviso.push('a lista de eventos do save está cheia');
      for (const [etapa, nome] of m.patro) por32(d, ETAPAS + etapa * TAM_ETAPA + 0xe8, hash(nome));
      return { save: d, feito: descrever(m), aviso };
    },
  });

  // ---------- janelas ----------
  const corridas = janela('janelaCorridas', 'Corridas vencidas');
  async function abrirCorridas() {
    if (!aberto) return avisar('Abra um save primeiro.', true);
    referencia ||= await baixar('assets/JANE');
    const m = doPerfil();
    const noSave = eventos(aberto);
    const codigos = new Set([...noSave.keys(), ...eventos(referencia).keys()].filter(c => porHash.has(c)));
    const atual = ler32(aberto, ETAPA_ATUAL);
    const nos = [el('p', 'janela-nota', 'Marque o que está vencido. Só as corridas da etapa atual voltam a aparecer no mapa ao desmarcar. Vale no próximo download.')];
    for (let etapa = 1; etapa <= 5; etapa++) {
      const itens = [...codigos].map(c => [c, porHash.get(c)]).filter(([, c]) => c.etapa === etapa)
        .sort((a, b) => a[1].tipo.localeCompare(b[1].tipo) || a[1].n - b[1].n);
      if (!itens.length) continue;
      const bloco = el('details', 'etapa-corridas');
      bloco.open = etapa === Math.min(atual, 5);
      const titulo = el('summary', '', `Etapa ${etapa}`);
      const conta = el('small');
      titulo.append(conta);
      const grade = el('div', 'corrida-grade');
      const caixas = [];
      const contar = () => { conta.textContent = `${caixas.filter(c => c.checked).length} / ${caixas.length}`; };
      for (const [codigo, c] of itens) {
        const original = noSave.has(codigo) && aberto[noSave.get(codigo) + 6] === 1;
        const rotulo = el('label');
        const caixa = el('input');
        caixa.type = 'checkbox';
        caixa.checked = m.corridas.has(codigo) ? m.corridas.get(codigo) : original;
        caixa.addEventListener('change', () => {
          if (caixa.checked === original) m.corridas.delete(codigo);
          else m.corridas.set(codigo, caixa.checked);
          contar();
        });
        caixas.push(caixa);
        const nome = el('span');
        nome.append(el('span', '', TIPOS[c.tipo]), el('b', '', ' ' + c.n));
        if (c.patro) nome.append(el('em', '', 'patrocínio'));
        if (c.dificil) nome.append(el('em', '', 'difícil'));
        rotulo.append(caixa, nome);
        grade.append(rotulo);
      }
      contar();
      const todas = valor => () => caixas.forEach(c => { if (c.checked !== valor) c.click(); });
      const acoes = el('div', 'janela-acoes');
      acoes.append(botao('Marcar todas', todas(true), 'btn btn-ghost btn-sm'), botao('Desmarcar todas', todas(false), 'btn btn-ghost btn-sm'));
      bloco.append(titulo, acoes, grade);
      nos.push(bloco);
    }
    corridas.corpo.replaceChildren(...nos);
    corridas.showModal();
  }

  const patro = janela('janelaPatro', 'Patrocinadores');
  function abrirPatro() {
    if (!aberto) return avisar('Abra um save primeiro.', true);
    const m = doPerfil();
    const nos = [el('p', 'janela-nota', 'Troca a marca de um contrato já assinado. Recurso novo: guarde o save original.')];
    for (let etapa = 2; etapa <= 5; etapa++) {
      const codigo = ler32(aberto, ETAPAS + etapa * TAM_ETAPA + 0xe8);
      if (!codigo) continue;
      const atual = PATROCINADORES.find(p => hash(p) === codigo);
      const linha = el('label', 'v-campo');
      const sel = el('select');
      if (!atual) sel.add(new Option('Manter como está', ''));
      for (const p of PATROCINADORES) sel.add(new Option(marca(p), p));
      sel.value = m.patro.get(etapa) || atual || '';
      sel.addEventListener('change', () => {
        if (!sel.value || sel.value === atual) m.patro.delete(etapa);
        else m.patro.set(etapa, sel.value);
      });
      sel.setAttribute('data-nao-traduzir', '');
      linha.append(el('span', '', `Etapa ${etapa}`), sel);
      nos.push(linha);
    }
    if (nos.length === 1) nos.push(el('p', 'janela-nota', 'Este save ainda não assinou com nenhum patrocinador.'));
    patro.corpo.replaceChildren(...nos);
    patro.showModal();
  }

  const reinicio = janela('janelaReinicio', 'Reiniciar a carreira');
  async function abrirReinicio() {
    if (!aberto) return avisar('Abra um save primeiro.', true);
    inicio ||= await baixar('assets/DEMO');
    const m = doPerfil();
    const manter = el('input');
    manter.type = 'checkbox';
    manter.checked = m.reinicio?.manterDinheiro ?? true;
    const rotulo = el('label', 'dino-linha');
    rotulo.append(manter, el('span', '', 'Manter meu dinheiro'));
    const acoes = el('div', 'janela-acoes');
    if (m.reinicio) acoes.append(botao('Cancelar o reinício', () => { m.reinicio = null; reinicio.close(); avisar('Reinício cancelado.'); }, 'btn btn-ghost btn-sm'));
    acoes.append(botao('Reiniciar no próximo download', () => {
      m.reinicio = { manterDinheiro: manter.checked };
      reinicio.close();
      avisar('A carreira será reiniciada no próximo download.');
    }, 'btn btn-primary btn-sm'));
    reinicio.corpo.replaceChildren(
      el('p', 'janela-nota', 'Corridas, etapas, lojas e mensagens voltam ao começo. Seus carros, vagas e o nome continuam. Recurso novo: guarde o save original.'),
      rotulo, acoes);
    reinicio.showModal();
  }

  // ---------- cartão na aba Desbloqueios ----------
  const cartao = el('div', 'card');
  cartao.innerHTML = '<div class="card-header"><div class="header-title-row"><h2>Editar a carreira</h2></div></div><div class="card-body"><p class="panel-intro">Vale a partir do próximo download.</p></div>';
  const fila = el('div', 'janela-acoes carreira-botoes');
  fila.append(botao('Corridas vencidas', abrirCorridas), botao('Patrocinadores', abrirPatro), botao('Reiniciar a carreira', abrirReinicio));
  cartao.querySelector('.card-body').append(fila);
  document.getElementById('panelUnlocks').append(cartao);
})();
