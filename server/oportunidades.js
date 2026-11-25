// Fila de oportunidades da Pesquisa SEO (marketing/index.html, aba Pesquisa SEO).
// Uma linha por ação, com serviço, evidência e data da leitura, tirada só do que o Nexcafe já mede:
// saúde da ficha, diretórios (NAP), GeoGrid, Search Console, toques no WhatsApp do site e funil da financeira.
// Quando a próxima leitura mostra o problema resolvido, a linha some sozinha (verificada pela própria medição).
// Prioridade 1: impede o contato ou arrisca a ficha. 2: presença e busca dos serviços prioritários. 3: o resto.

const SERVICOS = ["Consignado CLT", "Consignado INSS", "Portabilidade e refinanciamento", "Antecipação FGTS", "Veículos", "Ficha do Google", "Geral"];
const DAY = 86400_000;
const semAcento = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Serviço de uma busca, página ou termo (prioridade da Speed: CLT, INSS, portabilidade/refin; FGTS pontual).
function servicoDe(texto) {
  const t = semAcento(texto);
  if (/\bclt\b|carteira assinada|trabalhador/.test(t)) return "Consignado CLT";
  if (/portabilidade|refinanc|refin\b|troco/.test(t)) return "Portabilidade e refinanciamento";
  if (/fgts|saque-aniversario|saque aniversario/.test(t)) return "Antecipação FGTS";
  if (/veicul|carro|moto|auto equity|garantia de veiculo/.test(t)) return "Veículos";
  if (/consignado|inss|aposentad|pension|bpc|loas|rcc|rmc|beneficio|13|decimo/.test(t)) return "Consignado INSS";
  return "Geral";
}

// Data pura ("2026-11-20") é o dia em si; com hora, converte para o fuso de Varginha.
const dataCurta = iso => {
  const pura = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (pura) return `${pura[3]}/${pura[2]}`;
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }) : "";
};
const horaCurta = iso => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).replace(":", "h");
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Feriados nacionais de data fixa e vésperas em que o comércio costuma mudar o horário.
const FERIADOS = [["01-01", "Ano-Novo"], ["04-21", "Tiradentes"], ["05-01", "Dia do Trabalho"], ["09-07", "Independência"], ["10-12", "Nossa Senhora Aparecida"], ["11-02", "Finados"], ["11-15", "Proclamação da República"], ["11-20", "Consciência Negra"], ["12-24", "véspera de Natal"], ["12-25", "Natal"], ["12-31", "véspera de Ano-Novo"]];
function proximosFeriados(agora, dias = 45) {
  const hoje = new Date(agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) + "T12:00:00-03:00");
  const lista = [];
  for (const ano of [hoje.getFullYear(), hoje.getFullYear() + 1]) {
    for (const [md, nome] of FERIADOS) {
      const d = new Date(`${ano}-${md}T12:00:00-03:00`);
      const falta = Math.round((d - hoje) / DAY);
      if (falta >= 0 && falta <= dias) lista.push({ data: d.toISOString().slice(0, 10), nome, falta });
    }
  }
  return lista.sort((a, b) => a.falta - b.falta);
}

function daFicha(health, agora) {
  if (!health || !Array.isArray(health.checks)) return [];
  const falha = id => health.checks.find(c => c.id === id && c.status === "fail");
  const desconhecido = id => health.checks.find(c => c.id === id && c.status === "unknown");
  const base = { servico: "Ficha do Google", lidoEm: health.at, fonte: "Saúde da ficha", aba: "gmb" };
  const itens = [];
  const nome = falha("name_keywords");
  if (nome) itens.push({ ...base, id: "ficha-nome", prioridade: 1, grupo: "Contato e ficha", acao: "Tirar serviço e cidade do nome da ficha", evidencia: nome.detail, dono: "Dono da ficha" });
  if (falha("special_hours")) {
    const feriados = proximosFeriados(agora);
    const prox = feriados[0];
    itens.push({ ...base, id: "ficha-horario-especial", prioridade: prox && prox.falta <= 7 ? 1 : 2, grupo: "Contato e ficha", acao: "Cadastrar o horário dos feriados na ficha",
      evidencia: prox ? `Nenhum horário especial cadastrado. Próximas datas: ${feriados.slice(0, 4).map(f => `${dataCurta(f.data)} (${f.nome})`).join(", ")}; a primeira é ${prox.falta === 0 ? "hoje" : prox.falta === 1 ? "amanhã" : `em ${prox.falta} dias`}.` : "Nenhum horário especial cadastrado.",
      dono: "Dono da ficha" });
  }
  const aval = falha("new_reviews");
  if (aval) itens.push({ ...base, id: "ficha-avaliacoes", prioridade: 2, grupo: "Presença no Maps", acao: "Pedir avaliação a cada contrato pago", evidencia: aval.detail, dono: "Balcão" });
  const post = falha("recent_post");
  if (post) itens.push({ ...base, id: "ficha-post", prioridade: 2, grupo: "Presença no Maps", acao: "Publicar o post da semana na ficha", evidencia: post.detail, dono: "Marketing" });
  const foto = falha("recent_photo");
  if (foto) itens.push({ ...base, id: "ficha-foto", prioridade: 3, grupo: "Presença no Maps", acao: "Subir uma foto nova da loja ou do atendimento", evidencia: foto.detail, dono: "Marketing" });
  const utm = falha("website_utm");
  if (utm) itens.push({ ...base, id: "ficha-utm", prioridade: 3, grupo: "Medição", acao: "Trocar o link do site na ficha por um com UTM", evidencia: utm.detail, dono: "Dono da ficha" });
  const apis = ["verification", "place_action_link"].map(desconhecido).filter(Boolean);
  if (apis.length) itens.push({ ...base, id: "ficha-apis", prioridade: 3, grupo: "Medição", acao: "Ligar no Google Cloud as APIs que leem verificação e links de ação", evidencia: apis.map(c => String(c.detail).replace(/\.?$/, ".")).join(" "), dono: "Dono da conta Google" });
  return itens;
}

function dosDiretorios(nap) {
  if (!nap || !Array.isArray(nap.results)) return [];
  return nap.results.flatMap(r => {
    const base = { servico: "Geral", lidoEm: nap.at, fonte: "Diretórios (NAP)", aba: "gmb", dono: "Dono da ficha", grupo: "Contato e ficha" };
    if (r.oldPhone) return [{ ...base, id: `nap-${r.id}`, prioridade: 1, acao: `Trocar o telefone antigo no ${r.name}`, evidencia: `O ${r.name} ainda mostra o (35) 3113-0458, que está desativado. Quem liga por ali não fala com a loja.`, link: r.url }];
    if (r.result === "mismatch") {
      const campos = Object.entries(r.fields || {}).filter(([, v]) => v === "mismatch").map(([k]) => ({ name: "nome", phone: "telefone", address: "endereço" }[k] || k));
      return [{ ...base, id: `nap-${r.id}`, prioridade: 2, acao: `Corrigir ${campos.join(" e ") || "os dados"} no ${r.name}`, evidencia: `Divergente do cadastro oficial: ${campos.join(", ") || "dados"}.`, link: r.url }];
    }
    return [];
  });
}

// GeoGrid: só compara leituras do mesmo período do dia (a posição muda da tarde para a noite).
const periodo = iso => { const h = Number(new Date(iso).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })); return h < 12 ? "manhã" : h < 18 ? "tarde" : "noite"; };
const TERMO_SERVICO = { "empréstimo consignado": "Consignado INSS", "antecipação fgts": "Antecipação FGTS" };
function doGeogrid(runs) {
  if (!Array.isArray(runs) || !runs.length) return [];
  const ultima = runs.at(-1);
  const comparavel = runs.slice(0, -1).reverse().find(r => periodo(r.at) === periodo(ultima.at));
  return (ultima.terms || []).flatMap(t => {
    const ranks = t.cells.map(c => c.rank);
    const top3 = ranks.filter(r => r && r <= 3).length;
    const n = ranks.length;
    if (top3 >= Math.ceil(n * 0.8)) return [];
    const quarto = ranks.filter(r => r === 4).length;
    const lideres = new Map();
    for (const c of t.cells) if (c.leader) lideres.set(c.leader, (lideres.get(c.leader) || 0) + 1);
    const [liderId, liderPontos] = [...lideres.entries()].sort((a, b) => b[1] - a[1])[0] || [];
    const lider = liderId ? (ultima.names?.[liderId] || "outra empresa") : "";
    let comparacao = "Ainda não há leitura anterior no mesmo período do dia para comparar.";
    if (comparavel) {
      const tc = (comparavel.terms || []).find(x => x.term === t.term);
      if (tc) {
        const top3c = tc.cells.filter(c => c.rank && c.rank <= 3).length;
        comparacao = `Na leitura comparável (${dataCurta(comparavel.at)} às ${horaCurta(comparavel.at)}) eram ${top3c} de ${tc.cells.length} no top 3.`;
      }
    }
    const servico = TERMO_SERVICO[t.term] || "Geral";
    return [{ id: `geogrid-${semAcento(t.term).replace(/[^a-z0-9]+/g, "-")}`, prioridade: ["Consignado INSS", "Geral"].includes(servico) && t.term !== "financeira" ? 2 : 3, grupo: "Presença no Maps", servico,
      acao: `Entrar no top 3 do Maps em "${t.term}"`,
      evidencia: `${top3} de ${n} pontos no top 3${quarto ? `, ${quarto} em 4º lugar` : ""} (${dataCurta(ultima.at)} às ${horaCurta(ultima.at)}, ${periodo(ultima.at)}).${lider ? ` Quem mais lidera: ${lider} (${liderPontos} pontos).` : ""} ${comparacao}`,
      lidoEm: ultima.at, fonte: "GeoGrid", aba: "palavras", sub: "posicoes", dono: "Marketing" }];
  });
}

// Search Console: buscas com aparição perto da primeira página são as de ganho mais rápido.
// Buscas pelo nome da loja ficam de fora (quem já procura a Speed acha). Busca que aparece em mais de uma
// página vira um item só: escolher a página dona e concentrar o conteúdo nela.
const ORDEM_SERVICO = s => { const i = SERVICOS.indexOf(s); return i < 0 ? 99 : i; };
const fmtPos = b => `posição ${b.posicao.toFixed(1).replace(".", ",")}, ${b.impressoes} aparições`;
function doSearchConsole(dados, limite = 6) {
  if (!dados || !Array.isArray(dados.paginas)) return [];
  const prioritarios = new Set(["Consignado CLT", "Consignado INSS", "Portabilidade e refinanciamento"]);
  const periodoSc = `(${dataCurta(dados.inicio)} a ${dataCurta(dados.fim)})`;
  const caminhoDe = url => String(url).replace(/^https?:\/\/[^/]+/, "") || "/";
  const nomeDe = c => (c === "/" ? "a home" : c);
  // Busca forte do mercado (empréstimo, financeira, crédito) sem serviço específico: briga pela liderança.
  const cabeca = b => /emprestimo|financeira|credito/.test(semAcento(b));
  const candidatas = dados.paginas.map(p => ({
    pagina: p.pagina, caminho: caminhoDe(p.pagina),
    perto: (p.buscas || []).filter(b => b.posicao >= 4 && b.posicao <= 20 && b.impressoes >= 3 && !/\bspeed\b|\bsped\b/.test(semAcento(b.busca))).sort((a, b) => b.impressoes - a.impressoes)
  })).filter(c => c.perto.length);
  const porBusca = new Map();
  for (const c of candidatas) { const k = semAcento(c.perto[0].busca); if (!porBusca.has(k)) porBusca.set(k, []); porBusca.get(k).push(c); }
  return [...porBusca.values()].map(grupo => {
    const busca = grupo[0].perto[0].busca;
    const servico = servicoDe(busca + " " + grupo.map(g => g.caminho).join(" "));
    const prioridade = prioritarios.has(servico) || (servico === "Geral" && cabeca(busca)) ? 2 : 3;
    const peso = grupo.reduce((s, g) => s + g.perto.reduce((t, b) => t + b.impressoes, 0), 0);
    const base = { prioridade, grupo: "Busca no Google", servico, lidoEm: dados.at, fonte: "Search Console", aba: "palavras", sub: "estudo", dono: "Marketing", peso };
    if (grupo.length > 1) {
      return { ...base, id: `sc-busca-${semAcento(busca).replace(/[^a-z0-9]+/g, "-")}`,
        acao: `Concentrar "${busca}" numa página só`,
        evidencia: `${grupo.length} páginas disputam a mesma busca: ${grupo.map(g => `${nomeDe(g.caminho)} (${fmtPos(g.perto[0])})`).join("; ")} ${periodoSc}. Escolha a página dona, junte o conteúdo nela e redirecione as outras (confira antes se já não há redirecionamento).` };
    }
    const g = grupo[0];
    return { ...base, id: `sc-${g.caminho}`, link: g.pagina,
      acao: `Revisar ${nomeDe(g.caminho)} para "${busca}"`,
      evidencia: `${g.perto.slice(0, 3).map(b => `"${b.busca}": ${fmtPos(b)}`).join("; ")} ${periodoSc}. Responder a dúvida logo no início e deixar o título com o termo pode trazer para a primeira página.` };
  }).sort((a, b) => a.prioridade - b.prioridade || b.peso - a.peso).slice(0, limite).map(({ peso, ...item }) => item);
}

// Serviço prioritário sem nenhuma página aparecendo no Google: a página dele não está sendo encontrada.
const PAGINA_DO_SERVICO = { "Consignado CLT": "/credito-trabalhador-clt.html", "Consignado INSS": "/consignado.html", "Portabilidade e refinanciamento": "/portabilidade.html" };
function pilotoClt(dados) {
  const origem = "https://speedfinanceira.com.br";
  const caminho = PAGINA_DO_SERVICO["Consignado CLT"];
  const resultado = { url: origem + caminho, periodo: null, comercial: null, artigos: [] };
  if (!Array.isArray(dados?.paginas)) return resultado;
  resultado.periodo = { inicio: dados.inicio, fim: dados.fim };
  resultado.comercial = { impressoes: 0, cliques: 0 };
  const artigos = new Map();
  for (const pagina of dados.paginas) {
    let url;
    try { url = new URL(pagina.pagina, origem); } catch { continue; }
    if (!["http:", "https:"].includes(url.protocol) || url.hostname.replace(/^www\./, "") !== "speedfinanceira.com.br") continue;
    const path = url.pathname.replace(/\/$/, "");
    const buscas = pagina.buscas || [];
    let destino = resultado.comercial;
    if (path !== caminho) {
      if (!path.startsWith("/blog/") || !(servicoDe(path) === "Consignado CLT" || buscas.some(b => b.impressoes > 0 && servicoDe(b.busca) === "Consignado CLT"))) continue;
      destino = artigos.get(path) || { caminho: path, impressoes: 0, cliques: 0 };
      artigos.set(path, destino);
    }
    for (const metrica of ["impressoes", "cliques"]) {
      destino[metrica] += pagina[metrica] ?? buscas.reduce((s, b) => s + (b[metrica] || 0), 0);
    }
  }
  resultado.artigos = [...artigos.values()].sort((a, b) => b.impressoes - a.impressoes);
  return resultado;
}

function servicosSemAparicao(dados) {
  if (!dados || !Array.isArray(dados.paginas)) return [];
  const caminhoDe = url => String(url).replace(/^https?:\/\/[^/]+/, "") || "/";
  return Object.entries(PAGINA_DO_SERVICO).flatMap(([servico, pagina]) => {
    const encontrado = dados.paginas.some(p => {
      const buscas = p.buscas || [];
      const total = p.impressoes ?? buscas.reduce((soma, b) => soma + (b.impressoes || 0), 0);
      return (total > 0 && servicoDe(caminhoDe(p.pagina)) === servico)
        || buscas.some(b => b.impressoes > 0 && servicoDe(b.busca) === servico);
    });
    if (encontrado) return [];
    return [{ id: `sc-sem-${pagina}`, prioridade: 2, grupo: "Busca no Google", servico,
      acao: `Fazer a página de ${servico} aparecer no Google`,
      evidencia: `A leitura do Search Console não trouxe aparições identificadas para ${servico} de ${dataCurta(dados.inicio)} a ${dataCurta(dados.fim)}. Conferir se ${pagina} está no sitemap e indexada (Inspeção de URL), se o título começa pelo serviço e se ela recebe links da home e dos artigos.`,
      lidoEm: dados.at, fonte: "Search Console", aba: "palavras", sub: "estudo", link: `https://speedfinanceira.com.br${pagina}`, dono: "Marketing" }];
  });
}

// Toques no WhatsApp do site sem contato registrado no funil: a origem do cliente se perde.
function daMedicao(wa, leads, agora) {
  if (!wa || !(wa.total >= 3)) return [];
  const desde = agora.getTime() - (wa.dias || 30) * DAY;
  const doSite = (leads || []).filter(l => l.source === "Site" && Date.parse(l.createdAt) >= desde).length;
  if (doSite >= Math.ceil(wa.total * 0.3)) return [];
  return [{ id: "medicao-funil", prioridade: 3, grupo: "Medição", servico: "Geral", acao: "Registrar no funil os contatos que chegam pelo site",
    evidencia: `${plural(wa.total, "toque", "toques")} no WhatsApp do site nos últimos ${wa.dias || 30} dias e ${plural(doSite, "contato registrado", "contatos registrados")} com origem Site. Cole a primeira mensagem do cliente em Financeira > Novo contato.`,
    lidoEm: wa.fetchedAt, fonte: "WhatsApp do site e funil", dono: "Balcão", destino: "financeira" }];
}

function montarFila({ health, nap, geogridRuns, searchConsole, wa, leads, agora = new Date() } = {}) {
  const itens = [...daFicha(health, agora), ...dosDiretorios(nap), ...doGeogrid(geogridRuns), ...servicosSemAparicao(searchConsole), ...doSearchConsole(searchConsole), ...daMedicao(wa, leads, agora)];
  return itens.sort((a, b) => a.prioridade - b.prioridade || ORDEM_SERVICO(a.servico) - ORDEM_SERVICO(b.servico));
}

module.exports = { montarFila, pilotoClt, servicoDe, proximosFeriados, SERVICOS };
