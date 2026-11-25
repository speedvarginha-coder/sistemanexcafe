const { pilotoClt } = require("./oportunidades");

function resumo(piloto, wa) {
  const { inicio, fim } = piloto.periodo;
  const caminho = new URL(piloto.url).pathname;
  let toques = null;
  const coleta = Date.parse(wa?.fetchedAt);
  if (Number.isFinite(coleta) && wa.dias && Date.parse(fim) + 86400000 <= coleta
      && Date.parse(inicio) >= coleta - 60 * 86400000) {
    toques = Object.entries(wa.dias).reduce((total, [dia, paginas]) =>
      total + (dia >= inicio && dia <= fim ? Number(paginas[caminho] || 0) : 0), 0);
  }
  return { inicio, fim, ...piloto.comercial, toques };
}

function temLink(html, artigo, comercial) {
  const conteudo = html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  for (const tag of conteudo.matchAll(/<a(?=\s)(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attrs = tag[0].slice(2, -1);
    for (const a of attrs.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      if (a[1].toLowerCase() !== "href") continue;
      try {
        const u = new URL(a[2] ?? a[3] ?? a[4] ?? "", artigo);
        if (["http:", "https:"].includes(u.protocol) && u.hostname.replace(/^www\./, "") === comercial.hostname
            && u.pathname.replace(/\/$/, "") === comercial.pathname) return true;
      } catch { /* Link inválido no artigo. */ }
    }
  }
  return false;
}

async function conferirArtigo(caminho, comercial, siteFetch) {
  const artigo = new URL(caminho, comercial);
  if (artigo.origin !== comercial.origin || !artigo.pathname.startsWith("/blog/")) throw new Error("Endereço de artigo inválido");
  const resposta = await siteFetch(artigo.href, { redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!resposta.ok || !/text\/html/i.test(resposta.headers.get("content-type") || "")) throw new Error("Artigo indisponível para leitura");
  return temLink(await resposta.text(), artigo, comercial);
}

async function acompanhar({ anterior = {}, dados, wa, agora, inspecionar, siteFetch }) {
  const estado = structuredClone(anterior);
  estado.historico ||= [];
  const piloto = pilotoClt(dados);
  const metricas = resumo(piloto, wa);
  for (const tarefa of estado.historico) {
    if (!tarefa.depois && metricas.inicio > tarefa.encerradaDia) tarefa.depois = metricas;
  }
  estado.tentativa = agora;
  estado.erro = null;
  const dia = new Date(agora).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  try {
    if (estado.inspecao?.dia !== dia || (estado.impressoes > 0 && !metricas.impressoes)) {
      const resultado = await inspecionar(piloto.url);
      if (!["PASS", "FAIL", "NEUTRAL"].includes(resultado?.verdict)) throw new Error("Google não informou uma conclusão sobre a indexação");
      estado.inspecao = { dia, at: agora, indexada: resultado.verdict === "PASS", motivo: resultado.coverageState || "" };
    }
    estado.impressoes = metricas.impressoes;
    const pendente = estado.tarefa;
    const fechar = () => {
      estado.historico.push({ ...estado.tarefa, encerrada: agora, encerradaDia: dia, antes: metricas });
      estado.tarefa = null;
    };
    if (pendente?.tipo === "indexacao" && estado.inspecao.indexada) fechar();
    if (!estado.inspecao.indexada) {
      estado.tarefa ||= { tipo: "indexacao", aberta: agora };
      return estado;
    }
    const artigo = estado.tarefa?.artigo || (!metricas.impressoes && piloto.artigos.find(a => a.impressoes > 0)?.caminho);
    if (artigo) {
      const link = await conferirArtigo(artigo, new URL(piloto.url), siteFetch);
      estado.link = { artigo, presente: link, at: agora };
      if (!link) estado.tarefa ||= { tipo: "link", artigo, aberta: agora };
      else if (estado.tarefa?.tipo === "link") fechar();
    }
  } catch (erro) {
    estado.erro = { at: agora, mensagem: String(erro.message).slice(0, 300) };
  }
  return estado;
}

module.exports = { acompanhar };
