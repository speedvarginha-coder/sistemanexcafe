const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { temasDoTexto, limparTemas, rankingDuvidas } = require("../server/duvidas");
const { createApp } = require("../server/app");

const agora = Date.parse("2026-11-19T15:00:00Z");

test("dúvidas: reconhece o tema na fala do cliente e na busca", () => {
  assert.deepEqual(temasDoTexto("Tenho nome sujo no Serasa, consigo?"), ["negativado"]);
  assert.deepEqual(temasDoTexto("quanto tempo demora pra cair na conta"), ["prazo"]);
  assert.deepEqual(temasDoTexto("emprestimo para negativado"), ["negativado"]);
  assert.deepEqual(temasDoTexto("oi"), []);
  assert.deepEqual(limparTemas(["margem", "inventado", "margem"]), ["margem"]);
});

test("dúvidas: ranking da semana usa contatos primeiro e buscas depois", () => {
  const leads = [
    { duvidas: ["margem"], duvidaTexto: "Quanto de margem eu tenho?", product: "Consignado CLT", createdAt: "2026-11-18T12:00:00Z" },
    { duvidas: ["margem", "taxa"], product: "Consignado CLT", createdAt: "2026-11-17T12:00:00Z" },
    { duvidas: ["golpe"], product: "Consignado INSS", createdAt: "2026-10-01T12:00:00Z" }, // fora da semana
    { duvidas: ["taxa"], product: "Consignado INSS", createdAt: "2026-10-01T12:00:00Z", duvidasAt: "2026-11-19T10:00:00Z" } // marcada hoje
  ];
  const buscas = [{ term: "empréstimo para negativado", count: 40 }, { term: "empréstimo consignado", count: 146 }];
  const r = rankingDuvidas({ leads, buscas, dias: 7, agora });
  assert.deepEqual(r.temas.map(t => [t.key, t.contatos, t.buscas]), [["margem", 2, 0], ["taxa", 2, 0], ["negativado", 0, 40]]);
  const margem = r.temas[0];
  assert.equal(margem.produto, "Consignado CLT");
  assert.deepEqual(margem.frases, ["Quanto de margem eu tenho?"]);
  assert.equal(r.sugestoes.length, 3);
  assert.equal(r.sugestoes[0].pergunta, "Quanto de margem eu tenho?");
  assert.equal(r.sugestoes[2].tema, "Nome sujo / negativado");
  assert.match(r.sugestoes[2].motivo, /40 busca/);
});

test("dúvidas: contato guarda as dúvidas e a rota soma a semana", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-duvidas-"));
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
    await request("/api/setup", { name: "admin", password: "senha-teste-123" });
    cookie = (await request("/api/login", { name: "admin", password: "senha-teste-123" })).cookie.split(";")[0];
    // Marcada pelo atendente, com a frase do cliente; tema inventado é descartado.
    const a = (await request("/api/leads", { name: "Ana", phone: "35911110000", product: "Consignado CLT", source: "WhatsApp", duvidas: ["margem", "xx"], duvidaTexto: "Quanto de margem eu tenho?" })).payload.lead;
    assert.deepEqual(a.duvidas, ["margem"]);
    assert.ok(a.duvidasAt);
    // Sem marcação: reconhecida na mensagem colada do WhatsApp.
    const b = (await request("/api/leads", { name: "Beto", phone: "35922220000", source: "WhatsApp", message: "Boa tarde, tenho nome sujo, consigo fazer?" })).payload.lead;
    assert.deepEqual(b.duvidas, ["negativado"]);
    // Mensagem pronta do site não vira dúvida.
    const c = (await request("/api/leads", { name: "Caio", phone: "35933330000", source: "", message: "Olá, sou de Alfenas e quero simular um empréstimo." })).payload.lead;
    assert.deepEqual(c.duvidas, []);
    // Marcada depois do atendimento.
    const editado = (await request(`/api/leads/${c.id}`, { duvidas: ["prazo"], duvidaTexto: "Em quantos dias cai?" })).payload.lead;
    assert.deepEqual(editado.duvidas, ["prazo"]);
    assert.equal(editado.duvidaTexto, "Em quantos dias cai?");
    assert.ok((await request("/api/leads")).payload.temas.some(t => t.key === "golpe"));
    const { status, payload } = await request("/api/duvidas?dias=7");
    assert.equal(status, 200);
    assert.deepEqual(payload.temas.map(t => t.key).sort(), ["margem", "negativado", "prazo"]);
    assert.equal(payload.sugestoes.length, 3);
  } finally {
    await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
  }
});
