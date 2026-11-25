"use strict";
// Banco de dúvidas da Speed Financeira: junta as dúvidas marcadas nos contatos (balcão, WhatsApp,
// stories) com as buscas da ficha do Google e sugere as caixinhas de pergunta da semana.

const semAcento = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Temas fixos: o atendente marca com 1 toque; o texto livre guarda as palavras do cliente.
const TEMAS = [
  { key: "quanto", label: "Quanto consigo liberar", re: /quanto (libera|consigo|da|sai|posso pegar|pego)|valor liberado|simula/ },
  { key: "margem", label: "Margem consignável", re: /margem/ },
  { key: "negativado", label: "Nome sujo / negativado", re: /nome sujo|negativad|serasa|\bspc\b|restricao/ },
  { key: "taxa", label: "Taxa de juros e parcela", re: /taxa|juros|parcela|\bcet\b/ },
  { key: "documentos", label: "Documentos necessários", re: /documento|precisa levar|comprovante|contracheque|holerite/ },
  { key: "prazo", label: "Prazo para o dinheiro cair", re: /quanto tempo|prazo|cai na conta|demora|quando cai/ },
  { key: "portabilidade", label: "Portabilidade / trocar de banco", re: /portabilidade|trocar de banco|outro banco|transferir o emprestimo/ },
  { key: "refin", label: "Refinanciamento / troco", re: /refin|troco|renovar/ },
  { key: "folha", label: "Desconto em folha", re: /folha|desconta|desconto/ },
  { key: "golpe", label: "Golpe e segurança", re: /golpe|fraude|confiavel|e seguro|nao pedi|sem eu pedir/ },
  { key: "quem-pode", label: "Quem pode fazer / idade", re: /idade|quem pode|tenho direito|posso fazer|pode fazer/ },
  { key: "outra", label: "Outra dúvida", re: null }
];
const TEMA_KEYS = new Set(TEMAS.map(t => t.key));

/** Temas reconhecidos num texto (mensagem do cliente ou termo de busca). */
function temasDoTexto(texto) {
  const t = semAcento(texto).replace(/\s+/g, " ");
  return t ? TEMAS.filter(tema => tema.re && tema.re.test(t)).map(tema => tema.key) : [];
}

/** Mantém só temas válidos, sem repetir. */
function limparTemas(lista) {
  return [...new Set((Array.isArray(lista) ? lista : [lista]).map(String).filter(k => TEMA_KEYS.has(k)))];
}

/**
 * Ranking do período: contatos com cada dúvida, frases reais dos clientes e buscas do Google.
 * @param {{ leads?: object[], buscas?: {term: string, count: number}[], dias?: number, agora?: number }} dados
 */
function rankingDuvidas({ leads = [], buscas = [], dias = 7, agora = Date.now() } = {}) {
  const desde = agora - dias * 86400000;
  const por = new Map(TEMAS.map(t => [t.key, { key: t.key, label: t.label, contatos: 0, frases: [], produtos: {}, buscas: 0, termos: [] }]));
  for (const lead of leads) {
    const quando = Date.parse(lead.duvidasAt || lead.createdAt || "");
    if (!(quando >= desde) || !lead.duvidas?.length) continue;
    for (const key of limparTemas(lead.duvidas)) {
      const item = por.get(key);
      item.contatos++;
      if (lead.product) item.produtos[lead.product] = (item.produtos[lead.product] || 0) + 1;
      if (lead.duvidaTexto && item.frases.length < 5) item.frases.push(lead.duvidaTexto);
    }
  }
  for (const busca of buscas) {
    for (const key of temasDoTexto(busca.term)) {
      const item = por.get(key);
      item.buscas += Number(busca.count) || 0;
      if (item.termos.length < 5) item.termos.push(busca.term);
    }
  }
  const temas = [...por.values()]
    .map(item => ({ ...item, produto: Object.entries(item.produtos).sort((a, b) => b[1] - a[1])[0]?.[0] || "" }))
    .filter(item => item.contatos || item.buscas)
    .sort((a, b) => b.contatos - a.contatos || b.buscas - a.buscas);
  const sugestoes = temas.filter(t => t.key !== "outra").slice(0, 3).map(t => ({
    tema: t.label, produto: t.produto,
    pergunta: t.frases[0] || "",
    motivo: t.contatos ? `${t.contatos} contato(s) perguntaram nos últimos ${dias} dias` : `${t.buscas} busca(s) no Google no último mês`
  }));
  return { dias, temas, sugestoes };
}

module.exports = { TEMAS, temasDoTexto, limparTemas, rankingDuvidas };
