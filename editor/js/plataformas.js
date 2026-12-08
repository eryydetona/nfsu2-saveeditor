// Saves de outras plataformas (PlayStation 2, GameCube e Xbox).
//
// O editor original só entende o save de PC. Aqui o save do console é aberto, convertido
// para o formato de PC na memória e, na hora de baixar, só os bytes que você alterou são
// levados de volta para o arquivo original, com os códigos de verificação refeitos.
//
// Diferenças levantadas comparando saves reais:
//   PS2      : cada vaga tem 6 bytes a mais, cada etapa 3, e alguns campos de 1 byte viram 4.
//   GameCube : igual ao PS2, com os números em ordem invertida e sem um bloco de 0x1938 bytes.
//   Xbox     : igual ao PC, mas o arquivo é assinado pelo console (só dá para visualizar).
(() => {
  const PC_TAM = 0xd6b6;
  const GC_CORTE = 0x8048, GC_FALTA = 0x1938;

  // ---------- utilidades ----------
  const texto = (d, i, n) => String.fromCharCode(...d.subarray(i, i + n)).replace(/\0.*$/s, '');
  const comeca = (d, s, i = 0) => [...s].every((c, k) => d[i + k] === c.charCodeAt(0));
  const procurar = (d, s, de = 0) => {
    for (let i = de; i <= d.length - s.length; i++) if (comeca(d, s, i)) return i;
    return -1;
  };
  const ler32 = (d, i, grande) => new DataView(d.buffer, d.byteOffset).getUint32(i, !grande);
  const por32 = (d, i, v, grande) => new DataView(d.buffer, d.byteOffset).setUint32(i, v >>> 0, !grande);

  // CRC usado pela EA no cabeçalho "MC02" (igual em PC, PS2 e GameCube).
  const TAB = Array.from({ length: 256 }, (_, i) => {
    let c = i << 24;
    for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04c11db7 : c << 1;
    return c >>> 0;
  });
  function crcEA(d) {
    let c = ~ler32(d, 0, true) >>> 0;
    for (let i = 4; i < d.length; i++) c = (((c << 8) | d[i]) ^ TAB[c >>> 24]) >>> 0;
    return ~c >>> 0;
  }
  function assinar(save, grande) {
    const corpo = ler32(save, 12, grande);
    por32(save, 0x10, crcEA(save.subarray(0x1c, 0x24)), grande);
    por32(save, 0x14, crcEA(save.subarray(0x24, 0x24 + corpo)), grande);
    por32(save, 0x18, crcEA(save.subarray(0, 0x18)), grande);
    return save;
  }

  // ---------- posição de cada byte do PC dentro do save de PS2 ----------
  // Devolve -1 quando não há correspondência conhecida.
  function pcParaPs2(p) {
    if (p < 0x24) return -1;
    if (p < 0x5870) return p;
    if (p < 0x802a) {                                   // 5 vagas da garagem
      const vaga = Math.floor((p - 0x5870) / 0x7f2), r = (p - 0x5870) % 0x7f2;
      const base = 0x5870 + vaga * 0x7f8;
      if (r < 0x428) return base + r;
      if (r === 0x428) return base + 0x428;             // vaga bloqueada
      if (r === 0x429) return base + 0x42c;             // vaga comprada
      return base + r + 6;
    }
    if (p < 0x9962) return p + 30;
    if (p < 0xa16a) {                                   // 8 etapas da carreira
      const e = Math.floor((p - 0x9962) / 0x101), r = (p - 0x9962) % 0x101;
      return 0x9980 + e * 0x104 + (r <= 0xfc ? r : r + 3);
    }
    if (p < 0xa16e) return 0xa1a0 + (p - 0xa16a);       // dinheiro
    if (p === 0xa16e) return 0xa1a4;
    if (p < 0xa173) return 0xa1a8 + (p - 0xa16f);
    if (p === 0xa173) return 0xa1ac;
    if (p === 0xa174) return 0xa1b0;
    if (p < 0xa17d) return 0xa1b4 + (p - 0xa175);       // etapa atual e quantidade de eventos
    if (p < 0xad7d) return p + 63;                      // eventos
    if (p === 0xad7d) return 0xadbc;
    if (p === 0xad7e) return 0xadc0;
    if (p < 0xad83) return 0xadc4 + (p - 0xad7f);
    if (p === 0xad83) return 0xadc8;
    if (p < 0xc390) return p + 72;                      // mapa e lojas escondidas
    if (p >= 0xd225 && p < 0xd245) return p + 389;      // nome do piloto
    return -1;
  }

  // ---------- GameCube <-> "PS2" (inverter os bytes é a própria volta) ----------
  function inverter(d, grandeParaPeq) {
    // d está nas posições do PS2 (com o bloco que falta preenchido com zeros)
    const s = d.slice();
    const manter = new Uint8Array(d.length);
    const marcar = (a, b) => manter.fill(1, Math.max(a, 0), Math.min(b, d.length));
    marcar(0, 4);
    for (let i = 0x24, n = 0; i < 0x5870; i++) {        // carros pré-montados: dinamômetro e peças são bytes
      n = d[i] === 0x64 ? n + 1 : 0;
      if (n === 100) marcar(i - 99 - 0x44, i - 99 + 205);
    }
    for (let v = 0; v < 5; v++) marcar(0x5870 + v * 0x7f8 + 0x310, 0x5870 + v * 0x7f8 + 0x428);
    for (let e = 0xa1bc; e < 0xadbc; e += 8) marcar(e + 4, e + 8);
    marcar(0xade2, 0xade2 + 0x3a);                      // lojas escondidas
    marcar(0xd3aa, 0xd3ca);                             // nome
    for (let i = 0; i + 3 < d.length; i += 4) {
      // as palavras de 4 bytes são alinhadas ao início do save
      if (manter[i] || manter[i + 3]) continue;
      s[i] = d[i + 3]; s[i + 1] = d[i + 2]; s[i + 2] = d[i + 1]; s[i + 3] = d[i];
    }
    return s;
  }
  function gcParaPs2(gc) {
    const d = new Uint8Array(gc.length + GC_FALTA);
    d.set(gc.subarray(0, GC_CORTE));
    d.set(gc.subarray(GC_CORTE), GC_CORTE + GC_FALTA);
    // o nome do piloto cai em posição não múltipla de 4: fica de fora da inversão
    return inverter(d, true);
  }
  function ps2ParaGc(d) {
    const s = inverter(d, false);
    const gc = new Uint8Array(s.length - GC_FALTA);
    gc.set(s.subarray(0, GC_CORTE));
    gc.set(s.subarray(GC_CORTE + GC_FALTA), GC_CORTE);
    return gc;
  }

  // ---------- save "de PC" montado a partir de qualquer plataforma ----------
  function montarPC(mapa, origem) {
    const v = new Uint8Array(PC_TAM);
    v.set([0x32, 0x30, 0x43, 0x4d]);
    por32(v, 4, PC_TAM); por32(v, 8, 8); por32(v, 12, PC_TAM - 0x24);
    por32(v, 0x1c, 0x10d); por32(v, 0x20, PC_TAM - 0x24);
    for (let p = 0x24; p < PC_TAM; p++) {
      const q = mapa(p);
      if (q >= 0 && q < origem.length) v[p] = origem[q];
    }
    return assinar(v, false);
  }
  const mapaXbox = p => {
    if (p < 0x24) return -1;
    if (p < 0xc390) return p + 48;                      // 48 bytes de assinatura a mais no cabeçalho
    if (p >= 0xd225 && p < 0xd245) return p - 60 + 48;
    return -1;
  };

  /** Leva para o save original apenas o que mudou entre o PC antes e depois da edição. */
  function devolver(mapa, original, antes, depois, proibido) {
    const novo = original.slice();
    const fora = [];
    for (let p = 0x24; p < PC_TAM; p++) {
      if (antes[p] === depois[p]) continue;
      const q = mapa(p);
      if (q < 0 || q >= novo.length || proibido?.(q)) fora.push(p);
      else novo[q] = depois[p];
    }
    return { novo, fora };
  }

  // ---------- ZIP ----------
  const CRCZ = Array.from({ length: 256 }, (_, i) => {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  function crc32(d) {
    let c = 0xffffffff;
    for (let i = 0; i < d.length; i++) c = CRCZ[(c ^ d[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  async function abrirZip(d) {
    const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
    let fim = d.length - 22;
    while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
    if (fim < 0) throw new Error('arquivo .zip inválido');
    let o = v.getUint32(fim + 16, true);
    const itens = [];
    for (let n = v.getUint16(fim + 10, true); n > 0; n--) {
      const metodo = v.getUint16(o + 10, true), tam = v.getUint32(o + 20, true);
      const ln = v.getUint16(o + 28, true), le = v.getUint16(o + 30, true), lc = v.getUint16(o + 32, true);
      const local = v.getUint32(o + 42, true);
      const nome = new TextDecoder().decode(d.subarray(o + 46, o + 46 + ln));
      const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      let dados = d.slice(ini, ini + tam);
      if (metodo === 8) {
        const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        dados = new Uint8Array(await new Response(fluxo).arrayBuffer());
      } else if (metodo !== 0) {
        throw new Error('o .zip usa uma compressão não suportada; extraia e compacte de novo');
      }
      itens.push({ nome, dados });
      o += 46 + ln + le + lc;
    }
    return itens;
  }
  function fazerZip(itens) {
    const partes = [], central = [];
    let pos = 0;
    for (const { nome, dados } of itens) {
      const n = new TextEncoder().encode(nome), soma = crc32(dados);
      const cab = new Uint8Array(30 + n.length), c = new DataView(cab.buffer);
      c.setUint32(0, 0x04034b50, true); c.setUint16(4, 20, true); c.setUint16(6, 0x800, true); c.setUint16(12, 0x21, true);
      c.setUint32(14, soma, true); c.setUint32(18, dados.length, true); c.setUint32(22, dados.length, true);
      c.setUint16(26, n.length, true); cab.set(n, 30);
      const cd = new Uint8Array(46 + n.length), e = new DataView(cd.buffer);
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true);
      e.setUint16(14, 0x21, true); e.setUint32(16, soma, true); e.setUint32(20, dados.length, true);
      e.setUint32(24, dados.length, true); e.setUint16(28, n.length, true); e.setUint32(42, pos, true); cd.set(n, 46);
      partes.push(cab, dados); central.push(cd); pos += cab.length + dados.length;
    }
    const tam = central.reduce((s, x) => s + x.length, 0);
    const fim = new Uint8Array(22), f = new DataView(fim.buffer);
    f.setUint32(0, 0x06054b50, true); f.setUint16(8, itens.length, true); f.setUint16(10, itens.length, true);
    f.setUint32(12, tam, true); f.setUint32(16, pos, true);
    const todos = [...partes, ...central, fim];
    const junto = new Uint8Array(todos.reduce((s, x) => s + x.length, 0));
    let o = 0;
    for (const p of todos) { junto.set(p, o); o += p.length; }
    return junto;
  }
  // ---------- LZARI (usado nos arquivos .max) ----------
  const N = 4096, F = 60, LIMIAR = 2, NC = 256 - LIMIAR + F;
  const Q1 = 1 << 15, Q2 = 2 * Q1, Q3 = 3 * Q1, Q4 = 4 * Q1;
  function modelo() {
    const paraSim = new Int32Array(NC), paraChar = new Int32Array(NC + 1);
    const freq = new Int32Array(NC + 1), acum = new Int32Array(NC + 1), posAcum = new Int32Array(N + 1);
    for (let s = NC; s >= 1; s--) {
      paraSim[s - 1] = s; paraChar[s] = s - 1; freq[s] = 1; acum[s - 1] = acum[s] + 1;
    }
    for (let i = N; i >= 1; i--) posAcum[i - 1] = posAcum[i] + Math.floor(10000 / (i + 200));
    function atualizar(s) {
      if (acum[0] >= Q1 - 1) {
        let c = 0;
        for (let i = NC; i > 0; i--) { acum[i] = c; c += (freq[i] = (freq[i] + 1) >> 1); }
        acum[0] = c;
      }
      let i = s;
      while (freq[i] === freq[i - 1]) i--;
      if (i < s) {
        const a = paraChar[i], b = paraChar[s];
        paraChar[i] = b; paraChar[s] = a; paraSim[a] = s; paraSim[b] = i;
      }
      freq[i]++;
      while (--i >= 0) acum[i]++;
    }
    return { paraSim, paraChar, acum, posAcum, atualizar };
  }
  function descomprimir(ent, tamanho) {
    const m = modelo(), saida = new Uint8Array(tamanho), anel = new Uint8Array(N).fill(0x20);
    let bit = 0, baixo = 0, alto = Q4, valor = 0, r = N - F, n = 0;
    const proximo = () => {
      const b = bit >> 3 < ent.length ? (ent[bit >> 3] >> (7 - (bit & 7))) & 1 : 0;
      bit++;
      return b;
    };
    for (let i = 0; i < 17; i++) valor = 2 * valor + proximo();
    const normalizar = () => {
      for (;;) {
        if (baixo >= Q2) { valor -= Q2; baixo -= Q2; alto -= Q2; }
        else if (baixo >= Q1 && alto <= Q3) { valor -= Q1; baixo -= Q1; alto -= Q1; }
        else if (alto > Q2) return;
        baixo += baixo; alto += alto; valor = 2 * valor + proximo();
      }
    };
    const buscar = (tab, fim, x) => {
      let i = 1, j = fim;
      while (i < j) { const k = (i + j) >> 1; if (tab[k] > x) i = k + 1; else j = k; }
      return i;
    };
    const por = c => { saida[n++] = c; anel[r] = c; r = (r + 1) & (N - 1); };
    while (n < tamanho) {
      let faixa = alto - baixo;
      const s = buscar(m.acum, NC, Math.floor(((valor - baixo + 1) * m.acum[0] - 1) / faixa));
      alto = baixo + Math.floor(faixa * m.acum[s - 1] / m.acum[0]);
      baixo += Math.floor(faixa * m.acum[s] / m.acum[0]);
      normalizar();
      const c = m.paraChar[s];
      m.atualizar(s);
      if (c < 256) { por(c); continue; }
      faixa = alto - baixo;
      const p = buscar(m.posAcum, N, Math.floor(((valor - baixo + 1) * m.posAcum[0] - 1) / faixa)) - 1;
      alto = baixo + Math.floor(faixa * m.posAcum[p] / m.posAcum[0]);
      baixo += Math.floor(faixa * m.posAcum[p + 1] / m.posAcum[0]);
      normalizar();
      const de = (r - p - 1) & (N - 1);
      for (let k = 0; k < c - 255 + LIMIAR && n < tamanho; k++) por(anel[(de + k) & (N - 1)]);
    }
    return saida;
  }
  // Grava só "letras soltas" (sem repetições): o arquivo fica maior, mas é um LZARI válido.
  function comprimir(dados) {
    const m = modelo(), saida = [];
    let baixo = 0, alto = Q4, pendentes = 0, byte = 0, bits = 0;
    const gravar = b => {
      byte = (byte << 1) | b;
      if (++bits === 8) { saida.push(byte); byte = 0; bits = 0; }
    };
    const emitir = b => { gravar(b); for (; pendentes > 0; pendentes--) gravar(b ^ 1); };
    for (const c of dados) {
      const s = m.paraSim[c], faixa = alto - baixo;
      alto = baixo + Math.floor(faixa * m.acum[s - 1] / m.acum[0]);
      baixo += Math.floor(faixa * m.acum[s] / m.acum[0]);
      for (;;) {
        if (alto <= Q2) emitir(0);
        else if (baixo >= Q2) { emitir(1); baixo -= Q2; alto -= Q2; }
        else if (baixo >= Q1 && alto <= Q3) { pendentes++; baixo -= Q1; alto -= Q1; }
        else break;
        baixo += baixo; alto += alto;
      }
      m.atualizar(s);
    }
    pendentes++;
    emitir(baixo < Q1 ? 0 : 1);
    while (bits) gravar(0);
    return Uint8Array.from(saida);
  }
  function abrirMax(d) {
    const comp = ler32(d, 0x50), tam = ler32(d, 0x58);
    const conteudo = descomprimir(d.subarray(0x5c, 0x5c + comp - 4), tam);
    return conteudo;
  }
  function fazerMax(original, conteudo) {
    const comp = comprimir(conteudo);
    const d = new Uint8Array(0x5c + comp.length);
    d.set(original.subarray(0, 0x5c));
    por32(d, 0x50, comp.length + 4);
    por32(d, 0x58, conteudo.length);
    d.set(comp, 0x5c);
    por32(d, 0x0c, 0);
    por32(d, 0x0c, crc32(d));
    return d;
  }

  // ---------- identificação ----------
  const ehPs2 = (d, i) => i >= 0 && ler32(d, i + 4) === 54278 && i + 54278 <= d.length;
  const ehXbox = d => comeca(d, '20CM') && d.length === 53868;
  const trocar = (cont, i, novo) => { const c = cont.slice(); c.set(novo, i); return c; };

  function ps2(bruto, formato, nomeSaida, remontar, aviso) {
    return {
      plataforma: 'PlayStation 2', formato, aviso,
      perfil: texto(bruto, 0xd3aa, 16),
      mapa: pcParaPs2, tamanho: bruto.length,
      virtual: montarPC(pcParaPs2, bruto),
      exportar(antes, depois) {
        const { novo, fora } = devolver(pcParaPs2, bruto, antes, depois);
        return { fora, nome: nomeSaida, bytes: fora.length ? null : remontar(assinar(novo, false)) };
      },
    };
  }
  function gamecube(arq, nomeArq) {
    const ini = 0x40 + 0x2050;
    const gc = arq.slice(ini);
    if (!comeca(gc, 'MC02')) return { erro: 'Este .gci não é um save do NFS Underground 2.' };
    const le = gcParaPs2(gc);
    const falta = q => q >= GC_CORTE && q < GC_CORTE + GC_FALTA;
    return {
      plataforma: 'GameCube', formato: '.gci (' + ({ E: 'EUA', P: 'Europa', D: 'Alemanha', F: 'França' }[String.fromCharCode(arq[3])] || 'outra região') + ')',
      perfil: texto(arq, 8, 32).replace(/^NFSU2/, ''),
      mapa: p => { const q = pcParaPs2(p); return falta(q) ? -1 : q; }, tamanho: le.length,
      virtual: montarPC(p => { const q = pcParaPs2(p); return falta(q) ? -1 : q; }, le),
      exportar(antes, depois) {
        const { novo, fora } = devolver(pcParaPs2, le, antes, depois, falta);
        if (fora.length) return { fora, nome: nomeArq, bytes: null };
        const saida = ps2ParaGc(novo);
        assinar(saida, true);
        return { fora, nome: nomeArq, bytes: trocar(arq, ini, saida) };
      },
    };
  }
  function xbox(bruto, formato) {
    return {
      plataforma: 'Xbox', formato, somenteVer: true,
      perfil: texto(bruto, 0xd225 - 60 + 48, 16),
      mapa: mapaXbox, tamanho: bruto.length,
      virtual: montarPC(mapaXbox, bruto),
    };
  }

  /**
   * Save de PC (jogo no computador ou no navegador) a partir de um save de console.
   * O que o console não tem em lugar conhecido (opções, recordes) vem de um modelo de PC.
   */
  function paraPC(achado, editado, modelo) {
    const v = editado.slice();
    for (let p = 0x24; achado && p < PC_TAM; p++) {
      const q = achado.mapa(p);
      if ((q < 0 || q >= achado.tamanho) && editado[p] === achado.virtual[p]) v[p] = modelo[p];
    }
    assinar(v, false);
    const perfil = (texto(v, 0xd225, 8) || achado?.perfil || 'PILOTO').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 7) || 'PILOTO';
    return {
      perfil,
      nome: perfil + ' - NFSU2 - @ERICLESGAMER (PC e navegador).zip',
      bytes: fazerZip([{ nome: 'NFS Underground 2/' + perfil + '/' + perfil, dados: v }]),
    };
  }

  // ---------- conversão para PlayStation 2 e GameCube ----------
  // Usa um save modelo do console e escreve por cima tudo o que tem lugar conhecido.
  const nomePiloto = (v, reserva) =>
    (texto(v, 0xd225, 8) || reserva || 'PILOTO').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 7) || 'PILOTO';
  const escrever = (d, i, s, tam) => { d.fill(0, i, i + tam); for (let k = 0; k < s.length && k < tam - 1; k++) d[i + k] = s.charCodeAt(k); };

  function sobrepor(alvo, origem, editado, proibido) {
    // carro do modelo que serve de referência para dados que o PC deixa zerados
    const ocupada = d => [0, 1, 2, 3, 4].map(k => 0x5870 + k * 0x7f8).find(b => ler32(d, b + 0x14));
    const base = ocupada(alvo);
    const ref = base === undefined ? null : alvo.slice(base, base + 0x354);
    for (let p = 0x24; p < PC_TAM; p++) {
      if (origem && editado[p] === origem.virtual[p]) {
        const o = origem.mapa(p);                        // o console de origem não tem este byte
        if (o < 0 || o >= origem.tamanho) continue;
      }
      const q = pcParaPs2(p);
      if (q < 0 || q >= alvo.length || proibido?.(q)) continue;
      alvo[q] = editado[p];
    }
    for (let k = 0; ref && k < 5; k++) {
      const b = 0x5870 + k * 0x7f8;
      if (!ler32(alvo, b + 0x14)) continue;
      for (const [a, f] of [[0x2c0, 0x2e8], [0x310, 0x354]]) {
        if (alvo.subarray(b + a, b + f).every(x => !x)) alvo.set(ref.subarray(a, f), b + a);
      }
    }
  }

  // Título que aparece no memory card do PS2 (letras "largas" do padrão japonês).
  const largas = s => [...s].flatMap(c => {
    if (c >= 'A' && c <= 'Z') return [0x82, 0x60 + c.charCodeAt(0) - 65];
    if (c >= 'a' && c <= 'z') return [0x82, 0x81 + c.charCodeAt(0) - 97];
    if (c >= '0' && c <= '9') return [0x82, 0x4f + c.charCodeAt(0) - 48];
    return [0x81, 0x40];
  });

  function paraPS2(origem, editado, modelo, regiao) {
    const perfil = nomePiloto(editado, origem?.perfil);
    const conteudo = abrirMax(modelo);
    const pasta = texto(modelo, 0x10, 32).slice(0, 12) + perfil;     // ex.: BASLUS-21065NOME
    let achou = false;
    for (let o = 0; o + 36 <= conteudo.length;) {
      const tam = ler32(conteudo, o), nome = texto(conteudo, o + 4, 32), dados = o + 36;
      if (tam === 54278 && comeca(conteudo, '20CM', dados)) {
        const save = conteudo.slice(dados, dados + tam);
        sobrepor(save, origem, editado);
        conteudo.set(assinar(save, false), dados);
        escrever(conteudo, o + 4, pasta, 32);
        achou = true;
      } else if (nome === 'icon.sys') {
        conteudo.fill(0, dados + 0xcc, dados + 0x104);
        conteudo.set(largas(perfil), dados + 0xcc);
      }
      o = Math.ceil((dados + tam + 8) / 16) * 16 - 8;
    }
    if (!achou) throw new Error('modelo de PS2 inválido');
    const cab = modelo.slice(0, 0x5c);
    escrever(cab, 0x10, pasta, 32);
    escrever(cab, 0x30, 'NFSU 2' + perfil, 32);
    return { perfil, nome: perfil + ' - NFSU2 - @ERICLESGAMER (PS2 ' + regiao + ').max', bytes: fazerMax(cab, conteudo) };
  }

  function paraGC(origem, editado, modelo, regiao) {
    const perfil = nomePiloto(editado, origem?.perfil);
    const arq = modelo.slice(), ini = 0x2090;
    const le = gcParaPs2(arq.slice(ini));
    sobrepor(le, origem, editado, q => q >= GC_CORTE && q < GC_CORTE + GC_FALTA);
    const save = ps2ParaGc(le);
    arq.set(assinar(save, true), ini);
    escrever(arq, 0x08, 'NFSU2' + perfil, 32);          // nome do arquivo no memory card
    escrever(arq, 0x70, perfil, 32);                    // segunda linha da descrição
    return { perfil, nome: perfil + ' - NFSU2 - @ERICLESGAMER (GameCube ' + regiao + ').gci', bytes: arq };
  }

  /** Formatos para os quais dá para converter. */
  const SAIDAS = {
    pc: { rotulo: 'PC / navegador (.zip)', modelo: 'assets/modelo-pc.bin', fazer: paraPC,
      dica: 'No navegador, importe o .zip em Jogos salvos.' },
    'ps2-eua': { rotulo: 'PlayStation 2 EUA (.max)', modelo: 'assets/modelos/ps2-eua.max',
      fazer: (o, e, m) => paraPS2(o, e, m, 'EUA'), dica: 'Importe o .max no memory card (uLaunchELF, mymc ou PS2 Save Builder).' },
    'ps2-europa': { rotulo: 'PlayStation 2 Europa (.max)', modelo: 'assets/modelos/ps2-europa.max',
      fazer: (o, e, m) => paraPS2(o, e, m, 'Europa'), dica: 'Importe o .max no memory card (uLaunchELF, mymc ou PS2 Save Builder).' },
    'gc-eua': { rotulo: 'GameCube EUA (.gci)', modelo: 'assets/modelos/gc-eua.gci',
      fazer: (o, e, m) => paraGC(o, e, m, 'EUA'), dica: 'No Dolphin, importe em Ferramentas → Gerenciador de Memory Card.' },
    'gc-alemanha': { rotulo: 'GameCube Alemanha (.gci)', modelo: 'assets/modelos/gc-alemanha.gci',
      fazer: (o, e, m) => paraGC(o, e, m, 'Alemanha'), dica: 'No Dolphin, importe em Ferramentas → Gerenciador de Memory Card.' },
  };

  const OUTRO_JOGO = 'Este arquivo não é do NFS Underground 2 para console';

  /** Devolve null para saves de PC (o editor abre normalmente), um objeto de console ou {erro}. */
  async function identificar(d, nomeArq) {
    const extensao = (nomeArq.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase();
    if (/^GUG.69/.test(texto(d, 0, 6)) && d.length >= 57408) return gamecube(d, nomeArq);

    if (comeca(d, '20CM')) {                            // arquivo solto do memory card / HD
      if (ehPs2(d, 0)) return ps2(d, 'arquivo do memory card', nomeArq, novo => novo);
      if (ehXbox(d)) return xbox(d, 'arquivo do HD do Xbox');
      return null;
    }
    if (comeca(d, 'SharkPortSave', 4)) {
      const i = procurar(d, '20CM');
      if (!ehPs2(d, i)) return { erro: OUTRO_JOGO + ' (parece ser de Game Boy Advance, que é outro jogo).' };
      return ps2(d.slice(i, i + 54278), extensao + ' (SharkPort / X-Port)', nomeArq, novo => trocar(d, i, novo));
    }
    if (comeca(d, 'Ps2PowerSave')) {
      const conteudo = abrirMax(d);
      const i = procurar(conteudo, '20CM');
      if (!ehPs2(conteudo, i)) return { erro: OUTRO_JOGO + '.' };
      return ps2(conteudo.slice(i, i + 54278), '.max (Action Replay MAX)', nomeArq, novo => fazerMax(d, trocar(conteudo, i, novo)));
    }
    if (comeca(d, '\0VSP')) return psv(d, nomeArq);
    if (comeca(d, 'CFU\0')) {
      const jogo = texto(d, 0x14, 32);
      return /21065|52725/.test(jogo)
        ? { erro: 'O formato .cbs (CodeBreaker) ainda não é aceito. Converta para .max, .xps ou .psu.' }
        : { erro: OUTRO_JOGO + ': é um save do NFS Underground 1 (' + jogo + ').' };
    }
    if (comeca(d, 'PK')) return zip(d, nomeArq);
    const i = procurar(d, '20CM');                      // .psu e outros formatos sem compressão
    if (ehPs2(d, i)) return ps2(d.slice(i, i + 54278), extensao || 'PS2', nomeArq, novo => trocar(d, i, novo));
    return null;
  }

  // .psv (PS3): é assinado pela Sony, então a volta sai como a pasta do save de PS2.
  function psv(d, nomeArq) {
    const qtd = ler32(d, 0x64);
    const arquivos = [];
    for (let k = 0; k < qtd && k < 16; k++) {
      const e = 0xa0 + k * 60;
      const tam = ler32(d, e + 16), onde = ler32(d, e + 56);
      arquivos.push({ nome: texto(d, e + 24, 32), dados: d.slice(onde, onde + tam) });
    }
    const save = arquivos.find(a => comeca(a.dados, '20CM') && ehPs2(a.dados, 0));
    if (!save) return { erro: OUTRO_JOGO + '.' };
    const pasta = save.nome;
    return ps2(save.dados, '.psv (PS3)', nomeArq.replace(/\.[^.]+$/, '') + '-pasta-ps2.zip',
      novo => fazerZip(arquivos.map(a => ({ nome: pasta + '/' + a.nome, dados: a === save ? novo : a.dados }))),
      'O .psv é assinado pela Sony e não dá para recriar. O download sai como .zip com a pasta do save de PS2.');
  }

  async function zip(d, nomeArq) {
    let itens;
    try { itens = await abrirZip(d); } catch { return null; }
    for (const item of itens) {
      const x = item.dados;
      if (/\.(psv|max|sps|xps|gci|psu|cbs)$/i.test(item.nome)) {
        const dentro = await identificar(x, item.nome.split('/').pop());
        if (dentro) return dentro;
      }
      if (comeca(x, '20CM') && ehXbox(x)) return xbox(x, '.zip do Xbox (pasta UDATA)');
      if (comeca(x, '20CM') && ehPs2(x, 0)) {
        return ps2(x, '.zip com a pasta do save', nomeArq,
          novo => fazerZip(itens.filter(i => !i.nome.endsWith('/')).map(i => ({ nome: i.nome, dados: i === item ? novo : i.dados }))));
      }
    }
    return null;
  }

  window.plataformas = { assinar, identificar, paraPC, paraPS2, paraGC, SAIDAS, abrirZip, fazerZip, crcEA, montarPC, pcParaPs2, gcParaPs2, ps2ParaGc, comprimir, descomprimir, abrirMax, fazerMax, PC_TAM };

  // ---------- ligação com a página ----------
  const entrada = document.getElementById('fileInput');
  if (!entrada) return;
  let atual = null;                                     // save aberto no momento (PC ou console)
  let destino = 'original';                             // 'original' ou uma chave de SAIDAS

  const avisar = (msg, erro) => {
    const caixa = document.getElementById('toastContainer');
    if (!caixa) return alert(msg);
    const t = document.createElement('div');
    t.className = 'toast ' + (erro ? 'toast-error' : 'toast-info') + ' aviso-plataforma';
    t.textContent = msg;
    caixa.append(t);
    setTimeout(() => t.remove(), 9000);
  };

  function faixa() {
    let f = document.getElementById('faixaPlataforma');
    const console_ = !!atual && !atual.pc;
    document.body.classList.toggle('save-console', console_);
    // no console o nome também está no nome do save no memory card: só muda ao converter
    const travarNome = console_ && destino === 'original';
    for (const id of ['inputProfileName', 'btnApplyName']) {
      const el = document.getElementById(id);
      if (el) { el.disabled = travarNome; el.title = travarNome ? 'Para trocar o nome, escolha outro formato em Baixar como.' : ''; }
    }
    const botaoBaixar = document.getElementById('btnDownloadSave');
    // quando vai converter, o próprio botão avisa para qual formato
    if (botaoBaixar) {
      if (atual && destino !== 'original' && !(atual.pc && destino === 'pc')) botaoBaixar.dataset.formato = SAIDAS[destino].rotulo.replace(/\s*\(.*\)/, '').replace('PlayStation 2', 'PS2');
      else delete botaoBaixar.dataset.formato;
    }
    if (!atual) { f?.remove(); return; }
    if (!f) {
      f = document.createElement('div');
      f.id = 'faixaPlataforma';
      const menu = document.querySelector('.options-menu');
      menu ? menu.prepend(f) : document.body.prepend(f);
    }
    f.classList.toggle('so-ver', !!atual.somenteVer);
    f.innerHTML = '';
    const b = document.createElement('strong');
    b.textContent = atual.plataforma + ' · ' + atual.formato;
    const rotulo = document.createElement('label');
    rotulo.textContent = 'Baixar como ';
    const escolha = document.createElement('select');
    escolha.id = 'formatoSaida';
    if (!atual.somenteVer) escolha.add(new Option(atual.plataforma + ' (como veio)', 'original'));
    for (const [chave, s] of Object.entries(SAIDAS)) {
      escolha.add(new Option(atual.pc && chave === 'pc' ? 'Navegador (.zip)' : s.rotulo, chave));
    }
    for (const nao of ['PS3 (.psv): assinado pela Sony', 'Xbox: assinado pelo console']) {
      const op = new Option('Não dá para ' + nao, '');
      op.disabled = true;
      escolha.add(op);
    }
    escolha.value = destino;
    escolha.addEventListener('change', () => { destino = escolha.value; faixa(); });
    rotulo.append(escolha);
    const s = document.createElement('span');
    if (destino === 'original') {
      s.textContent = atual.pc ? 'Para converter, escolha outro formato.'
        : (atual.aviso || 'O download volta no mesmo formato.') + ' Recurso novo: guarde o arquivo original.';
    } else {
      s.textContent = atual.pc && destino === 'pc' ? SAIDAS.pc.dica
        : SAIDAS[destino].dica + ' Opções e recordes não são levados.'
          + (atual.pc ? ' Vagas 6 a 20 e mods do PC também não.' : '')
          + ' Recurso novo: guarde o arquivo original.';
    }
    f.append(b, rotulo, s);
  }

  const SAVE_DE_PC = { pc: true, plataforma: 'PC', formato: 'computador ou navegador' };
  const pareceSaveDePC = async a => {
    const d = new Uint8Array(await a.slice(0, 4).arrayBuffer());
    return comeca(d, '20CM') || comeca(d, 'PK');
  };
  const repassar = () => {
    repassando = true;
    entrada.dataset.repasse = '1';
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
    delete entrada.dataset.repasse;
    repassando = false;
  };

  async function carreiraDe(arquivos) {
    for (const a of arquivos) {
      const d = new Uint8Array(await a.arrayBuffer());
      const lista = comeca(d, 'PK') ? (await abrirZip(d).catch(() => [])).map(i => i.dados) : [d];
      const x = lista.find(v => v.length === PC_TAM && comeca(v, '20CM'));
      if (x) return x;
    }
    return null;
  }
  const anunciar = save => document.dispatchEvent(new CustomEvent('saveaberto', { detail: save }));

  // Trocou de perfil dentro do .zip: avisa os painéis qual save está na tela.
  let abertos = [];
  document.getElementById('zipProfileSelect')?.addEventListener('change', e => {
    const escolhido = e.target.selectedOptions[0];
    const nomes = [escolhido?.value, escolhido?.textContent.trim()].filter(Boolean);
    setTimeout(async () => {
      for (const a of abertos) {
        const d = new Uint8Array(await a.arrayBuffer());
        if (!comeca(d, 'PK')) continue;
        const itens = await abrirZip(d).catch(() => []);
        const x = itens.find(i => i.dados.length === PC_TAM && comeca(i.dados, '20CM')
          && nomes.some(n => n === i.nome || n.includes(i.nome.split('/').pop())));
        if (x) return anunciar(x.dados);
      }
    }, 300);
  });

  let repassando = false;
  document.addEventListener('change', async e => {
    if (e.target !== entrada || repassando) return;
    const arquivos = [...entrada.files];
    abertos = arquivos;
    atual = null;
    destino = 'original';
    faixa();
    anunciar(null);
    if (!arquivos.length) return;
    e.stopImmediatePropagation();
    let achado = null;
    try {
      if (arquivos.length === 1) {
        achado = await identificar(new Uint8Array(await arquivos[0].arrayBuffer()), arquivos[0].name);
      }
      if (!achado && (await Promise.all(arquivos.map(pareceSaveDePC))).some(Boolean)) achado = SAVE_DE_PC;
    } catch (erro) {
      console.error(erro);
      achado = { erro: 'Não consegui abrir este arquivo: ' + erro.message };
    }
    if (achado?.erro) { entrada.value = ''; avisar(achado.erro, true); return; }
    atual = achado;
    if (achado && !achado.pc) {
      destino = achado.somenteVer ? 'pc' : 'original';
      const nome = (achado.perfil || 'CONSOLE').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 7) || 'CONSOLE';
      const dt = new DataTransfer();
      dt.items.add(new File([achado.virtual], nome));
      entrada.files = dt.files;
    }
    repassar();
    faixa();
    const carreira = achado && (achado.pc ? await carreiraDe(arquivos) : achado.virtual);
    if (atual === achado) setTimeout(() => anunciar(carreira || null), 300);
  }, true);

  // Arquivo de console arrastado para a página segue o mesmo caminho.
  document.addEventListener('drop', e => {
    const f = e.dataTransfer?.files;
    if (f?.length !== 1 || !/(\.(gci|sps|xps|max|psv|psu|cbs|zip)|^[^.]+)$/i.test(f[0].name)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const dt = new DataTransfer();
    dt.items.add(f[0]);
    entrada.files = dt.files;
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);

  // Na hora de baixar, troca o .zip de PC pelo arquivo do console.
  const blobs = new Map();
  const criar = URL.createObjectURL.bind(URL);
  URL.createObjectURL = obj => {
    const url = criar(obj);
    if (obj instanceof Blob) blobs.set(url, obj);
    return url;
  };
  const clicar = HTMLAnchorElement.prototype.click;

  /** Se o blob contém o save aberto, devolve a versão editada dele (no formato de PC). */
  async function saveEditado(blob) {
    const d = new Uint8Array(await blob.arrayBuffer());
    const candidatos = comeca(d, 'PK') ? (await abrirZip(d)).map(i => i.dados) : [d];
    return candidatos.find(x => x.length === PC_TAM && comeca(x, '20CM')
      && (atual.pc || x.subarray(0x24, 0x200).every((v, i) => v === atual.virtual[0x24 + i])));
  }
  // o editor avisa para copiar para a pasta do PC com o nome interno: aqui não vale
  const limparAvisoDoPC = () => document.querySelectorAll('#toastContainer > *')
    .forEach(x => { if (x.textContent.includes('%LOCALAPPDATA%')) x.remove(); });
  const renomear = nome => {
    const escolhido = window.nomeDoArquivo?.();
    return escolhido ? nome.replace(/^.*?(?= - NFSU2 - @ERICLESGAMER)/, () => escolhido) : nome;
  };
  const avisarDownload = (blob, nome) => document.dispatchEvent(new CustomEvent('baixou', { detail: { blob, nome } }));
  function baixar(bytes, nome) {
    const a = document.createElement('a');
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    a.href = criar(blob);
    a.download = renomear(nome);
    avisarDownload(blob, a.download);
    document.body.append(a);
    clicar.call(a);
    a.remove();
  }
  // Carros especiais do nfsu2.xyz: o MODPARTS.DAT aponta para o número da vaga. Quando o carro muda
  // de vaga, os registros precisam ir junto, senão ele vira o carro comum do jogo original.
  const impressao = (d, ini, fim) => {
    let h = 0xcbf29ce484222325n;
    for (let i = ini; i < fim; i++) h = ((h ^ BigInt(d[i])) * 0x100000001b3n) & 0xffffffffffffffffn;
    return h;
  };
  /** Atualiza o MODPARTS.DAT de um pacote de PC. Devolve true se mudou algo. */
  function levarPecas(itens) {
    const vagas = [];
    for (const { dados: d } of itens) {
      const carreira = d.length === PC_TAM && comeca(d, '20CM');
      if (!carreira && !comeca(d, 'N2GA')) continue;
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
      const primeira = carreira ? 0x5870 : 0x28;
      for (let b = primeira, k = 0; b + 0x2c0 <= d.length && (!carreira || k < 5); b += 0x7f2, k++) {
        vagas.push({ id: v.getUint32(b - 4, true), carro: v.getUint32(b + 0x14, true), d, b });
      }
    }
    const digital = vaga => (vaga.digital ??= impressao(vaga.d, vaga.b + 0x14, vaga.b + 0x2c0));
    let mudou = false;
    for (const item of itens) {
      if (!comeca(item.dados, 'N2MP')) continue;
      const d = item.dados.slice(), v = new DataView(d.buffer);
      const mover = new Map();
      for (let r = 0x10; r + 0x20 <= d.length; r += 0x20) {
        if (v.getUint32(r + 0x1c, true) !== 0xc) continue;   // 0xc = registro que define o carro novo
        const id = v.getUint32(r, true), novo = v.getUint32(r + 4, true), comum = v.getUint32(r + 8, true);
        const mesmo = x => x.carro === comum && digital(x) === v.getBigUint64(r + 0x14, true);
        if (vagas.some(x => x.id === id && mesmo(x))) continue;
        const destinoDoCarro = vagas.find(mesmo);
        if (destinoDoCarro) mover.set(id + ':' + novo, destinoDoCarro.id);
      }
      if (!mover.size) continue;
      for (let r = 0x10; r + 0x20 <= d.length; r += 0x20) {
        const para = mover.get(v.getUint32(r, true) + ':' + v.getUint32(r + 4, true));
        if (para !== undefined) v.setUint32(r, para, true);
      }
      item.dados = d;
      mudou = true;
    }
    return mudou;
  }
  window.plataformas.levarPecas = levarPecas;

  // O aviso do editor original diz que o carro especial vira o comum ao ser movido: aqui ele vai junto.
  const perguntar = window.confirm.bind(window);
  window.confirm = mensagem => perguntar(String(mensagem).replace(
    /Mover esse carro o transforma em um (.+?) no jogo\./,
    'A versão especial vai junto com o carro no .zip baixado (na tela ele pode aparecer como $1 até você abrir o save baixado).'));

  // Nome dos arquivos baixados: "PERFIL - NFSU2 - @ERICLESGAMER".
  const ASSINATURA = ' - NFSU2 - @ERICLESGAMER';
  const marcar = texto => texto.replace(/nfsu2\.divon\.eu - edited (.+?)(?=\.(?:zip|bak|dat)\b)/gi, '$1' + ASSINATURA);
  // a janela "Revisar download" também mostra o nome do arquivo
  const revisao = document.getElementById('downloadSummaryDialog');
  if (revisao) new MutationObserver(() => {
    const textos = document.createTreeWalker(revisao, NodeFilter.SHOW_TEXT);
    for (let n; (n = textos.nextNode());) {
      const certo = marcar(n.nodeValue);
      if (certo !== n.nodeValue) n.nodeValue = certo;
    }
  }).observe(revisao, { subtree: true, childList: true, characterData: true });

  HTMLAnchorElement.prototype.click = function () {
    if (this.download) this.download = renomear(marcar(this.download));
    const ajustar = [window.inicioNoJogo, ...(window.ajustesNoDownload || [])].filter(a => a?.temAjuste());
    const converter = !!atual;
    const blob = converter && this.download && !/\.json$|\.bak\b/i.test(this.download) ? blobs.get(this.href) : null;
    if (!blob) {
      if (this.download && blobs.has(this.href)) avisarDownload(blobs.get(this.href), this.download);
      return clicar.call(this);
    }
    const nome = this.download;
    saveEditado(blob).then(async depois => {
      if (!depois) { baixar(blob, nome); return; }
      let ajuste = null;
      for (const a of ajustar) {
        const r = a.aplicar(depois);
        if (r.save === depois) continue;
        ajuste = true;
        depois = assinar(r.save, false);
        const titulo = a.titulo || 'Ao entrar no jogo';
        if (r.aviso.length) avisar(titulo + ': ' + r.aviso.join('; '), true);
        if (r.feito.length) avisar(titulo + ': ' + r.feito.join(', '));
      }
      // save de PC sem conversão: devolve o mesmo pacote, só com a carreira ajustada
      if (atual.pc && (destino === 'original' || (destino === 'pc' && /\.zip$/i.test(nome)))) {
        const d = new Uint8Array(await blob.arrayBuffer());
        if (!comeca(d, 'PK')) { baixar(ajuste ? depois : blob, nome); return; }
        const itens = await abrirZip(d);
        if (ajuste) itens.find(i => i.dados.length === PC_TAM && comeca(i.dados, '20CM')).dados = depois;
        // ajustes feitos em outros perfis do mesmo .zip
        for (const item of itens.filter(i => i.dados.length === PC_TAM && comeca(i.dados, '20CM')).slice(1)) {
          for (const a of window.ajustesNoDownload || []) {
            const r = a.temAjuste() && a.aplicar(item.dados);
            if (r && r.save !== item.dados) { item.dados = assinar(r.save, false); ajuste = true; }
          }
        }
        const levou = levarPecas(itens);
        baixar(ajuste || levou ? fazerZip(itens) : blob, nome);
        if (levou) avisar('A versão especial do carro foi junto para a vaga nova.');
        return;
      }
      if (destino !== 'original') {
        const saida = SAIDAS[destino];
        return fetch(saida.modelo).then(r => {
          if (!r.ok) throw new Error('save modelo não encontrado (' + saida.modelo + ')');
          return r.arrayBuffer();
        }).then(m => {
          const r = saida.fazer(atual.pc ? null : atual, depois, new Uint8Array(m));
          baixar(r.bytes, r.nome);
          limparAvisoDoPC();
          avisar('Convertido para ' + saida.rotulo + ': ' + r.nome);
        });
      }
      const r = atual.exportar(atual.virtual, depois);
      if (r.fora.length) {
        console.warn('posições sem equivalente no console:', r.fora.map(p => p.toString(16)));
        avisar('Não baixei: ' + r.fora.length + ' bytes dessa alteração não têm lugar conhecido no save de ' + atual.plataforma + '. Use Desfazer na última mudança e tente de novo.', true);
        return;
      }
      baixar(r.bytes, r.nome);
      limparAvisoDoPC();
      avisar('Baixado no formato de ' + atual.plataforma + ': ' + r.nome);
    }).catch(erro => {
      console.error(erro);
      avisar('Não consegui gerar o arquivo: ' + erro.message, true);
    });
  };
})();
