const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp } = require("../server/app");

// 1x1 transparent GIF or 2x2 JPEG base64 for test
const TEST_JPEG_BASE64 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAKAAoDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDi6KKK+ZP3E//Z";

test("marketing: geotagging EXIF e GPS de Varginha em imagens", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-geotag-"));
  const server = createApp({ dataDir, backupDir: path.join(dataDir, "bk") });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Setup e login
    await fetch(`${base}/api/setup`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });

    const loginRes = await fetch(`${base}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });
    const cookie = loginRes.headers.get("set-cookie").split(";")[0];

    // 2. Chamar geotag
    const geoRes = await fetch(`${base}/api/marketing/geotag`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({
        imageBase64: TEST_JPEG_BASE64,
        filename: "fachada-loja.jpg",
        title: "Fachada Speed Financeira e Lan House",
        keywords: "speed financeira, lan house varginha",
        lat: -21.5542,
        lon: -45.4336,
        alt: 900.0
      })
    });

    const geoText = await geoRes.text();
    console.log("GEO RESPONSE:", geoRes.status, geoText);
    assert.equal(geoRes.status, 200);
    const geoPayload = JSON.parse(geoText);
    assert.equal(geoPayload.ok, true);
    assert.equal(geoPayload.lat, -21.5542);
    assert.equal(geoPayload.lon, -45.4336);
    assert.equal(geoPayload.alt, 900.0);
    assert.equal(geoPayload.title, "Fachada Speed Financeira e Lan House");
    assert.match(geoPayload.imageBase64, /^data:image\/jpeg;base64,/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("marketing: avaliacoes do Google e gerador de respostas com IA", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-reviews-"));
  const server = createApp({ dataDir, backupDir: path.join(dataDir, "bk") });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Setup e login
    await fetch(`${base}/api/setup`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });

    const loginRes = await fetch(`${base}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });
    const cookie = loginRes.headers.get("set-cookie").split(";")[0];

    // 2. Obter avaliações
    const revRes = await fetch(`${base}/api/marketing/google-reviews`, {
      method: "GET",
      headers: { origin: base, cookie }
    });
    assert.equal(revRes.status, 200);
    const revPayload = await revRes.json();
    assert.equal(revPayload.ok, true);
    assert.equal(revPayload.averageRating, 4.8);
    assert.equal(revPayload.totalReviewCount, 212);
    assert.ok(revPayload.reviews.length >= 6);

    // 3. Gerar opções de resposta com IA
    const targetRev = revPayload.reviews.find(r => !r.reviewReply?.comment) || revPayload.reviews[0];
    const aiRes = await fetch(`${base}/api/marketing/google-reviews/generate-reply`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({
        reviewerName: targetRev.reviewer.displayName,
        starRating: targetRev.numericRating,
        comment: targetRev.comment
      })
    });
    assert.equal(aiRes.status, 200);
    const aiPayload = await aiRes.json();
    assert.equal(aiPayload.ok, true);
    assert.equal(aiPayload.options.length, 3);
    assert.match(aiPayload.options[0].text, new RegExp(targetRev.reviewer.displayName.split(" ")[0]));

    // 4. Salvar resposta oficial da Speed
    const replyRes = await fetch(`${base}/api/marketing/google-reviews/reply`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({
        reviewId: targetRev.reviewId,
        comment: aiPayload.options[0].text
      })
    });
    const replyText = await replyRes.text();
    console.log("REPLY RESPONSE:", replyRes.status, replyText);
    assert.equal(replyRes.status, 200);
    const replyPayload = JSON.parse(replyText);
    assert.equal(replyPayload.ok, true);
    assert.equal(replyPayload.comment, aiPayload.options[0].text);

    // 5. Verificar que a resposta foi persistida
    const revCheck = await fetch(`${base}/api/marketing/google-reviews`, {
      method: "GET",
      headers: { origin: base, cookie }
    });
    const checkPayload = await revCheck.json();
    const updated = checkPayload.reviews.find(r => r.reviewId === targetRev.reviewId);
    assert.ok(updated.reviewReply);
    assert.equal(updated.reviewReply.comment, aiPayload.options[0].text);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("marketing: consulta e verificador de posicao de palavras-chave e adicao ao geogrid", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-kw-rank-"));
  const server = createApp({ dataDir, backupDir: path.join(dataDir, "bk") });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Setup e login
    await fetch(`${base}/api/setup`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });

    const loginRes = await fetch(`${base}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });
    const cookie = loginRes.headers.get("set-cookie").split(";")[0];

    // 2. Consultar posicao de palavra-chave conhecida
    const rankRes = await fetch(`${base}/api/marketing/keyword-position`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({ query: "empréstimo consignado inss" })
    });
    assert.equal(rankRes.status, 200);
    const rankPayload = await rankRes.json();
    assert.equal(rankPayload.ok, true);
    assert.equal(rankPayload.query, "empréstimo consignado inss");
    assert.ok(typeof rankPayload.position === "number");
    assert.ok(Array.isArray(rankPayload.topCompetitors));

    // 3. Consultar palavra de cauda longa
    const rankLongRes = await fetch(`${base}/api/marketing/keyword-position`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({ query: "onde tirar xerox centro varginha" })
    });
    assert.equal(rankLongRes.status, 200);
    const rankLongPayload = await rankLongRes.json();
    assert.equal(rankLongPayload.ok, true);
    assert.equal(rankLongPayload.query, "onde tirar xerox centro varginha");

    // 4. Adicionar termo customizado ao GeoGrid
    const addRes = await fetch(`${base}/api/marketing/geogrid/add-term`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({ term: "xerox centro varginha" })
    });
    assert.equal(addRes.status, 200);
    const addPayload = await addRes.json();
    assert.equal(addPayload.ok, true);
    assert.ok(addPayload.terms.includes("xerox centro varginha"));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("marketing: micro-pesquisa de impressao no fechamento de venda", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-pesquisa-"));
  const server = createApp({ dataDir, backupDir: path.join(dataDir, "bk") });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    await fetch(`${base}/api/setup`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });

    const loginRes = await fetch(`${base}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "admin", password: "senha-teste-123" })
    });
    const cookie = loginRes.headers.get("set-cookie").split(";")[0];

    // 1. Registrar voto na micro-pesquisa
    const postRes = await fetch(`${base}/api/marketing/pesquisa-impressao`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify({
        motivo: "celular_pdf",
        origem: "pos_checkout",
        clienteNome: "Joao da Silva",
        valorVendaCentavos: 500
      })
    });
    assert.equal(postRes.status, 201);
    const postPayload = await postRes.json();
    assert.equal(postPayload.ok, true);
    assert.ok(postPayload.id);
    assert.equal(postPayload.record.motivo, "celular_pdf");
    assert.equal(postPayload.record.clienteNome, "Joao da Silva");
    assert.equal(postPayload.record.valorVendaCentavos, 500);

    // 2. Consultar consolidado da micro-pesquisa
    const getRes = await fetch(`${base}/api/marketing/pesquisa-impressao`, {
      method: "GET",
      headers: { "content-type": "application/json", origin: base, cookie }
    });
    assert.equal(getRes.status, 200);
    const getPayload = await getRes.json();
    assert.equal(getPayload.ok, true);
    assert.equal(getPayload.total, 1);
    assert.equal(getPayload.motivos.celular_pdf, 1);
    assert.equal(getPayload.motivos.gov_pix, 0);
    assert.equal(getPayload.ultimos.length, 1);
    assert.equal(getPayload.ultimos[0].motivo, "celular_pdf");
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
