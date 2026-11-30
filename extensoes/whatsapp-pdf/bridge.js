// Ponte entre o content.js (mundo da pagina, onde o WPP da WaSpeed vive) e o
// service worker da extensao (que pode falar com o servidor local sem CORS).
// O mundo da pagina nao tem chrome.runtime; por isso este arquivo roda isolado.
(() => {
  "use strict";

  function responder(id, resposta) {
    window.postMessage({
      __nexcafe: "ingest-result",
      id,
      ok: resposta.ok === true,
      name: resposta.name || "",
      error: resposta.error || ""
    }, "*");
  }

  window.addEventListener("message", evento => {
    const dado = evento.data;
    if (evento.source !== window || !dado || dado.__nexcafe !== "ingest") return;
    try {
      chrome.runtime.sendMessage({
        type: "nexcafe-ingest",
        name: dado.name,
        mime: dado.mime,
        data: dado.data
      }, resposta => {
        if (chrome.runtime.lastError) return responder(dado.id, { ok: false, error: chrome.runtime.lastError.message });
        responder(dado.id, resposta || { ok: false, error: "sem resposta do servidor" });
      });
    } catch (erro) {
      responder(dado.id, { ok: false, error: String(erro && erro.message ? erro.message : erro) });
    }
  });
})();
