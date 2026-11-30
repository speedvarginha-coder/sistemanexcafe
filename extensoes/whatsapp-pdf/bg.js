// Service worker: recebe o arquivo do WhatsApp ja em base64 e entrega no servidor do balcao.
// Tenta o proprio computador primeiro (servidor local) e depois o servidor central na rede.
const ENDPOINTS = [
  "http://127.0.0.1:4780/api/print/inbox/ingest",
  "http://192.168.1.14:4780/api/print/inbox/ingest",
  "http://desktop-haa6jtv:4780/api/print/inbox/ingest"
];
const CHAVE = "nexcafe-local-2026";

function base64ParaBytes(texto) {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

async function enviar(corpo, nome, mime) {
  let ultimo = "servidor indisponivel";
  for (const url of ENDPOINTS) {
    try {
      const resposta = await fetch(url, {
        method: "POST",
        headers: {
          "x-nexcafe-ingest": CHAVE,
          "x-nexcafe-name": encodeURIComponent(nome),
          "content-type": mime || "application/octet-stream"
        },
        body: corpo
      });
      let json = null;
      try { json = await resposta.json(); } catch { }
      if (json && json.ok) return { ok: true, name: json.name };
      ultimo = (json && json.error) || `HTTP ${resposta.status}`;
    } catch (erro) {
      ultimo = String(erro && erro.message ? erro.message : erro);
    }
  }
  return { ok: false, error: ultimo };
}

chrome.runtime.onMessage.addListener((mensagem, remetente, responder) => {
  if (!mensagem || mensagem.type !== "nexcafe-ingest") return;
  try {
    const corpo = base64ParaBytes(String(mensagem.data || ""));
    enviar(corpo, mensagem.name || "arquivo", mensagem.mime || "")
      .then(responder)
      .catch(erro => responder({ ok: false, error: String(erro && erro.message ? erro.message : erro) }));
  } catch (erro) {
    responder({ ok: false, error: String(erro && erro.message ? erro.message : erro) });
  }
  // Resposta assincrona: mantem o canal aberto.
  return true;
});
