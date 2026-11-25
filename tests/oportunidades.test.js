const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { montarFila, pilotoClt, servicoDe, proximosFeriados } = require("../server/oportunidades");
const { createApp } = require("../server/app");

const agora = new Date("2026-11-18T13:00:00Z"); // 10h em Varginha
const celulas = ranks => ranks.map(rank => ({ rank, leader: "lider" }));
const corrida = (at, ranks) => ({ at, names: { lider: "CrediMais" }, terms: [{ term: "empréstimo consignado", cells: celulas(ranks) }] });

test("oportunidades: serviço pela busca e feriados pelo dia de Varginha", () => {
  assert.equal(servicoDe("empréstimo clt varginha"), "Consignado CLT");
  assert.equal(servicoDe("refinanciamento consignado"), "Portabilidade e refinanciamento");
  assert.equal(servicoDe("antecipar fgts via pix"), "Antecipação FGTS");
  assert.equal(servicoDe("o que é rcc no inss"), "Consignado INSS");
  assert.equal(servicoDe("empréstimo varginha"), "Geral");
  assert.deepEqual(proximosFeriados(agora, 10).map(f => [f.data, f.falta]), [["2026-11-20", 2]]);
});

test("oportunidades: o que impede contato vem primeiro e some quando a leitura mostra resolvido", () => {
  const health = { at: "2026-11-17T18:49:42Z", checks: [
    { id: "name_keywords", status: "fail", detail: "Nome com Empréstimo" },
    { id: "special_hours", status: "fail", detail: "Nenhum" },
    { id: "new_reviews", status: "fail", detail: "0 avaliações novas" },
    { id: "recent_post", status: "pass", detail: "ok" }
  ] };
  const nap = { at: "2026-11-13T04:50:08Z", results: [
    { id: "ueni", name: "UENI Web", url: "https://x", result: "mismatch", fields: { phone: "not_found" }, oldPhone: true },
    { id: "eguias", name: "eGuias", url: "https://y", result: "mismatch", fields: { name: "match", phone: "match", address: "mismatch" }, oldPhone: false },
    { id: "ok", name: "Certo", result: "match", fields: {} }
  ] };
  const fila = montarFila({ health, nap, agora });
  assert.deepEqual(fila.map(i => [i.prioridade, i.id]), [
    [1, "ficha-nome"], [1, "ficha-horario-especial"], [1, "nap-ueni"], [2, "ficha-avaliacoes"], [2, "nap-eguias"]
  ]);
  assert.match(fila[1].evidencia, /20\/11 \(Consciência Negra\)/);
  assert.match(fila[1].evidencia, /em 2 dias/);
  assert.match(fila[4].acao, /endereço/);
  assert.ok(fila.every(i => i.lidoEm && i.evidencia && i.servico), "toda linha tem serviço, evidência e data");
  // Próxima leitura com o nome corrigido: a linha some.
  health.checks[0].status = "pass";
  assert.ok(!montarFila({ health, agora }).some(i => i.id === "ficha-nome"));
});

test("oportunidades: GeoGrid compara só com leitura do mesmo período do dia", () => {
  const runs = [
    corrida("2026-11-05T20:43:00Z", Array(25).fill(4)), // 17h43, tarde
    corrida("2026-11-05T22:08:00Z", Array(25).fill(5)), // 19h08, noite
    corrida("2026-11-17T18:50:00Z", [...Array(19).fill(4), ...Array(6).fill(5)]) // 15h50, tarde
  ];
  const [item] = montarFila({ geogridRuns: runs, agora });
  assert.equal(item.servico, "Consignado INSS");
  assert.match(item.evidencia, /0 de 25 pontos no top 3, 19 em 4º lugar \(17\/11 às 15h50, tarde\)/);
  assert.match(item.evidencia, /comparável \(05\/11 às 17h43\)/, "não compara com a leitura da noite");
  assert.match(item.evidencia, /CrediMais/);
  // Termo já no top 3 em quase toda a grade não entra.
  assert.equal(montarFila({ geogridRuns: [corrida("2026-11-17T18:50:00Z", Array(25).fill(1))], agora }).length, 0);
});

test("oportunidades: Search Console sem buscas pela marca e busca repetida vira um item", () => {
  const sc = { at: "2026-11-18T10:00:00Z", inicio: "2026-10-19", fim: "2026-11-15", paginas: [
    { pagina: "https://speedfinanceira.com.br/", buscas: [{ busca: "speed varginha", impressoes: 30, posicao: 4.4 }, { busca: "empréstimo varginha", impressoes: 7, posicao: 4.3 }] },
    { pagina: "https://speedfinanceira.com.br/guia/a.html", buscas: [{ busca: "refinanciamento", impressoes: 8, posicao: 19 }] },
    { pagina: "https://speedfinanceira.com.br/blog/b.html", buscas: [{ busca: "Refinanciamento", impressoes: 6, posicao: 16.8 }] },
    { pagina: "https://speedfinanceira.com.br/blog/longe.html", buscas: [{ busca: "consignado clt", impressoes: 50, posicao: 45 }] }
  ] };
  const fila = montarFila({ searchConsole: sc, agora }).filter(i => !i.id.startsWith("sc-sem-"));
  assert.equal(fila.length, 2, "busca longe da 1ª página não entra");
  // Serviço prioritário sem nenhuma aparição vira item; com aparição (mesmo longe) não.
  const sem = montarFila({ searchConsole: sc, agora }).filter(i => i.id.startsWith("sc-sem-")).map(i => i.servico);
  assert.deepEqual(sem, ["Consignado INSS"], "CLT aparece (consignado clt, posição 45) e refinanciamento também");
  const repetida = fila.find(i => i.acao.startsWith("Concentrar"));
  assert.match(repetida.evidencia, /2 páginas disputam/);
  assert.equal(repetida.servico, "Portabilidade e refinanciamento");
  const home = fila.find(i => i.acao.includes("a home"));
  assert.match(home.acao, /empréstimo varginha/, "busca pela marca fica de fora");
  assert.equal(home.prioridade, 2, "busca forte do mercado sobe de prioridade");
  assert.match(home.evidencia, /19\/10 a 15\/11/);
});

test("oportunidades: uma página pode trazer buscas de serviços diferentes", () => {
  const paginas = [{ pagina: "/", buscas: [
    { busca: "crédito CLT", impressoes: 3 },
    { busca: "portabilidade de consignado", impressoes: 5 },
    { busca: "crédito INSS", impressoes: 0 }
  ] }];
  const ausentes = montarFila({ searchConsole: { paginas }, agora })
    .filter(i => i.id.startsWith("sc-sem-")).map(i => i.servico);
  assert.deepEqual(ausentes, ["Consignado INSS"]);
});

test("oportunidades: toques no WhatsApp sem contato registrado pedem o registro no funil", () => {
  const wa = { total: 10, dias: 30, fetchedAt: "2026-11-18T10:52:15Z" };
  assert.equal(montarFila({ wa, leads: [], agora })[0].id, "medicao-funil");
  const leads = Array.from({ length: 3 }, () => ({ source: "Site", createdAt: "2026-11-17T12:00:00Z" }));
  assert.equal(montarFila({ wa, leads, agora }).length, 0);
  assert.equal(montarFila({ wa: { total: 2, dias: 30 }, leads: [], agora }).length, 0, "poucos toques ainda não pedem ação");
});

test("oportunidades: rota da fila só para o administrador e com as datas das leituras", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-oportunidades-"));
  const server = createApp({ dataDir, backupDir: "", marketingSource: "" });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = "";
  const request = async (route, data) => {
    const headers = cookie ? { cookie } : {};
    if (data !== undefined) Object.assign(headers, { "content-type": "application/json", origin: base });
    const response = await fetch(base + route, { method: data === undefined ? "GET" : "POST", headers, body: data === undefined ? undefined : JSON.stringify(data) });
    return { status: response.status, payload: await response.json(), cookie: response.headers.get("set-cookie") };
  };
  try {
    assert.equal((await request("/api/marketing/oportunidades")).status, 401);
    await request("/api/setup", { name: "admin", password: "senha-teste-123" });
    cookie = (await request("/api/login", { name: "admin", password: "senha-teste-123" })).cookie.split(";")[0];
    const { status, payload } = await request("/api/marketing/oportunidades");
    assert.equal(status, 200);
    assert.ok(Array.isArray(payload.itens));
    assert.deepEqual(Object.keys(payload.leituras), ["ficha", "diretorios", "geogrid", "searchConsole", "whatsapp"]);
  } finally {
    await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
  }
});

test("piloto CLT distingue falta de leitura, artigo e página comercial", () => {
  assert.equal(pilotoClt(null).comercial, null);
  const sc = { inicio: "2026-10-19", fim: "2026-11-15", paginas: [
    { pagina: "/blog/consignado-clt.html", buscas: [{ impressoes: 7, cliques: 2 }] },
    { pagina: "https://outro.com/credito-trabalhador-clt.html", impressoes: 15 }
  ] };
  const piloto = pilotoClt(sc);
  assert.deepEqual(piloto.comercial, { impressoes: 0, cliques: 0 });
  assert.deepEqual(piloto.periodo, { inicio: sc.inicio, fim: sc.fim });
  assert.deepEqual(piloto.artigos, [{ caminho: "/blog/consignado-clt.html", impressoes: 7, cliques: 2 }]);
  sc.paginas.push({ pagina: piloto.url + "?utm_source=perfil", impressoes: 18, cliques: 4 });
  assert.deepEqual(pilotoClt(sc).comercial, { impressoes: 18, cliques: 4 });
});

test("piloto automático persiste uma tarefa, preserva evidência na falha e compara janelas completas", async () => {
  const { acompanhar } = require("../server/piloto-clt");
  let html = '<!-- <a href="/credito-trabalhador-clt.html"> -->';
  let verdict = "PASS";
  let falhar = false;
  const dados = { inicio: "2026-10-19", fim: "2026-11-15", paginas: [
    { pagina: "/blog/credito-clt.html", impressoes: 1 }
  ] };
  let anterior;
  const rodar = async dia => {
    anterior = await acompanhar({ anterior, dados, agora: dia + "T12:00:00Z",
      wa: { fetchedAt: dia + "T12:00:00Z", dias: { "2026-11-02": { "/credito-trabalhador-clt.html": 2 } } },
      inspecionar: async () => {
        if (falhar) throw new Error("sem conexão");
        return { verdict, coverageState: "teste" };
      }, siteFetch: async () => new Response(html, { headers: { "content-type": "text/html" } }) });
    return anterior;
  };
  assert.equal((await rodar("2026-11-18")).tarefa.tipo, "link");
  const aberta = anterior.tarefa.aberta;
  falhar = true;
  await rodar("2026-11-19");
  assert.equal(anterior.erro.mensagem, "sem conexão");
  assert.equal(anterior.inspecao.dia, "2026-11-18");
  assert.equal(anterior.tarefa.aberta, aberta);
  falhar = false;
  await rodar("2026-11-19");
  assert.equal(anterior.tarefa.aberta, aberta);
  html = '<a href="../credito-trabalhador-clt.html?ref=blog">Atendimento</a>';
  dados.paginas = [];
  await rodar("2026-11-20");
  assert.equal(anterior.tarefa, null);
  assert.equal(anterior.historico.length, 1);
  assert.equal(anterior.historico[0].antes.toques, 2);
  dados.inicio = "2026-11-20"; dados.fim = "2026-12-17";
  await rodar("2026-12-20");
  assert.equal(anterior.historico[0].depois, undefined);
  dados.inicio = "2026-11-21"; dados.fim = "2026-12-18";
  dados.paginas = [{ pagina: "/credito-trabalhador-clt.html", impressoes: 8, cliques: 2 }];
  verdict = "NEUTRAL";
  await rodar("2026-12-21");
  assert.equal(anterior.historico[0].depois.impressoes, 8);
  assert.equal(anterior.tarefa.tipo, "indexacao");
  verdict = "PASS";
  await rodar("2026-12-22");
  assert.equal(anterior.tarefa, null);
  assert.equal(anterior.historico.length, 2);
});
