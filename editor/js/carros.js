// Garagem: ler e gravar um carro, duplicar, trazer de outro save, barras e comparação.
// A gravação usa o "Importar .json" do próprio editor, então o Desfazer continua valendo.
(() => {
  const lista = document.getElementById('garageSlotsContainer');
  const J = window.janelas;
  const P = window.plataformas;
  if (!lista || !J || !P) return;
  const { janela, el, botao, avisar, barra } = J;

  const BASE = 0x5870, PASSO = 0x7f2;
  const BLOCOS = [[0, 0x2c0], [0x2e8, 36], [0x310, 68], [0x354, 205], [0x586, 9]];

  const hash = s => { let v = 0xffffffff; for (let i = 0; i < s.length; i++) v = (Math.imul(v, 33) + s.charCodeAt(i)) >>> 0; return v; };

  // [código no jogo, nome, velocidade, aceleração, dirigibilidade] — notas aproximadas, só para comparar.
  const MODELOS = [
    ['PEUGOT106', 'Peugeot 106', 35, 36, 60], ['CORSA', 'Vauxhall Corsa', 37, 38, 59], ['PEUGOT', 'Peugeot 206', 42, 42, 62],
    ['FOCUS', 'Ford Focus ZX3', 45, 44, 62], ['CIVIC', 'Honda Civic Si', 46, 46, 61], ['COROLLA', 'Toyota Corolla AE86', 40, 42, 66],
    ['SENTRA', 'Nissan Sentra SE-R', 47, 47, 55], ['GOLF', 'Volkswagen Golf GTI', 48, 48, 60], ['A3', 'Audi A3', 52, 50, 64],
    ['MIATA', 'Mazda Miata MX-5', 45, 48, 72], ['TIBURON', 'Hyundai Tiburon GT', 52, 50, 59], ['CELICA', 'Toyota Celica GT-S', 54, 53, 65],
    ['RSX', 'Acura RSX', 55, 55, 66], ['240SX', 'Nissan 240SX', 50, 50, 68], ['ECLIPSE', 'Mitsubishi Eclipse', 57, 56, 58],
    ['IS300', 'Lexus IS300', 59, 56, 62], ['TT', 'Audi TT', 62, 58, 66], ['RX8', 'Mazda RX-8', 63, 60, 74],
    ['G35', 'Infiniti G35', 66, 63, 66], ['MUSTANGGT', 'Ford Mustang GT', 66, 64, 52], ['350Z', 'Nissan 350Z', 69, 66, 71],
    ['IMPREZAWRX', 'Subaru Impreza WRX STi', 65, 76, 74], ['LANCEREVO8', 'Mitsubishi Lancer Evolution VIII', 65, 75, 75],
    ['GTO', 'Pontiac GTO', 75, 70, 56], ['3000GT', 'Mitsubishi 3000GT', 76, 68, 60], ['RX7', 'Mazda RX-7', 74, 72, 76],
    ['SUPRA', 'Toyota Supra', 80, 72, 66], ['SKYLINE', 'Nissan Skyline R34 GT-R', 78, 77, 76],
    ['HUMMER', 'Hummer H2', 45, 34, 30], ['ESCALADE', 'Cadillac Escalade', 50, 38, 32], ['NAVIGATOR', 'Lincoln Navigator', 47, 36, 31],
  ].map(([codigo, nome, v, a, d]) => ({ codigo, nome, notas: [v, a, d], tipo: hash(codigo) }));
  const porTipo = new Map(MODELOS.map(m => [m.tipo, m]));
  const porNome = nome => {
    const chave = window.carModel?.(nome);
    return MODELOS.find(m => window.carModel?.(m.nome) === chave && chave) || null;
  };

  // ---------- leitura e gravação ----------
  const cartoes = () => [...lista.querySelectorAll('.slot-card')];
  const numero = c => c.querySelector('.slot-num')?.textContent.replace(/\D/g, '') || '';
  const nomeDe = c => {
    const t = c.querySelector('.slot-car-name')?.cloneNode(true);
    if (!t) return '';
    t.querySelector('.link-video')?.remove();
    return t.textContent.trim();
  };
  const ocupado = c => c.matches('.status-in_use');

  function exportar(cartao) {
    const b = cartao.querySelector('.btn-slot-export');
    if (!b || b.disabled) return Promise.resolve(null);
    const avisos = document.getElementById('toastContainer');
    const antes = new Set(avisos.children);
    const criarUrl = URL.createObjectURL, clicar = HTMLAnchorElement.prototype.click;
    let arquivo = null;
    URL.createObjectURL = blob => { arquivo = blob; return 'about:blank'; };
    HTMLAnchorElement.prototype.click = () => {};
    try { b.click(); } finally { URL.createObjectURL = criarUrl; HTMLAnchorElement.prototype.click = clicar; }
    for (const a of [...avisos.children]) if (!antes.has(a)) a.remove();
    return arquivo ? arquivo.text().then(JSON.parse) : Promise.resolve(null);
  }

  function gravar(cartao, json) {
    const entrada = document.getElementById('jsonPatchInput');
    const avisos = document.getElementById('toastContainer');
    const antes = new Set(avisos.children);
    const clicar = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () { if (this !== entrada) clicar.call(this); };
    try { cartao.querySelector('.btn-slot-import').click(); } finally { HTMLInputElement.prototype.click = clicar; }
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(json)], 'carro.json'));
    entrada.files = dt.files;
    return new Promise(certo => {
      const pronto = ok => {
        clearTimeout(limite);
        obs.disconnect();
        certo(ok);
      };
      const obs = new MutationObserver(() => {
        const novo = [...avisos.children].find(a => !antes.has(a));
        if (!novo) return;
        const ok = !novo.className.includes('error');
        if (ok) novo.remove();
        pronto(ok);
      });
      const limite = setTimeout(() => pronto(true), 1500);
      obs.observe(avisos, { childList: true });
      entrada.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  // Os blocos do .json usam as posições da vaga 1.
  const blocoDe = (json, rel) => json.blocks.find(b => {
    const ini = b.off - BASE;
    return rel >= ini && rel < ini + b.hex.split(' ').length;
  });
  function lerBytes(json, rel, n) {
    const b = blocoDe(json, rel);
    return b.hex.split(' ').slice(rel - (b.off - BASE), rel - (b.off - BASE) + n).map(h => parseInt(h, 16));
  }
  function porBytes(json, rel, valores) {
    const b = blocoDe(json, rel);
    const h = b.hex.split(' ');
    valores.forEach((v, i) => { h[rel - (b.off - BASE) + i] = v.toString(16).toUpperCase().padStart(2, '0'); });
    b.hex = h.join(' ');
  }
  const ler32 = (json, rel) => { const [a, b, c, d] = lerBytes(json, rel, 4); return (a | (b << 8) | (c << 16) | (d << 24)) >>> 0; };
  const por32 = (json, rel, v) => porBytes(json, rel, [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]);

  /** Monta o .json de um carro a partir dos bytes de um save. */
  function deRegistro(d, base, nome, perfil) {
    const tipo = new DataView(d.buffer, d.byteOffset).getUint32(base + 0x14, true);
    return {
      format: 'nfsu2-car-patch', format_version: 2, car_name: nome.replace(/\W+/g, '_'),
      car_type_id: '0x' + tipo.toString(16).toUpperCase().padStart(8, '0'), exported_from_slot: 1, source_profile: perfil,
      blocks: BLOCOS.map(([rel, n]) => ({ off: BASE + rel, hex: [...d.subarray(base + rel, base + rel + n)].map(v => v.toString(16).toUpperCase().padStart(2, '0')).join(' ') })),
    };
  }

  // ---------- confirmação mostrando o antes e o depois ----------
  const troca = janela('janelaTroca', 'Confirmar troca');
  function foto(nome) {
    const f = el('figure', 'troca-carro');
    const url = nome && window.carPhotos?.(nome);
    if (url) {
      const img = el('img');
      img.src = url;
      img.alt = '';
      f.append(img);
    } else f.append(el('div', 'sem-foto', 'Sem foto'));
    f.append(el('figcaption', '', nome || 'Vaga vazia'));
    return f;
  }
  function confirmar(antigo, novo, nota) {
    return new Promise(certo => {
      const par = el('div', 'troca-par');
      par.append(foto(antigo), el('span', 'troca-seta', '→'), foto(novo));
      let resposta = false;
      const acoes = el('div', 'janela-acoes');
      acoes.append(botao('Cancelar', () => troca.close(), 'btn btn-ghost btn-sm'),
        botao('Confirmar', () => { resposta = true; troca.close(); }, 'btn btn-primary btn-sm'));
      troca.corpo.replaceChildren(par, el('p', 'janela-nota', nota), acoes);
      troca.addEventListener('close', () => certo(resposta), { once: true });
      troca.showModal();
    });
  }

  async function colocar(destino, json, nomeNovo) {
    const antigo = ocupado(destino) ? nomeDe(destino) : '';
    const vaga = numero(destino);
    if (!await confirmar(antigo, nomeNovo, antigo ? `Substitui ${antigo} na vaga ${vaga}.` : `O carro ocupará a vaga ${vaga}.`)) return false;
    const atual = cartoes().find(c => numero(c) === vaga);
    const ok = atual && await gravar(atual, json);
    if (ok) avisar(`Carro colocado na vaga ${vaga}.`);
    return ok;
  }

  // ---------- duplicar ----------
  const copia = janela('janelaDuplicar', 'Duplicar carro');
  async function duplicar(cartao) {
    const json = await exportar(cartao);
    if (!json) return;
    const nome = nomeDe(cartao);
    const ul = el('ul', 'janela-lista');
    for (const c of cartoes()) {
      if (numero(c) === numero(cartao)) continue;
      const li = el('li');
      const info = el('div');
      info.append(el('strong', '', `Vaga ${numero(c)}`), el('small', '', nomeDe(c)));
      li.append(info, botao('Copiar para cá', async () => { copia.close(); await colocar(c, json, nome); }));
      ul.append(li);
    }
    copia.corpo.replaceChildren(el('p', 'janela-nota', nome), ul);
    copia.showModal();
  }

  // ---------- trazer carros de outro save ----------
  const faixa = el('section', 'outro-save');
  faixa.hidden = true;
  lista.before(faixa);
  const arquivo = el('input');
  arquivo.type = 'file';
  arquivo.hidden = true;
  document.body.append(arquivo);
  let trazidos = [];

  async function carrosDoArquivo(a) {
    const d = new Uint8Array(await a.arrayBuffer());
    const achado = await P.identificar(d, a.name);
    if (achado?.erro) throw new Error(achado.erro);
    let itens;
    if (achado?.virtual) itens = [{ nome: achado.perfil || a.name, dados: achado.virtual }];
    else if (d[0] === 0x50 && d[1] === 0x4b) itens = await P.abrirZip(d);
    else itens = [{ nome: a.name, dados: d }];
    const carros = [];
    for (const { nome, dados } of itens) {
      const carreira = dados.length === P.PC_TAM;
      const extra = String.fromCharCode(...dados.subarray(0, 4)) === 'N2GA';
      if (!carreira && !extra) continue;
      const v = new DataView(dados.buffer, dados.byteOffset, dados.byteLength);
      const partes = nome.split('/');
      const perfil = carreira ? partes.at(-1) : partes.at(-2) || 'GARAGE.DAT';
      for (let base = carreira ? BASE : 0x28, k = 0; base + 0x590 <= dados.length && (!carreira || k < 5); base += PASSO, k++) {
        const tipo = v.getUint32(base + 0x14, true);
        if (!tipo) continue;
        const nomeCarro = porTipo.get(tipo)?.nome || 'Carro de mod';
        carros.push({ nome: nomeCarro, perfil, json: deRegistro(dados, base, nomeCarro, perfil) });
      }
    }
    return carros;
  }

  function mostrarTrazidos() {
    faixa.hidden = false;
    const topo = el('header');
    topo.append(el('strong', '', 'Carros do outro save'), el('small', '', 'Arraste até uma vaga ou escolha na lista.'),
      botao('Fechar', () => { faixa.hidden = true; }, 'btn btn-ghost btn-sm'));
    const fila = el('div', 'outro-fila');
    trazidos.forEach((c, i) => {
      const item = el('div', 'outro-carro');
      item.draggable = true;
      item.addEventListener('dragstart', e => e.dataTransfer.setData('application/x-carro', String(i)));
      const url = window.carPhotos?.(c.nome);
      if (url) {
        const img = el('img');
        img.src = url;
        img.alt = '';
        img.draggable = false;
        item.append(img);
      }
      const escolha = el('select');
      escolha.add(new Option('Colocar na vaga…', ''));
      for (const cartao of cartoes()) escolha.add(new Option('Vaga ' + numero(cartao), numero(cartao)));
      escolha.addEventListener('change', async () => {
        const destino = cartoes().find(x => numero(x) === escolha.value);
        escolha.value = '';
        if (destino) await colocar(destino, c.json, c.nome);
      });
      item.append(el('strong', '', c.nome), el('small', '', c.perfil), escolha);
      fila.append(item);
    });
    faixa.replaceChildren(topo, fila);
  }
  arquivo.addEventListener('change', async () => {
    const a = arquivo.files[0];
    arquivo.value = '';
    if (!a) return;
    try {
      trazidos = await carrosDoArquivo(a);
      if (!trazidos.length) return avisar('Não achei carros nesse arquivo.', true);
      document.querySelector('.studio-nav [data-view="garage"]').click();
      mostrarTrazidos();
      faixa.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (erro) {
      avisar('Não consegui abrir este arquivo: ' + erro.message, true);
    }
  });
  const aberto = () => !document.getElementById('dashboardMain').classList.contains('is-disabled');
  const eCarro = e => e.dataTransfer.types.includes('application/x-carro');
  lista.addEventListener('dragover', e => {
    const destino = e.target.closest('.slot-card');
    if (!destino || !eCarro(e)) return;
    e.preventDefault();
    destino.classList.add('soltar-aqui');
  });
  lista.addEventListener('dragleave', e => { if (eCarro(e)) e.target.closest('.slot-card')?.classList.remove('soltar-aqui'); });
  lista.addEventListener('drop', e => {
    const destino = e.target.closest('.slot-card');
    if (!destino || !eCarro(e)) return;
    e.preventDefault();
    destino.classList.remove('soltar-aqui');
    const c = trazidos[Number(e.dataTransfer.getData('application/x-carro'))];
    if (c) setTimeout(() => colocar(destino, c.json, c.nome), 0);
  });

  // ---------- barras e comparação ----------
  const NIVEIS = { stock: 0, street: 1, pro: 2, extreme: 3, custom: 1.5 };
  const ROTULOS = ['Velocidade', 'Aceleração', 'Dirigibilidade'];
  const notas = (modelo, nivel) => modelo.notas.map((n, i) => Math.min(100, Math.round(n + nivel * [6, 7, 5][i])));
  function barras(valores) {
    const d = el('div', 'barras');
    d.title = 'Estimativa para comparar os carros. Não são os números exatos do jogo.';
    valores.forEach((v, i) => {
      const linha = el('div');
      const trilho = el('i');
      trilho.style.setProperty('--v', v + '%');
      linha.append(el('span', '', ROTULOS[i]), trilho, el('b', '', String(v)));
      d.append(linha);
    });
    return d;
  }

  const comparacao = janela('janelaComparar', 'Comparar carros');
  function comparar() {
    const naGaragem = cartoes().filter(ocupado).map(c => ({
      rotulo: `Vaga ${numero(c)}: ${nomeDe(c)}`, nome: nomeDe(c), modelo: porNome(nomeDe(c)),
      nivel: NIVEIS[c.querySelector('.sel-slot-perf')?.value] || 0,
    })).filter(x => x.modelo);
    const todos = [...naGaragem, ...MODELOS.map(m => ({ rotulo: m.nome + ' (de fábrica)', nome: m.nome, modelo: m, nivel: 0 }))];
    const grade = el('div', 'comparar-grade');
    [0, Math.min(1, todos.length - 1)].forEach(inicial => {
      const coluna = el('div');
      const sel = el('select');
      todos.forEach((x, i) => sel.add(new Option(x.rotulo, i)));
      sel.value = inicial;
      const corpo = el('div');
      const desenhar = () => {
        const x = todos[sel.value];
        corpo.replaceChildren(foto(x.nome), barras(notas(x.modelo, x.nivel)));
      };
      sel.addEventListener('change', desenhar);
      desenhar();
      coluna.append(sel, corpo);
      grade.append(coluna);
    });
    comparacao.corpo.replaceChildren(grade, el('p', 'janela-nota', 'Estimativa para comparar os carros. Não são os números exatos do jogo.'));
    comparacao.showModal();
  }

  barra.append(
    botao('Carros de outro save', () => (aberto() ? arquivo.click() : avisar('Abra um save primeiro.', true))),
    botao('Comparar carros', comparar));

  // ---------- botões em cada carro ----------
  function decorar() {
    for (const c of cartoes()) {
      if (!ocupado(c) || c.querySelector('.barras')) continue;
      const modelo = porNome(nomeDe(c));
      const nivel = NIVEIS[c.querySelector('.sel-slot-perf')?.value] || 0;
      if (modelo) c.querySelector('.slot-top-row')?.after(barras(notas(modelo, nivel)));
      const acoes = el('div', 'carro-extras');
      acoes.append(
        botao('Visual', () => window.visual?.abrir(c)),
        botao('Duplicar', () => duplicar(c)));
      c.querySelector('.slot-controls-row')?.after(acoes);
    }
  }
  new MutationObserver(decorar).observe(lista, { childList: true });
  decorar();

  window.carros = { hash, MODELOS, porTipo, cartoes, numero, nomeDe, exportar, gravar, lerBytes, porBytes, ler32, por32, confirmar };
})();
