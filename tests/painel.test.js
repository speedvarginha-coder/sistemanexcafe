// Garante que mudancas de layout no painel nao removam elementos que o app.js usa.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("painel: todo elemento usado pelo app.js existe no index.html", () => {
  const dir = path.join(__dirname, "..", "server", "public");
  const js = fs.readFileSync(path.join(dir, "app.js"), "utf8");
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const used = new Set([...js.matchAll(/\$\("#([A-Za-z0-9_-]+)"\)/g)].map(match => match[1]));
  const createdByScript = new Set([...js.matchAll(/id="([A-Za-z0-9_-]+)"/g)].map(match => match[1]));
  const missing = [...used].filter(id => !html.includes(`id="${id}"`) && !createdByScript.has(id));
  assert.deepEqual(missing, [], `IDs usados pelo app.js e ausentes no index.html: ${missing.join(", ")}`);
});

// O server/app.js ja foi regravado inteiro em LF duas vezes: o diff vira o arquivo todo e esconde a mudanca real.
test("fim de linha: arquivo versionado em CRLF nao foi regravado em LF", (t) => {
  let out;
  try { out = require("node:child_process").execFileSync("git", ["ls-files", "--eol"], { cwd: path.join(__dirname, ".."), encoding: "utf8" }); }
  catch { return t.skip("sem git"); }
  const flipped = out.split("\n").filter(line => /^i\/crlf\s+w\/lf\s/.test(line)).map(line => line.split("\t")[1]);
  assert.deepEqual(flipped, [], `Converta de volta para CRLF: ${flipped.join(", ")}`);
});

test("painel: arquivo em impressao mostra Imprimindo e some com os botoes (26/11, contrato saiu dobrado)", () => {
  const vm = require("node:vm");
  const js = fs.readFileSync(path.join(__dirname, "..", "server", "public", "app.js"), "utf8");
  const fn = js.match(/function renderPrintInbox\(\) \{[\s\S]*?\n\}\n/)[0];
  const list = { innerHTML: "" };
  const ctx = {
    inboxPrintBusy: new Set(["contrato.pdf"]),
    printInboxCache: { files: [
      { name: "contrato.pdf", kind: "pdf", pages: 4, bytes: 2000, modifiedAt: new Date().toISOString() },
      { name: "boleto.pdf", kind: "pdf", pages: 1, bytes: 2000, modifiedAt: new Date().toISOString() }
    ] },
    $: sel => (sel === "#printInboxList" ? list : sel === "#printInboxOnlyNew" ? { checked: true } : null),
    updatePrintBatchBtn() { }, serverOffset: 0, posPrintJobs: new Set(),
    html: s => String(s), timeOnly: () => "10:15", dateTime: () => ""
  };
  vm.runInNewContext(fn + "renderPrintInbox();", ctx);
  const [contrato, boleto] = list.innerHTML.split("<tbody>")[1].split("<tr>").slice(1);
  assert.match(contrato, /printBusyBadge">Imprimindo</);
  assert.doesNotMatch(contrato, /data-print-file/);
  assert.match(boleto, /data-print-mode="bw"/);
});

test("painel: PDF de varias paginas sem miniaturas so imprime com autorizacao (26/11, exame de 12 pag saiu direto)", async () => {
  const vm = require("node:vm");
  const js = fs.readFileSync(path.join(__dirname, "..", "server", "public", "app.js"), "utf8");
  const fn = js.match(/async function printInboxFile\([\s\S]*?\n\}\n/)[0];
  const run = async resposta => {
    const chamadas = [];
    const ctx = {
      printInboxCache: { files: [{ name: "exame.pdf", kind: "pdf", pages: 12 }], blackCents: 100, colorCents: 200 },
      api: async (url, body) => { chamadas.push({ url, body }); return url.endsWith("fatura-preview") ? { ok: true, fatura: false, totalPages: 12 } : { jobId: "j1", pages: 12 }; },
      confirm: () => resposta, prompt: () => null, toast() { }, currency: c => `R$ ${(c / 100).toFixed(2)}`,
      openFaturaPreview: async () => ({ acao: "cancel" }), renderPrintInbox() { }, openPrintChargeDialog() { }
    };
    vm.runInNewContext(fn + "this.go = printInboxFile;", ctx);
    await ctx.go("exame.pdf", "bw", false, null, 1, false);
    return chamadas.filter(c => c.url === "/api/print/inbox/print");
  };
  assert.equal((await run(false)).length, 0);
  const [impresso] = await run(true);
  assert.equal(impresso.body.fullDoc, true);
});
