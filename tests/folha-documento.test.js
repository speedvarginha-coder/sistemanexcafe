const test = require("node:test");
const assert = require("node:assert/strict");
const { ehFolhaDeDocumento } = require("../server/folha-documento");

test("folha-documento: A4, carta, ofício e ofício II imprimem sozinhos", () => {
  assert.equal(ehFolhaDeDocumento({ widthMm: 210, heightMm: 297 }), true); // boleto, CRLV
  assert.equal(ehFolhaDeDocumento({ widthMm: 297, heightMm: 210 }), true); // A4 deitado
  assert.equal(ehFolhaDeDocumento({ widthMm: 215.9, heightMm: 279.4 }), true); // carta
  assert.equal(ehFolhaDeDocumento({ widthMm: 216, heightMm: 330 }), true); // ofício
  assert.equal(ehFolhaDeDocumento({ widthMm: 215.9, heightMm: 355.6 }), true); // legal
});

test("folha-documento: logo, arte e foto não imprimem sozinhas", () => {
  assert.equal(ehFolhaDeDocumento({ widthMm: 529.2, heightMm: 529.2 }), false); // logo do Canva 1500x1500 pt
  assert.equal(ehFolhaDeDocumento({ widthMm: 297, heightMm: 420 }), false); // cartaz A3
  assert.equal(ehFolhaDeDocumento({ widthMm: 1422, heightMm: 1066 }), false); // foto do celular em PDF
  assert.equal(ehFolhaDeDocumento({ widthMm: 100, heightMm: 150 }), false); // etiqueta
});

test("folha-documento: sem medida não imprime sozinho", () => {
  assert.equal(ehFolhaDeDocumento({}), false);
  assert.equal(ehFolhaDeDocumento({ widthMm: null, heightMm: 297 }), false);
});
