// Fila de oportunidades (aba Pesquisa SEO > Fila de oportunidades).
// Os itens vêm prontos do servidor (server/oportunidades.js): aqui só filtra por serviço e mostra.
const FilaState = { dados: null, servico: '' };
const FILA_GRUPOS = [
  { prioridade: 1, titulo: 'Fazer agora', dica: 'Impede o contato ou arrisca a ficha.' },
  { prioridade: 2, titulo: 'Esta semana', dica: 'Presença no Maps e buscas dos serviços prioritários.' },
  { prioridade: 3, titulo: 'Quando der', dica: 'Ganhos menores e melhorias de medição.' }
];

function filaQuando(iso) {
  if (!iso) return 'sem leitura';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return 'sem leitura';
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às').replace(':', 'h');
}

async function carregarFilaOportunidades() {
  const caixa = document.getElementById('filaOportunidades');
  if (!caixa) return;
  caixa.setAttribute('aria-busy', 'true');
  try {
    const resposta = await fetch('/api/marketing/oportunidades', { cache: 'no-store' });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok || !dados.ok) throw new Error(dados.error || `O servidor respondeu ${resposta.status}`);
    FilaState.dados = dados;
    renderFilaOportunidades();
  } catch (erro) {
    document.getElementById('filaClt').hidden = true;
    document.getElementById('filaServicos').replaceChildren();
    document.getElementById('filaLeituras').replaceChildren();
    FilaState.dados = null;
    caixa.innerHTML = `<p class="fila-erro">Não deu para montar a fila: ${escaparHtml(erro.message)}. Confira se o painel está aberto pelo Nexcafe com o login de administrador.</p>`;
  } finally {
    caixa.removeAttribute('aria-busy');
  }
}

function abrirAcaoFila(id) {
  const item = (FilaState.dados?.itens || []).find(i => i.id === id);
  if (!item || !item.aba) return;
  switchTab(item.aba);
  if (item.sub && typeof abrirPesquisaSeo === 'function') abrirPesquisaSeo(item.sub);
}

const FONTES_FILA = {
  ficha: ['Ficha do Google', '/api/marketing/ficha-saude/run'],
  diretorios: ['Diretórios', '/api/marketing/ficha-saude/nap'],
  geogrid: ['GeoGrid', null],
  searchConsole: ['Search Console', '/api/marketing/search-console/run'],
  whatsapp: ['WhatsApp do site', '/api/wa-cliques/atualizar']
};
const coletasFila = new Set();

function renderMonitorClt(dados, numeros, data) {
  const estado = dados.monitorClt;
  const avisos = [];
  if (dados.precisaConectar || /invalid_grant|revogad|reconect|conectar de novo|invalid credentials/i.test(dados.erroSearchConsole || estado?.erro?.mensagem || '')) avisos.push('Conecte a conta Google na aba Google Meu Negócio.');
  if (dados.erroSearchConsole) avisos.push(dados.erroSearchConsole);
  if (estado?.erro) avisos.push('Não foi possível concluir a verificação. ' + estado.erro.mensagem);
  const blocos = avisos.map(aviso => '<p class="fila-erro">' + escaparHtml(aviso) + '</p>');
  if (!estado) return blocos.join('') + '<p>Aguardando a primeira verificação automática.</p>';
  if (estado.inspecao) {
    blocos.push('<p><strong>Inspeção do Google</strong> · ' + (estado.inspecao.indexada ? 'Indexada' : 'Fora do índice') +
      ' · ' + filaQuando(estado.inspecao.at) + ' · ' + escaparHtml(estado.inspecao.motivo) + '</p>');
  }
  if (estado.link) blocos.push('<p>Última conferência do artigo ' + escaparHtml(estado.link.artigo) + ' · ' +
    (estado.link.presente ? 'link encontrado' : 'link ausente') + ' · ' + filaQuando(estado.link.at) + '</p>');
  if (estado.tarefa) {
    const tarefa = estado.tarefa;
    const acao = tarefa.tipo === 'link' ? 'Incluir um link para a página de atendimento em ' + tarefa.artigo :
      'Revisar a indexação da página de atendimento no Search Console.';
    blocos.push('<p><strong>Tarefa aberta</strong> · ' + escaparHtml(acao) + ' · desde ' + filaQuando(tarefa.aberta) + '</p>');
  }
  const metrica = m => data(m.inicio) + ' a ' + data(m.fim) + ' · ' + numeros(m) +
    (m.toques == null ? ' · WhatsApp sem leitura para o período' : ' · ' + pluralFila(m.toques, 'toque no WhatsApp', 'toques no WhatsApp'));
  for (const tarefa of [...estado.historico].reverse()) {
    const nome = tarefa.tipo === 'link' ? 'Link confirmado em ' + tarefa.artigo : 'Indexação confirmada';
    blocos.push('<details><summary>' + escaparHtml(nome) + ' · ' + filaQuando(tarefa.encerrada) + '</summary><p>Antes · ' +
      metrica(tarefa.antes) + '</p><p>Depois · ' + (tarefa.depois ? metrica(tarefa.depois) : 'aguardando 28 dias completos de dados') + '</p></details>');
  }
  return blocos.join('');
}

function renderPilotoClt(piloto) {
  const painel = document.getElementById('filaClt');
  painel.hidden = !piloto || Boolean(FilaState.servico && FilaState.servico !== 'Consignado CLT');
  if (painel.hidden) return;
  const data = valor => /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor.split('-').reverse().join('/') : 'data indisponível';
  const numeros = linha => [pluralFila(linha.impressoes, 'aparição', 'aparições'), pluralFila(linha.cliques, 'clique', 'cliques')].join(' · ');
  const periodo = piloto.periodo ? data(piloto.periodo.inicio) + ' a ' + data(piloto.periodo.fim) : '';
  const artigos = piloto.artigos.map(a => '<li>' + escaparHtml(a.caminho) + ' · ' + numeros(a) + '</li>').join('');
  painel.innerHTML = '<h4>Consignado CLT no Google</h4><p>Página de atendimento · ' +
    (piloto.comercial ? numeros(piloto.comercial) : 'sem leitura do Search Console') + '</p>' +
    renderMonitorClt(FilaState.dados, numeros, data) +
    (periodo ? '<small>Buscas retornadas de ' + periodo + '</small>' : '') +
    '<p><a class="fila-link" href="' + escaparHtml(piloto.url) + '" target="_blank" rel="noopener noreferrer">Ver página de CLT ↗</a></p>' +
    (artigos ? '<p>Artigos relacionados (' + piloto.artigos.length + ')</p><ul>' + artigos + '</ul>' :
      (piloto.comercial ? '<small>Nenhum artigo relacionado nesta leitura.</small>' : ''));
}

function pluralFila(n, singular, plural) {
  return Number(n).toLocaleString('pt-BR') + ' ' + (n === 1 ? singular : plural);
}

async function atualizarFonteFila(botao) {
  const chave = botao.dataset.filaColeta;
  if (chave === 'geogrid') { abrirPesquisaSeo('posicoes'); return; }
  if (!FONTES_FILA[chave] || coletasFila.has(chave)) return;
  coletasFila.add(chave);
  botao.disabled = true;
  botao.textContent = 'Atualizando…';
  try {
    await geogridApi(FONTES_FILA[chave][1], {});
    await carregarFilaOportunidades();
  } catch (erro) {
    mostrarToast(erro.message);
  } finally {
    coletasFila.delete(chave);
    const atual = document.querySelector('[data-fila-coleta="' + chave + '"]');
    if (atual) { atual.disabled = false; atual.textContent = 'Atualizar leitura'; }
  }
}

function renderFilaOportunidades() {
  const caixa = document.getElementById('filaOportunidades');
  const filtros = document.getElementById('filaServicos');
  const leituras = document.getElementById('filaLeituras');
  if (!caixa || !FilaState.dados) return;
  const todos = FilaState.dados.itens || [];
  const presentes = (FilaState.dados.servicos || []).filter(s => (s === 'Consignado CLT' && FilaState.dados.pilotoClt) || todos.some(i => i.servico === s));
  if (FilaState.servico && !presentes.includes(FilaState.servico)) FilaState.servico = '';

  if (filtros) {
    const tarefaClt = FilaState.dados.monitorClt?.tarefa ? 1 : 0;
    filtros.innerHTML = [['', `Todos (${todos.length + tarefaClt})`], ...presentes.map(s => [s, `${s} (${todos.filter(i => i.servico === s).length + (s === 'Consignado CLT' ? tarefaClt : 0)})`])]
      .map(([valor, rotulo]) => `<button type="button" data-fila-servico="${escaparHtml(valor)}" aria-pressed="${valor === FilaState.servico}">${escaparHtml(rotulo)}</button>`).join('');
  }

  renderPilotoClt(FilaState.dados.pilotoClt);
  const itens = todos.filter(i => !FilaState.servico || i.servico === FilaState.servico);
  if (!itens.length) {
    const faltam = Object.keys(FONTES_FILA).filter(k => !FilaState.dados.leituras?.[k]);
    const tarefaClt = FilaState.dados.monitorClt?.tarefa && (!FilaState.servico || FilaState.servico === 'Consignado CLT');
    const texto = tarefaClt ? 'Há uma ação no acompanhamento de CLT acima.' : faltam.length === Object.keys(FONTES_FILA).length ? 'Aguardando as primeiras leituras.' :
      faltam.length ? 'Nenhuma ação nas fontes já lidas. Há fontes sem leitura.' : 'Nenhuma ação pendente nas últimas leituras.';
    caixa.innerHTML = '<p class="fila-vazia">' + texto + '</p>';

  } else {
    caixa.innerHTML = FILA_GRUPOS.map(g => {
      const lista = itens.filter(i => i.prioridade === g.prioridade);
      if (!lista.length) return '';
      return `<section class="fila-grupo fila-p${g.prioridade}" aria-label="${g.titulo}">
        <div class="fila-grupo-cabeca"><h4>${g.titulo} <span>${lista.length}</span></h4><p>${g.dica}</p></div>
        <ol class="fila-lista">${lista.map(i => `
          <li class="fila-item">
            <div class="fila-item-corpo">
              <p class="fila-item-topo"><span class="fila-servico">${escaparHtml(i.servico)}</span><span class="fila-fonte">${escaparHtml(i.fonte)} · lido em ${escaparHtml(filaQuando(i.lidoEm))}${i.dono ? ` · ${escaparHtml(i.dono)}` : ''}</span></p>
              <p class="fila-acao">${escaparHtml(i.acao)}</p>
              <p class="fila-evidencia">${escaparHtml(i.evidencia)}</p>
            </div>
            <div class="fila-item-botoes">
              ${i.aba && !(i.servico === 'Consignado CLT' && i.link === FilaState.dados.pilotoClt?.url) ? `<button type="button" class="fila-btn" data-fila-abrir="${escaparHtml(i.id)}">Abrir</button>` : ''}
              ${i.destino === 'financeira' ? '<span class="fila-dica">No Nexcafe: Financeira</span>' : ''}
              ${i.link ? `<a class="fila-link" href="${escaparHtml(i.link)}" target="_blank" rel="noopener noreferrer">${i.link === FilaState.dados.pilotoClt?.url ? 'Ver página de CLT' : i.fonte === 'Diretórios (NAP)' ? 'Ver no diretório' : 'Ver no site'} <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>` : ''}
            </div>
          </li>`).join('')}
        </ol>
      </section>`;
    }).join('');
  }

  if (leituras) {
    const l = FilaState.dados.leituras || {};
    leituras.innerHTML = Object.entries(FONTES_FILA).map(([chave, [nome]]) => {
      const atualizar = !l[chave] || chave === 'searchConsole';
      const rotulo = chave === 'geogrid' ? 'Abrir medição' : 'Atualizar leitura';
      const ocupado = coletasFila.has(chave);
      const botao = '<button type="button" class="fila-link" data-fila-coleta="' + chave + '" aria-label="' + rotulo + ' · ' + nome + '" ' + (ocupado ? 'disabled' : '') + '>' + (ocupado ? 'Atualizando…' : rotulo) + '</button>';
      return '<li><strong>' + nome + '</strong> · ' + filaQuando(l[chave]) + ' ' + (atualizar ? botao : '') + '</li>';
    }).join('');

  }
}

document.addEventListener('click', evento => {
  const coleta = evento.target.closest('[data-fila-coleta]');
  if (coleta) { atualizarFonteFila(coleta); return; }
  const filtro = evento.target.closest('[data-fila-servico]');
  if (filtro) { FilaState.servico = filtro.dataset.filaServico; renderFilaOportunidades(); return; }
  const abrir = evento.target.closest('[data-fila-abrir]');
  if (abrir) abrirAcaoFila(abrir.dataset.filaAbrir);
});
document.addEventListener('DOMContentLoaded', carregarFilaOportunidades);
