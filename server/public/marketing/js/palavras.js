// palavras.js — Aba "Palavras-chave": buscas reais (ficha e site) e estudo de volume (data_palavras.js).
// Buscas reais vêm de /api/marketing/ficha-saude e /api/marketing/search-console, lidas pelo servidor.

const PalavrasState = { ficha: null, site: null, erroFicha: '', erroSite: '' };
const palNum = n => (n === null || n === undefined || n === '') ? '-' : Number(n).toLocaleString('pt-BR');
const palChave = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const PAL_PRODUTOS = ['INSS', 'CLT', 'Portabilidade e refin', 'FGTS', 'Veículos', 'Garantia', 'Marca e loja', 'Cidades da região'];

function palEstudo() { return (window.SPEED_PALAVRAS && window.SPEED_PALAVRAS.termos) || []; }

function palIndice() {
  const mapa = new Map();
  for (const t of palEstudo()) mapa.set(palChave(t.termo), t);
  return mapa;
}

function palStatus(id, texto, classe) {
  const el = document.getElementById(id);
  if (el) { el.textContent = texto; el.className = `status-badge text-[10px] whitespace-nowrap ${classe}`; }
}

function palBarra(valor, maximo) {
  const largura = maximo ? Math.max(3, Math.round((valor / maximo) * 100)) : 0;
  return `<span class="palavras-barra"><span style="width:${largura}%"></span></span>`;
}

function renderPalavrasFicha() {
  const alvo = document.getElementById('palavrasFicha');
  if (!alvo) return;
  const d = PalavrasState.ficha;
  if (PalavrasState.erroFicha) { palStatus('palavrasFichaStatus', 'Indisponível', 'bg-gray-100 text-gray-700'); alvo.innerHTML = `<p class="results-empty">${escaparHtml(PalavrasState.erroFicha)}</p>`; return; }
  if (!d) return;
  const lista = d.health?.keywords || [];
  if (!d.connected || !lista.length) {
    palStatus('palavrasFichaStatus', d.connected ? 'Sem termos ainda' : 'Sem conexão', 'bg-yellow-100 text-yellow-800');
    alvo.innerHTML = `<p class="results-empty">${d.connected ? 'A ficha ainda não foi conferida com os termos de busca. Use "Conferir agora" em Google > Saúde da ficha.' : 'Conecte a ficha na aba Google para ver o que as pessoas digitam.'}</p>`;
    return;
  }
  palStatus('palavrasFichaStatus', `${lista.length} termos`, 'bg-green-100 text-green-800');
  const indice = palIndice(), maximo = Math.max(...lista.map(k => k.count));
  const linhas = lista.map(k => {
    const estudo = indice.get(palChave(k.term));
    const marca = estudo ? `<span class="text-gray-500">MG: ${palNum(estudo.mg)}/mês</span>` : '<span class="palavras-fora">fora do estudo</span>';
    return `<tr><td>${escaparHtml(k.term)}<div class="text-[10px]">${marca}</div></td><td class="w-1/3">${palBarra(k.count, maximo)}</td><td class="text-right whitespace-nowrap font-bold">${k.approx ? 'menos de ' : ''}${palNum(k.count)}</td></tr>`;
  }).join('');
  const fora = lista.filter(k => !indice.has(palChave(k.term))).length;
  alvo.innerHTML = `<table class="ficha-tabela"><thead><tr><th>Termo</th><th></th><th class="text-right">Pessoas</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="text-[10px] text-gray-500 mt-2">Conferida em ${new Date(d.health.at).toLocaleDateString('pt-BR')}. ${fora ? `${fora} termos reais não estão no estudo de volume: são buscas que o estudo não previu e valem pauta.` : ''} O Google não informa números abaixo de 15.</p>`;
}

function renderPalavrasSite() {
  const alvo = document.getElementById('palavrasSite');
  if (!alvo) return;
  const d = PalavrasState.site;
  if (PalavrasState.erroSite) { palStatus('palavrasSiteStatus', 'Indisponível', 'bg-gray-100 text-gray-700'); alvo.innerHTML = `<p class="results-empty">${escaparHtml(PalavrasState.erroSite)}</p>`; return; }
  if (!d) return;
  if (!d.dados) {
    palStatus('palavrasSiteStatus', d.connected ? 'Falta autorizar' : 'Sem conexão', 'bg-yellow-100 text-yellow-800');
    const ocupado = PalavrasState.ocupado ? 'disabled' : '';
    alvo.innerHTML = `<div class="palavras-autorizar">
      <div class="palavras-autorizar-icone"><i class="fas fa-key"></i></div>
      <div>
        <p class="palavras-autorizar-titulo">Falta um passo: liberar a leitura do Search Console</p>
        <p class="text-[11px] text-gray-600 mt-1">A conta Google já está ligada à ficha, mas ainda não deu permissão para o Nexcafe ler as buscas do site. Leva menos de um minuto:</p>
        <ol class="palavras-passos">
          <li>Clique em <strong>Autorizar no Google</strong>. Abre uma aba do Google.</li>
          <li>Entre com a conta que administra a ficha e o site.</li>
          <li>Marque a caixa <strong>Ver os dados do Search Console</strong> e confirme.</li>
          <li>Volte aqui. As buscas aparecem sozinhas em alguns segundos.</li>
        </ol>
        <div class="flex flex-wrap gap-2 mt-3">
          <button type="button" data-palavras="autorizar" class="gmb-btn-primario" ${ocupado}>Autorizar no Google</button>
          <button type="button" data-palavras="conferir" class="palavras-btn-secundario" ${ocupado}>${PalavrasState.ocupado ? 'Conferindo...' : 'Já autorizei, conferir'}</button>
        </div>
        ${PalavrasState.mensagem ? `<p class="palavras-autorizar-msg">${escaparHtml(PalavrasState.mensagem)}</p>` : ''}
      </div>
    </div>`;
    return;
  }
  const buscas = [...(d.dados.buscas || [])].sort((a, b) => b.impressoes - a.impressoes).slice(0, 30);
  palStatus('palavrasSiteStatus', `${buscas.length} buscas`, 'bg-green-100 text-green-800');
  if (!buscas.length) { alvo.innerHTML = '<p class="results-empty">Nenhuma busca no período lido.</p>'; return; }
  const maximo = buscas[0].impressoes;
  alvo.innerHTML = `<table class="ficha-tabela"><thead><tr><th>Busca</th><th></th><th class="text-right">Aparições</th><th class="text-right">Cliques</th><th class="text-right">Posição</th></tr></thead><tbody>${buscas.map(b => `<tr><td>${escaparHtml(b.busca)}</td><td class="w-1/4">${palBarra(b.impressoes, maximo)}</td><td class="text-right">${palNum(b.impressoes)}</td><td class="text-right">${palNum(b.cliques)}</td><td class="text-right">${b.posicao ?? '-'}</td></tr>`).join('')}</tbody></table>
    <p class="text-[10px] text-gray-500 mt-2">Período: ${new Date(d.dados.inicio + 'T12:00').toLocaleDateString('pt-BR')} a ${new Date(d.dados.fim + 'T12:00').toLocaleDateString('pt-BR')}. Posição 1 é o primeiro resultado.</p>`;
}

function renderPalavrasDestaques() {
  const alvo = document.getElementById('palavrasDestaques');
  if (!alvo) return;
  alvo.innerHTML = PAL_PRODUTOS.map(produto => {
    const top = palEstudo().filter(t => t.produto === produto && t.mg).sort((a, b) => b.mg - a.mg).slice(0, 3);
    if (!top.length) return '';
    return `<div class="palavras-destaque"><p class="ficha-subtitulo mt-0">${escaparHtml(produto)}</p><ol>${top.map(t => `<li><span>${escaparHtml(t.termo)}</span><strong>${palNum(t.mg)}</strong></li>`).join('')}</ol></div>`;
  }).join('');
}

function badgeCauda(t) {
  if (t.cauda === 'Cauda Curta') return '<span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap" title="1-2 palavras: alto volume de busca e alta concorrência">⚡ Curta</span>';
  if (t.cauda === 'Cauda Longa') return '<span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap" title="3+ palavras: alta intenção de conversão e especificidade">🎯 Longa</span>';
  return '<span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 whitespace-nowrap" title="2-3 palavras: termo intermediário">🌊 Média</span>';
}

function renderPalavrasTabela() {
  const corpo = document.getElementById('palavrasTabela');
  if (!corpo) return;
  const busca = palChave(document.getElementById('palavrasBusca').value);
  const produto = document.getElementById('palavrasProduto').value;
  const intencao = document.getElementById('palavrasIntencao').value;
  const cauda = (document.getElementById('palavrasCauda')?.value || PalavrasState.filtroCauda || '');
  const ordem = document.getElementById('palavrasOrdem').value;
  const maxima = document.getElementById('palavrasMaxima').checked;
  const lista = palEstudo().filter(t => 
    (!busca || palChave(t.termo).includes(busca)) && 
    (!produto || t.produto === produto) && 
    (!intencao || t.intencao === intencao) && 
    (!cauda || t.cauda === cauda) && 
    (!maxima || t.prioridade === 'Máxima')
  );
  const valor = t => ordem === 'cpc' ? (t.cpcMax || 0) : (t[ordem] || 0);
  lista.sort((a, b) => ordem === 'termo' ? a.termo.localeCompare(b.termo, 'pt-BR') : valor(b) - valor(a) || a.termo.localeCompare(b.termo, 'pt-BR'));
  document.getElementById('palavrasContagem').textContent = `${lista.length} de ${palEstudo().length} palavras`;
  const cpc = t => t.cpcMax ? `R$ ${t.cpcMin?.toFixed(2).replace('.', ',') ?? '-'} a ${t.cpcMax.toFixed(2).replace('.', ',')}` : '-';
  corpo.innerHTML = lista.map(t => `<tr>
    <td class="font-semibold"><button type="button" onclick="testarPosicaoRapida('${escaparHtml(t.termo)}')" class="text-left hover:text-green-700 hover:underline font-semibold text-gray-900" title="Clique para verificar a posição no Google">${escaparHtml(t.termo)}</button>${t.tendencia ? ` <span class="palavras-tendencia" title="Variação em 12 meses no Keyword Planner">${escaparHtml(t.tendencia)}</span>` : ''}</td>
    <td>${badgeCauda(t)}</td>
    <td>${escaparHtml(t.produto)}</td><td>${escaparHtml(t.intencao || '-')}</td>
    <td class="text-right">${palNum(t.brasil)}</td><td class="text-right font-bold">${palNum(t.mg)}</td><td class="text-right">${palNum(t.regiao)}</td>
    <td class="whitespace-nowrap">${escaparHtml(t.faixaVarginha || '-')}</td><td class="text-right whitespace-nowrap">${cpc(t)}</td>
    <td>${escaparHtml(t.concorrencia || '-')}</td><td>${escaparHtml(t.prioridade || '-')}</td>
    <td class="text-center"><button type="button" onclick="testarPosicaoRapida('${escaparHtml(t.termo)}')" class="px-2 py-0.5 text-[10px] font-bold bg-white hover:bg-green-700 hover:text-white text-green-800 rounded border border-green-300 transition-colors whitespace-nowrap shadow-sm" title="Consultar posição exata no Google"><i class="fas fa-crosshairs"></i> Checar</button></td></tr>`).join('') || '<tr><td colspan="12" class="text-center text-gray-500 py-4">Nenhuma palavra com esses filtros.</td></tr>';
}

function filtrarProdutoRapido(produto) {
  const sel = document.getElementById('palavrasProduto');
  if (sel) {
    sel.value = produto;
    renderPalavrasTabela();
    document.querySelectorAll('.pal-quick-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.prod === produto);
    });
  }
}

function filtrarCaudaRapido(cauda) {
  PalavrasState.filtroCauda = cauda;
  const sel = document.getElementById('palavrasCauda');
  if (sel) sel.value = cauda;
  document.querySelectorAll('.pal-cauda-btn').forEach(btn => {
    const ativo = btn.dataset.cauda === cauda;
    btn.classList.toggle('active', ativo);
    if (ativo) {
      btn.className = 'pal-cauda-btn active text-xs font-bold px-3 py-1 rounded-full border bg-gray-900 text-white shadow-sm';
    } else {
      const cor = btn.dataset.cauda === 'Cauda Curta' ? 'text-amber-800 border-amber-300 hover:bg-amber-50' : (btn.dataset.cauda === 'Cauda Longa' ? 'text-emerald-800 border-emerald-300 hover:bg-emerald-50' : (btn.dataset.cauda === 'Cauda Média' ? 'text-blue-800 border-blue-300 hover:bg-blue-50' : 'text-gray-700 hover:bg-gray-50'));
      btn.className = `pal-cauda-btn text-xs font-bold px-3 py-1 rounded-full border bg-white ${cor}`;
    }
  });
  renderPalavrasTabela();
}

function copiarPalavrasFiltradas() {
  const busca = palChave(document.getElementById('palavrasBusca').value);
  const produto = document.getElementById('palavrasProduto').value;
  const intencao = document.getElementById('palavrasIntencao').value;
  const cauda = (document.getElementById('palavrasCauda')?.value || PalavrasState.filtroCauda || '');
  const maxima = document.getElementById('palavrasMaxima').checked;
  const lista = palEstudo().filter(t => 
    (!busca || palChave(t.termo).includes(busca)) && 
    (!produto || t.produto === produto) && 
    (!intencao || t.intencao === intencao) && 
    (!cauda || t.cauda === cauda) && 
    (!maxima || t.prioridade === 'Máxima')
  );
  if (!lista.length) { mostrarToast('Nenhuma palavra encontrada com esses filtros.', 'erro'); return; }
  const texto = lista.map(t => `${t.termo}	${t.cauda || ''}	${t.mg || 0}	${t.produto || ''}`).join('\n');
  copiarTexto(texto, `${lista.length} palavras copiadas para a área de transferência!`);
}

function renderPalavrasResumo() {
  const alvo = document.getElementById('palavrasResumo');
  if (!alvo) return;
  const ficha = PalavrasState.ficha?.health?.keywords?.[0];
  const estudo = [...palEstudo()].sort((a, b) => (b.mg || 0) - (a.mg || 0))[0];
  const site = PalavrasState.site?.dados?.buscas?.length ? [...PalavrasState.site.dados.buscas].sort((a, b) => b.impressoes - a.impressoes)[0] : null;
  const item = (rotulo, termo, detalhe) => `<div><p>${rotulo}</p><strong>${termo ? escaparHtml(termo) : '-'}</strong><span>${detalhe}</span></div>`;
  const curtas = palEstudo().filter(t => t.cauda === 'Cauda Curta').length;
  const longas = palEstudo().filter(t => t.cauda === 'Cauda Longa').length;
  const medias = palEstudo().filter(t => t.cauda === 'Cauda Média').length;
  alvo.innerHTML = item('Mais digitada na ficha', ficha?.term, ficha ? `${palNum(ficha.count)} pessoas em 3 meses` : 'aguardando a ficha')
    + item('Mais vista no site', site?.busca, site ? `${palNum(site.impressoes)} aparições` : 'Search Console sem leitura')
    + item('Maior volume em MG', estudo?.termo, estudo ? `${palNum(estudo.mg)} buscas por mês` : '')
    + item('Divisão por Cauda', `${curtas} curtas · ${longas} longas`, `${medias} cauda média catalogadas`)
    + item('Palavras no estudo', String(palEstudo().length), `${palEstudo().filter(t => t.prioridade === 'Máxima').length} com prioridade máxima`);
}

function testarPosicaoRapida(termo) {
  const input = document.getElementById('rankCheckInput');
  if (input) {
    input.value = termo;
    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    consultarPosicaoTermo(termo);
  }
}

async function consultarPosicaoTermo(termoForcado) {
  const input = document.getElementById('rankCheckInput');
  const query = (termoForcado || input?.value || '').trim();
  if (!query) {
    mostrarToast('Digite uma palavra-chave para verificar a posição.', 'erro');
    input?.focus();
    return;
  }
  const btn = document.getElementById('btnRankCheck');
  const resultBox = document.getElementById('rankCheckResult');
  if (!resultBox) return;

  const originalBtnHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando no Google...';
  }

  resultBox.classList.remove('hidden');
  resultBox.innerHTML = `
    <div class="p-4 bg-white rounded-xl border border-gray-200 shadow-sm flex items-center gap-3">
      <i class="fas fa-spinner fa-spin text-green-700 text-xl"></i>
      <div>
        <p class="font-bold text-gray-900 text-sm">Consultando posição de "${escaparHtml(query)}" no Google...</p>
        <p class="text-[11px] text-gray-500">Mapeando estabelecimentos e ranking local em Varginha/MG...</p>
      </div>
    </div>
  `;

  try {
    const resp = await fetch('/api/marketing/keyword-position', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const data = await resp.json();
    if (!data.ok) throw new Error(data.message || 'Falha ao consultar posição');

    const pos = data.position;
    let posBadge = '';
    let posDesc = '';
    if (pos === 1) {
      posBadge = '<span class="px-3.5 py-1.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1.5 shadow-sm"><i class="fas fa-trophy text-amber-500"></i> 1º LUGAR NO GOOGLE!</span>';
      posDesc = 'A Speed Financeira lidera as buscas locais no centro de Varginha para este termo!';
    } else if (pos && pos <= 3) {
      posBadge = `<span class="px-3.5 py-1.5 rounded-full text-xs font-black bg-green-100 text-green-900 border border-green-300 flex items-center gap-1.5 shadow-sm"><i class="fas fa-star text-amber-500"></i> ${pos}º LUGAR (TOP 3 LOCAL)</span>`;
      posDesc = 'A Speed aparece no Local Pack principal (os 3 primeiros resultados do Google Maps).';
    } else if (pos && pos <= 10) {
      posBadge = `<span class="px-3.5 py-1.5 rounded-full text-xs font-black bg-blue-100 text-blue-900 border border-blue-300 flex items-center gap-1.5 shadow-sm"><i class="fas fa-check-circle text-blue-600"></i> ${pos}º LUGAR (1ª PÁGINA)</span>`;
      posDesc = 'A Speed está na 1ª página do Google Maps/Local. Com mais avaliações e posts com GPS, pode avançar para o Top 3!';
    } else if (pos && pos <= 20) {
      posBadge = `<span class="px-3.5 py-1.5 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1.5 shadow-sm"><i class="fas fa-arrow-up text-amber-600"></i> ${pos}º LUGAR</span>`;
      posDesc = 'A Speed aparece no ranking local, mas abaixo dos 10 primeiros. Oportunidade de otimização!';
    } else {
      posBadge = '<span class="px-3.5 py-1.5 rounded-full text-xs font-black bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1.5 shadow-sm"><i class="fas fa-eye-slash text-gray-500"></i> Fora dos 20 primeiros</span>';
      posDesc = 'A loja ainda não tem presença orgânica destacada para esta busca em Varginha.';
    }

    const rivalsHtml = (data.topCompetitors || []).map((c, i) => {
      const isSpeed = /speed/i.test(c.name);
      return `
        <div class="flex items-center justify-between py-1.5 px-2.5 rounded ${isSpeed ? 'bg-green-100 text-green-950 font-bold border border-green-300' : 'hover:bg-gray-100'} text-xs">
          <div class="flex items-center gap-2 truncate">
            <span class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${i === 0 ? 'bg-amber-400 text-amber-950 shadow-xs' : 'bg-gray-200 text-gray-700'}">${i + 1}º</span>
            <span class="truncate ${isSpeed ? 'text-green-950 font-black' : 'text-gray-800'}">${escaparHtml(c.name)} ${isSpeed ? '⭐ (Sua Loja)' : ''}</span>
          </div>
          <span class="text-[10px] text-gray-500 truncate max-w-[180px]">${escaparHtml(c.address || '')}</span>
        </div>
      `;
    }).join('');

    const geogridBtn = data.inGeoGrid ? 
      '<span class="text-[11px] font-bold text-green-800 bg-green-50 px-3 py-1.5 rounded-lg border border-green-300 flex items-center gap-1.5"><i class="fas fa-check text-green-600"></i> Monitorado em 25 bairros no GeoGrid</span>' :
      `<button type="button" onclick="adicionarTermoGeoGrid('${escaparHtml(query)}')" class="px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"><i class="fas fa-plus-circle"></i> Adicionar ao Monitoramento GeoGrid (25 bairros)</button>`;

    resultBox.innerHTML = `
      <div class="p-5 bg-white rounded-xl border border-gray-200 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <span class="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Resultado da Pesquisa Local</span>
            <h4 class="text-base font-black text-gray-900 flex items-center gap-2 mt-0.5">
              "${escaparHtml(query)}"
            </h4>
            <p class="text-xs text-gray-600 mt-0.5">${posDesc}</p>
          </div>
          <div>
            ${posBadge}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <p class="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <i class="fas fa-list-ol text-green-700"></i> Top Concorrentes em Varginha:
            </p>
            <div class="space-y-1 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
              ${rivalsHtml || '<p class="text-xs text-gray-500">Nenhum concorrente listado.</p>'}
            </div>
          </div>

          <div class="bg-gray-50 p-3.5 rounded-lg border border-gray-100 flex flex-col justify-between">
            <div>
              <p class="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <i class="fas fa-chart-line text-blue-600"></i> Cobertura & Inteligência Local
              </p>
              <ul class="text-xs space-y-1.5 text-gray-700">
                <li>• <strong>Líder da busca:</strong> ${escaparHtml(data.leader?.name || 'Não identificado')}</li>
                <li>• <strong>Ponto de referência:</strong> Centro de Varginha (Rua Santa Cruz, 696)</li>
                <li>• <strong>Fonte da medição:</strong> ${data.source === 'places_api_live' ? 'Google Places API (Ao Vivo)' : (data.source === 'geogrid_history' ? 'Última medição do GeoGrid' : 'Benchmark Local Varginha')}</li>
              </ul>
            </div>
            <div class="mt-4 pt-3 border-t border-gray-200 flex items-center justify-between">
              ${geogridBtn}
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    resultBox.innerHTML = `
      <div class="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
        <i class="fas fa-exclamation-triangle text-red-500 text-sm"></i>
        <span>Não foi possível consultar a posição no momento: ${escaparHtml(err.message)}</span>
      </div>
    `;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalBtnHtml;
    }
  }
}

async function adicionarTermoGeoGrid(termo) {
  try {
    const resp = await fetch('/api/marketing/geogrid/add-term', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ term: termo })
    });
    const data = await resp.json();
    if (!data.ok) throw new Error(data.message || 'Falha ao adicionar termo');
    mostrarToast(`Termo "${termo}" adicionado ao GeoGrid com sucesso!`, 'sucesso');
    consultarPosicaoTermo(termo);
  } catch (err) {
    mostrarToast(`Erro ao adicionar termo ao GeoGrid: ${err.message}`, 'erro');
  }
}

function setupPalavras() {
  if (!document.getElementById('tab-palavras')) return;
  const opcoes = (id, valores, todos) => { 
    const el = document.getElementById(id);
    if (el) el.innerHTML = `<option value="">${todos}</option>` + valores.map(v => `<option>${escaparHtml(v)}</option>`).join('');
  };
  opcoes('palavrasProduto', PAL_PRODUTOS.filter(p => palEstudo().some(t => t.produto === p)), 'Todos');
  opcoes('palavrasIntencao', [...new Set(palEstudo().map(t => t.intencao).filter(Boolean))].sort(), 'Todas');
  ['palavrasBusca', 'palavrasProduto', 'palavrasIntencao', 'palavrasCauda', 'palavrasOrdem', 'palavrasMaxima'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', renderPalavrasTabela);
  });
  const f = window.SPEED_PALAVRAS?.fontes;
  if (f) {
    const fonteEl = document.getElementById('palavrasFonte');
    if (fonteEl) fonteEl.textContent = `${palEstudo().length} palavras catalogadas. Fontes: ${f.volumes}; ${f.planner}.`;
  }
  renderPalavrasDestaques(); renderPalavrasTabela(); renderPalavrasResumo();
}


async function carregarPalavras() {
  if (!document.getElementById('tab-palavras')) return;
  const semServidor = 'Abra o painel pelo Nexcafe (Speed Marketing), logado como administrador, para ver as buscas reais.';
  await Promise.all([
    geogridApi('/api/marketing/ficha-saude').then(r => { PalavrasState.ficha = r.ficha; }).catch(() => { PalavrasState.erroFicha = semServidor; }),
    geogridApi('/api/marketing/search-console').then(r => { PalavrasState.site = r.sc; }).catch(() => { PalavrasState.erroSite = semServidor; })
  ]);
  renderPalavrasFicha(); renderPalavrasSite(); renderPalavrasResumo();
}

// Autorizar o Search Console: o mesmo pedido de "Conectar de novo" da aba Google, que agora inclui a leitura do Search Console.
async function palavrasAcao(acao) {
  if (PalavrasState.ocupado) return;
  if (acao === 'autorizar') {
    const janela = window.open('', '_blank'); // abre antes do await: o navegador bloqueia janela aberta depois
    try {
      const resposta = await geogridApi('/api/marketing/gmb-api/connect', {});
      if (janela) janela.location = resposta.url; else window.location.href = resposta.url;
      PalavrasState.mensagem = 'Autorize na aba do Google que abriu. Quando voltar, as buscas são conferidas sozinhas.';
      PalavrasState.aguardando = true;
    } catch (erro) { if (janela) janela.close(); PalavrasState.mensagem = `${erro.message}.`; }
    renderPalavrasSite();
    return;
  }
  PalavrasState.ocupado = true; PalavrasState.mensagem = ''; renderPalavrasSite();
  try {
    PalavrasState.site = (await geogridApi('/api/marketing/search-console/run', {})).sc;
    PalavrasState.aguardando = false;
  } catch (erro) {
    PalavrasState.mensagem = /autoriz|scope|permiss/i.test(erro.message) ? 'O Google ainda não liberou a leitura. Confira se marcou a caixa do Search Console na tela de autorização.' : `${erro.message}.`;
    try { PalavrasState.site = (await geogridApi('/api/marketing/search-console')).sc; } catch { }
  }
  PalavrasState.ocupado = false;
  renderPalavrasSite(); renderPalavrasResumo();
}

document.addEventListener('DOMContentLoaded', () => {
  setupPalavras(); carregarPalavras();
  document.getElementById('palavrasSite')?.addEventListener('click', ev => { const botao = ev.target.closest('[data-palavras]'); if (botao) palavrasAcao(botao.dataset.palavras); });
  // Volta da aba do Google: o servidor já leu o Search Console ao receber a autorização.
  window.addEventListener('focus', () => {
    if (!PalavrasState.aguardando || PalavrasState.ocupado) return;
    setTimeout(async () => {
      try { PalavrasState.site = (await geogridApi('/api/marketing/search-console')).sc; } catch { return; }
      if (PalavrasState.site?.dados) { PalavrasState.aguardando = false; PalavrasState.mensagem = ''; }
      renderPalavrasSite(); renderPalavrasResumo();
    }, 4000);
  });
});
