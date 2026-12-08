// Meus saves (backup do original e histórico de downloads), perfis do .zip,
// nome do arquivo baixado e lista de alterações. Tudo fica guardado só neste navegador.
(() => {
  const entrada = document.getElementById('fileInput');
  const P = window.plataformas;
  if (!entrada || !P) return;

  const avisar = (msg, erro) => {
    const t = document.createElement('div');
    t.className = 'toast ' + (erro ? 'toast-error' : 'toast-info') + ' aviso-plataforma';
    t.textContent = msg;
    document.getElementById('toastContainer').append(t);
    setTimeout(() => t.remove(), 7000);
  };

  /** Janela padrão dos recursos novos. */
  function janela(id, titulo) {
    const d = document.createElement('dialog');
    d.id = id;
    d.className = 'janela';
    d.innerHTML = `<header><h2>${titulo}</h2><button type="button" class="janela-fechar" aria-label="Fechar">×</button></header><div class="janela-corpo"></div>`;
    d.querySelector('.janela-fechar').addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d);
    d.corpo = d.querySelector('.janela-corpo');
    return d;
  }
  const el = (tag, classe, texto) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  };
  const botao = (texto, acao, classe = 'btn btn-secondary btn-sm') => {
    const b = el('button', classe, texto);
    b.type = 'button';
    b.addEventListener('click', acao);
    return b;
  };

  // ---------- armazenamento ----------
  const banco = () => new Promise((certo, errado) => {
    const p = indexedDB.open('garagem-u2', 1);
    p.onupgradeneeded = () => {
      p.result.createObjectStore('saves', { keyPath: 'id', autoIncrement: true });
      p.result.createObjectStore('downloads', { keyPath: 'id', autoIncrement: true });
    };
    p.onsuccess = () => certo(p.result);
    p.onerror = () => errado(p.error);
  });
  async function operar(loja, modo, fazer) {
    const db = await banco();
    return new Promise((certo, errado) => {
      const t = db.transaction(loja, modo);
      const pedido = fazer(t.objectStore(loja));
      t.oncomplete = () => { db.close(); certo(pedido?.result); };
      t.onerror = () => { db.close(); errado(t.error); };
    });
  }
  const todos = loja => operar(loja, 'readonly', s => s.getAll());
  const apagar = (loja, id) => operar(loja, 'readwrite', s => s.delete(id));
  const assinaturaDe = async arquivos => {
    const partes = await new Blob(arquivos).arrayBuffer();
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', partes))].map(b => b.toString(16).padStart(2, '0')).join('');
  };
  async function guardar(loja, registro, limite) {
    const antigos = await todos(loja);
    for (const a of antigos) if (a.digital === registro.digital) await apagar(loja, a.id);
    await operar(loja, 'readwrite', s => s.add(registro));
    const lista = await todos(loja);
    for (const a of lista.slice(0, Math.max(0, lista.length - limite))) await apagar(loja, a.id);
  }

  // Cópia do original assim que o arquivo é aberto, antes de qualquer edição.
  window.addEventListener('change', async e => {
    if (e.target !== entrada || entrada.dataset.repasse || !entrada.files.length) return;
    const arquivos = [...entrada.files];
    try {
      const itens = await Promise.all(arquivos.map(async a => ({ nome: a.name, dados: new Blob([await a.arrayBuffer()]) })));
      await guardar('saves', { nome: arquivos.map(a => a.name).join(' + '), data: Date.now(), itens, digital: await assinaturaDe(itens.map(i => i.dados)) }, 15);
    } catch (erro) { console.warn('não guardei o backup', erro); }
  }, true);

  document.addEventListener('baixou', async e => {
    const { blob, nome } = e.detail;
    if (/\.json$/i.test(nome)) return;
    try {
      await guardar('downloads', { nome, data: Date.now(), itens: [{ nome, dados: blob }], digital: await assinaturaDe([blob]) }, 20);
    } catch (erro) { console.warn('não guardei o download', erro); }
  });

  function abrirNoEditor(itens) {
    const dt = new DataTransfer();
    for (const i of itens) dt.items.add(new File([i.dados], i.nome));
    entrada.files = dt.files;
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function salvarNoPC(dados, nome) {
    const a = el('a');
    a.href = URL.createObjectURL(dados instanceof Blob ? dados : new Blob([dados]));
    a.download = nome;
    HTMLElement.prototype.click.call(a);
  }

  // ---------- Meus saves ----------
  const meus = janela('janelaSaves', 'Meus saves');
  async function listar() {
    meus.corpo.replaceChildren(el('p', 'janela-nota', 'Guardado só neste navegador. Limpar os dados do navegador apaga esta lista.'));
    for (const [loja, titulo, vazio] of [['saves', 'Originais abertos (backup automático)', 'Nada aberto ainda.'],
      ['downloads', 'Histórico de downloads', 'Nada baixado ainda.']]) {
      meus.corpo.append(el('h3', '', titulo));
      const lista = (await todos(loja)).reverse();
      if (!lista.length) { meus.corpo.append(el('p', 'janela-nota', vazio)); continue; }
      const ul = el('ul', 'janela-lista');
      for (const r of lista) {
        const li = el('li');
        const info = el('div');
        const nome = el('strong', '', r.nome);
        nome.setAttribute('data-nao-traduzir', '');
        const data = el('small', '', new Date(r.data).toLocaleString(document.documentElement.lang));
        data.setAttribute('data-nao-traduzir', '');
        info.append(nome, data);
        li.append(info,
          botao('Abrir', () => { meus.close(); abrirNoEditor(r.itens); }),
          botao('Baixar', () => r.itens.forEach(i => salvarNoPC(i.dados, i.nome))),
          botao('Apagar', async () => { await apagar(loja, r.id); listar(); }, 'btn btn-ghost btn-sm'));
        ul.append(li);
      }
      meus.corpo.append(ul);
    }
  }

  // ---------- Perfis ----------
  const PC = P.PC_TAM;
  const ehCarreira = d => d.length === PC && String.fromCharCode(...d.subarray(0, 4)) === '20CM';
  const perfis = janela('janelaPerfis', 'Perfis do .zip');
  let pacote = [];   // { nome, arquivos: [{ nome, dados }] }

  async function juntar(arquivos) {
    let achados = 0;
    for (const a of arquivos) {
      const d = new Uint8Array(await a.arrayBuffer());
      const itens = d[0] === 0x50 && d[1] === 0x4b ? await P.abrirZip(d).catch(() => []) : [{ nome: a.name, dados: d }];
      for (const c of itens.filter(i => ehCarreira(i.dados))) {
        const nome = c.nome.split('/').pop();
        const pasta = c.nome.slice(0, c.nome.length - nome.length);
        const juntos = itens.filter(i => i === c || (pasta && i.nome.startsWith(pasta) && !i.nome.endsWith('/')))
          .map(i => ({ nome: i.nome.slice(pasta.length), dados: i.dados }));
        pacote = pacote.filter(p => p.nome !== nome);
        pacote.push({ nome, arquivos: juntos });
        achados++;
      }
    }
    if (!achados && arquivos.length) avisar('Nenhum perfil de PC encontrado nesse arquivo.', true);
    mostrarPerfis();
  }
  const limparNome = n => (n || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 7);
  function duplicar(perfil) {
    const nome = limparNome(prompt('Nome da cópia (até 7 letras ou números):', limparNome(perfil.nome + '2')));
    if (!nome) return;
    if (pacote.some(p => p.nome.toLowerCase() === nome.toLowerCase())) return avisar('Já existe um perfil com esse nome.', true);
    const arquivos = perfil.arquivos.map(a => {
      if (!ehCarreira(a.dados)) return { ...a };
      const d = a.dados.slice();
      d.fill(0, 0xd225, 0xd225 + 8);
      for (let i = 0; i < nome.length; i++) d[0xd225 + i] = nome.charCodeAt(i);
      return { nome, dados: P.assinar(d, false) };
    });
    pacote.push({ nome, arquivos });
    mostrarPerfis();
  }
  const emZip = () => P.fazerZip(pacote.flatMap(p => p.arquivos.map(a => ({ nome: `NFS Underground 2/${p.nome}/${a.nome}`, dados: a.dados }))));
  const nomeZip = () => `${pacote.length === 1 ? pacote[0].nome : 'PERFIS'} - NFSU2 - @ERICLESGAMER.zip`;

  function mostrarPerfis() {
    const arquivo = el('input');
    arquivo.type = 'file';
    arquivo.multiple = true;
    arquivo.hidden = true;
    arquivo.addEventListener('change', () => juntar([...arquivo.files]));
    perfis.corpo.replaceChildren(
      el('p', 'janela-nota', 'Junte, duplique ou tire perfis e baixe um só .zip. No jogo do navegador, restaurar o .zip não apaga os perfis que você já tem lá.'),
      botao('Adicionar arquivo (.zip ou save de PC)', () => arquivo.click()), arquivo);
    const ul = el('ul', 'janela-lista');
    for (const p of pacote) {
      const li = el('li');
      const info = el('div');
      const nome = el('strong', '', p.nome);
      nome.setAttribute('data-nao-traduzir', '');
      const lista = el('small', '', p.arquivos.map(a => a.nome).join(', '));
      lista.setAttribute('data-nao-traduzir', '');
      info.append(nome, lista);
      li.append(info, botao('Duplicar', () => duplicar(p)),
        botao('Tirar do .zip', () => { pacote = pacote.filter(x => x !== p); mostrarPerfis(); }, 'btn btn-ghost btn-sm'));
      ul.append(li);
    }
    perfis.corpo.append(ul);
    if (!pacote.length) return;
    const acoes = el('div', 'janela-acoes');
    acoes.append(
      botao('Baixar .zip', () => { const nome = nomeZip(), d = emZip(); salvarNoPC(d, nome); document.dispatchEvent(new CustomEvent('baixou', { detail: { blob: new Blob([d]), nome } })); }, 'btn btn-primary btn-sm'),
      botao('Abrir no editor', () => { perfis.close(); abrirNoEditor([{ nome: nomeZip(), dados: emZip() }]); }));
    perfis.corpo.append(acoes);
  }

  // O .zip aberto no editor já entra na lista.
  let ultimos = [];
  window.addEventListener('change', e => {
    if (e.target === entrada && !entrada.dataset.repasse && entrada.files.length) { ultimos = [...entrada.files]; pacote = []; }
  }, true);

  // ---------- nome do arquivo baixado ----------
  const revisao = document.getElementById('downloadSummaryDialog');
  const campo = el('label', 'nome-arquivo');
  campo.innerHTML = '<span>Nome do arquivo</span><span class="linha"><input type="text" maxlength="40" id="nomeArquivo" autocomplete="off" spellcheck="false"><code data-nao-traduzir> - NFSU2 - @ERICLESGAMER</code></span><small>Em branco, usa o nome do perfil.</small>';
  revisao.querySelector('.summary-actions').before(campo);
  const nomeCampo = campo.querySelector('input');
  nomeCampo.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
  window.nomeDoArquivo = () => nomeCampo.value.replace(/[\\/:*?"<>|]+/g, '').trim();

  // ---------- lista de alterações ----------
  const mudancas = janela('janelaMudancas', 'Alterações');
  let espiando = false;
  const SEM_NADA = 'Nenhuma alteração. O arquivo será idêntico ao original.';
  const semNada = t => /idêntico ao original/.test(t) || t.trim() === window.idioma?.traduzir(SEM_NADA);
  function verMudancas() {
    const baixar = document.getElementById('btnDownloadSave');
    let itens = [];
    if (!baixar.disabled) {
      espiando = true;
      revisao.classList.add('espiando');
      baixar.click();
      itens = [...document.querySelectorAll('#downloadSummaryList li')].map(li => li.textContent);
      if (revisao.open) revisao.close('cancel');
      revisao.classList.remove('espiando');
      espiando = false;
    }
    const antes = itens.length;
    for (const a of window.ajustesNoDownload || []) if (a.temAjuste()) itens.push(...a.resumo());
    if (itens.length > antes) itens = itens.filter(t => !semNada(t));
    if (window.inicioNoJogo?.temAjuste()) itens.push('Ao entrar no jogo: carro ou lugar escolhido no mapa');
    const ul = el('ul', 'janela-topicos');
    for (const t of itens) ul.append(el('li', '', t));
    mudancas.corpo.replaceChildren(itens.length ? ul : el('p', 'janela-nota', baixar.disabled ? 'Abra um save primeiro.' : 'Nenhuma alteração.'));
    mudancas.showModal();
  }
  // Os ajustes aplicados só no download também aparecem na revisão.
  new MutationObserver(() => {
    if (!revisao.open || espiando) return;
    const lista = document.getElementById('downloadSummaryList');
    for (const a of window.ajustesNoDownload || []) {
      if (!a.temAjuste()) continue;
      for (const li of [...lista.children]) if (!li.dataset.extra && semNada(li.textContent)) li.remove();
      for (const t of a.resumo()) {
        if (![...lista.children].some(li => li.dataset.extra === t)) {
          const li = el('li', '', t);
          li.dataset.extra = t;
          lista.append(li);
        }
      }
    }
  }).observe(revisao, { attributes: true, attributeFilter: ['open'] });

  // ---------- barra de ferramentas ----------
  const barra = el('div', 'barra-ferramentas');
  barra.append(
    botao('Meus saves', () => { listar(); meus.showModal(); }),
    botao('Perfis do .zip', async () => { if (!pacote.length) await juntar(ultimos); mostrarPerfis(); perfis.showModal(); }),
    botao('Alterações', verMudancas));
  document.querySelector('.barra-abas').before(barra);

  window.janelas = { janela, el, botao, avisar, barra };
})();
