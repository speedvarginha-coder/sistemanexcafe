const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SRC = fs.readFileSync(path.join(__dirname, "..", "extensoes", "whatsapp-pdf", "content.js"), "utf8");

// Roda o content.js com um WhatsApp Web de mentira: WPP.on guarda o handler,
// downloadMedia devolve o Blob da mensagem e o <a download> anota o nome salvo.
function carregarExtensao() {
  const salvos = [];
  const blobs = {};
  let handler = null;
  const document = {
    body: { appendChild() {} },
    createElement() {
      const a = { style: {}, remove() {}, click() { salvos.push(a.download); } };
      return a;
    }
  };
  const window = {
    WPP: {
      on(evento, fn) { handler = fn; },
      chat: { downloadMedia: async id => blobs[id] }
    }
  };
  const ctx = {
    window, document,
    URL: { createObjectURL: () => "blob:teste", revokeObjectURL() {} },
    setTimeout: () => 0, setInterval: () => 0, clearInterval() {},
    console: { log() {}, warn() {} },
    Uint8Array, Date, String, Number, Boolean, Set, Promise, Math, RegExp, JSON
  };
  vm.runInNewContext(SRC, ctx);
  let seq = 0;
  async function receber({ bytes, type = "document", mimetype = "", filename = "" }) {
    const id = `msg${++seq}@c.us`;
    blobs[id] = new Blob([Uint8Array.from(bytes)], { type: mimetype });
    await handler({ id: { _serialized: id, fromMe: false }, type, mimetype, filename, chat: { name: "Ana" } });
  }
  return { salvos, receber };
}

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const OGG = [0x4f, 0x67, 0x67, 0x53, 0, 2, 0, 0, 0, 0, 0, 0];
const MP4 = [0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const WAV = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45];

test("extensao whatsapp: audio de voz (ptt) nao desce", async () => {
  const ext = carregarExtensao();
  await ext.receber({ bytes: OGG, type: "ptt", mimetype: "audio/ogg; codecs=opus" });
  assert.deepEqual(ext.salvos, []);
});

test("extensao whatsapp: audio e video sem nome nao viram .pdf", async () => {
  const ext = carregarExtensao();
  await ext.receber({ bytes: OGG });
  await ext.receber({ bytes: MP4 });
  await ext.receber({ bytes: MP4, mimetype: "video/mp4" });
  await ext.receber({ bytes: WAV });
  assert.deepEqual(ext.salvos, []);
});

test("extensao whatsapp: PDF sem nome desce como arquivo-*.pdf", async () => {
  const ext = carregarExtensao();
  await ext.receber({ bytes: PDF });
  assert.equal(ext.salvos.length, 1);
  assert.match(ext.salvos[0], /^Ana - arquivo-\d+\.pdf$/);
});

test("extensao whatsapp: foto sem nome ou com nome .pdf desce com a extensao certa", async () => {
  const ext = carregarExtensao();
  await ext.receber({ bytes: JPEG });
  await ext.receber({ bytes: JPEG, filename: "comprovante.pdf" });
  await ext.receber({ bytes: PNG, type: "image", mimetype: "image/png" });
  await ext.receber({ bytes: WEBP, type: "image", mimetype: "image/webp" });
  assert.match(ext.salvos[0], /^Ana - arquivo-\d+\.jpeg$/);
  assert.equal(ext.salvos[1], "Ana - comprovante.jpeg");
  assert.match(ext.salvos[2], /\.png$/);
  assert.match(ext.salvos[3], /\.webp$/);
});

test("extensao whatsapp: boleto com nome continua igual", async () => {
  const ext = carregarExtensao();
  await ext.receber({ bytes: PDF, filename: "boleto.pdf", mimetype: "application/pdf" });
  assert.deepEqual(ext.salvos, ["Ana - boleto.pdf"]);
});
