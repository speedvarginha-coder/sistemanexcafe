// Baixa automaticamente PDFs e IMAGENS recebidos em conversas INDIVIDUAIS do WhatsApp Web.
//
// Como funciona: roda no mundo da propria pagina para usar o objeto WPP que a
// extensao WaSpeed ja carrega no WhatsApp Web. O WPP avisa quando chega mensagem
// nova; aqui filtramos PDF e imagem (JPEG, PNG, WebP — foto de documento, RG,
// CNH, comprovante), ignoramos grupos, figurinhas (sticker), GIF e mensagens
// enviadas por nos, e baixamos o arquivo salvando com o NOME DO CLIENTE na
// frente ("Maria - boleto.pdf", "Beatriz - foto (1).jpeg"), para a fila de
// impressao do Nexcafe mostrar de quem e. O Chrome salva na pasta de downloads
// configurada (L:\Meu Drive\Rotina Diaria\Recebimento de Arquivos).
(() => {
  "use strict";
  if (window.__nexcafePdfAtivo) return;
  window.__nexcafePdfAtivo = true;

  const vistos = new Set();
  const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

  const IMAGEM_MIME = /^image\/(jpeg|jpg|png|webp)$/i;
  const ARQUIVO_EXT = /\.(pdf|jpe?g|png|webp)$/i;

  function nomeSeguro(nome) {
    const limpo = String(nome || "").replace(/[\\/:*?"<>|]+/g, "-").trim().replace(/[.\s]+$/, "").slice(0, 120);
    return ARQUIVO_EXT.test(limpo) ? limpo : `${limpo || "arquivo"}.pdf`;
  }

  // Nome do cliente da conversa: a fila de impressao mostra de quem e o arquivo.
  function nomeDoCliente(msg) {
    const chat = msg.chat || {};
    const contato = chat.contact || {};
    const candidato = chat.name || contato.pushname || contato.formattedName || contato.name
      || msg.sender?.pushname || msg.sender?.formattedName || "";
    return String(candidato || "").replace(/[\\/:*?"<>|]+/g, "-").trim().slice(0, 30);
  }

  function salvar(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeSeguro(nome);
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // Entrega direta ao servidor local: o arquivo vai para uma pasta no disco do caixa,
  // sem passar pelo Google Drive (gravar la levava 25 a 40 s por arquivo pequeno).
  // A ponte em mundo isolado (bridge.js) leva o pedido ao service worker (bg.js), que faz o POST.
  let pedidoSeq = 0;
  const pedidos = new Map();

  if (typeof window.addEventListener === "function") {
    window.addEventListener("message", evento => {
      const dado = evento.data;
      if (evento.source !== window || !dado || dado.__nexcafe !== "ingest-result") return;
      const responder = pedidos.get(dado.id);
      if (responder) { pedidos.delete(dado.id); responder(dado); }
    });
  }

  function base64(blob) {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result).split(",")[1] || "");
      leitor.onerror = () => reject(leitor.error);
      leitor.readAsDataURL(blob);
    });
  }

  async function enviarAoServidor(blob, nome) {
    // Sem a ponte (teste, extensao antiga) ou arquivo enorme: cai no download antigo.
    const temPonte = typeof window.postMessage === "function" && typeof window.addEventListener === "function" && typeof FileReader === "function";
    if (!temPonte || blob.size > 30 * 1024 * 1024) return { ok: false };
    let dados;
    try { dados = await base64(blob); } catch { return { ok: false }; }
    const id = `n${Date.now()}-${++pedidoSeq}`;
    return new Promise(resolve => {
      const relogio = setTimeout(() => { pedidos.delete(id); resolve({ ok: false, error: "tempo esgotado" }); }, 30000);
      pedidos.set(id, resultado => { clearTimeout(relogio); resolve(resultado); });
      window.postMessage({ __nexcafe: "ingest", id, name: nome, mime: blob.type || "", data: dados }, "*");
    });
  }

  // Contatos novos do WhatsApp usam ID @lid e a mensagem chega sem mediaData
  // ("Message ... not contains media"). Pede ao modelo que carregue a midia e baixa de novo.
  async function baixarMidia(id) {
    try {
      return await window.WPP.chat.downloadMedia(id);
    } catch (erro) {
      const texto = String(erro && erro.message ? erro.message : erro);
      if (!/not contains media/i.test(texto)) throw erro;
      let modelo = null;
      if (typeof window.WPP.chat.getMessageById === "function") {
        try { modelo = await window.WPP.chat.getMessageById(id); } catch { modelo = null; }
      }
      if (!modelo || typeof modelo.downloadMedia !== "function") throw erro;
      await modelo.downloadMedia({ downloadEvenIfExpensive: true, rmrReason: 1, isUserInitiated: true });
      return await window.WPP.chat.downloadMedia(id);
    }
  }

  function nomeDoArquivo(msg) {
    const nome = String(msg.mediaData?.filename || msg.filename || "").trim();
    // Foto do WhatsApp vem sem nome de arquivo: o body carrega o base64 (comeca com /9j/, iVBOR ou data:).
    // Nesse caso inventa um nome limpo com dia e hora, como o atendente chamaria.
    if (nome && !/^data:|^\/9j\/|^iVBOR/i.test(nome)) return nome;
    if (msg.type === "image") {
      const agora = new Date();
      return `foto ${agora.toLocaleDateString("en-CA")} ${agora.toTimeString().slice(0, 5).replace(":", "h")}.jpeg`;
    }
    return `arquivo-${Date.now()}.pdf`;
  }

  // PDF ou foto do cliente: documento anexado, imagem solta (menos figurinha e GIF,
  // que nao sao coisa de imprimir).
  function pareceImprimivel(msg) {
    const mimetype = String(msg.mimetype || msg.mediaData?.mimetype || "").toLowerCase();
    const nome = String(nomeDoArquivo(msg));
    if (/^image\/(gif|tiff)$/i.test(mimetype) || /^(audio|video)\//i.test(mimetype)) return false;
    // "ptt" e a mensagem de voz do WhatsApp.
    if (["sticker", "video", "audio", "ptt"].includes(msg.type)) return false;
    if (msg.type === "document" || msg.type === "image") return true;
    return mimetype === "application/pdf" || IMAGEM_MIME.test(mimetype) || ARQUIVO_EXT.test(nome);
  }

  // Tipo de verdade pelos primeiros bytes. Nome e mimetype nao servem: audio de voz e
  // video sem nome ganhavam "arquivo-123.pdf" e caiam na fila como PDF falso.
  async function tipoReal(blob) {
    try {
      const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      const texto = (inicio, tamanho) => String.fromCharCode(...b.slice(inicio, inicio + tamanho));
      if (texto(0, 4) === "%PDF") return "pdf";
      if (b[0] === 0xff && b[1] === 0xd8) return "jpeg";
      if (b[0] === 0x89 && texto(1, 3) === "PNG") return "png";
      if (texto(0, 4) === "RIFF" && texto(8, 4) === "WEBP") return "webp"; // RIFF sozinho tambem e WAV/AVI
    } catch {
      return null;
    }
    return null;
  }

  // Nome com a extensao do conteudo: "comprovante.pdf" que e foto vira "comprovante.jpeg".
  function comExtensao(nome, tipo) {
    const atual = (String(nome).match(/\.(pdf|jpe?g|png|webp)$/i) || [])[1];
    if (atual && atual.toLowerCase().replace("jpg", "jpeg") === tipo) return nome;
    return `${String(nome).replace(/\.(pdf|jpe?g|png|webp)$/i, "")}.${tipo}`;
  }

  function ehGrupo(msg) {
    const id = String(msg.id?._serialized || msg.id || "");
    return Boolean(msg.isGroupMsg) || /@g\.us/i.test(id) || /@broadcast/i.test(id) || /@newsletter/i.test(id);
  }

  async function baixar(msg) {
    let id = "";
    try {
      id = msg.id?._serialized || String(msg.id || "");
      if (!id || vistos.has(id)) return;
      const deMim = Boolean(msg.fromMe ?? msg.id?.fromMe);
      if (deMim || ehGrupo(msg) || !pareceImprimivel(msg)) return;

      // Marca antes de baixar para nao repetir quando o WhatsApp reenvia o evento.
      vistos.add(id);
      const nome = nomeDoArquivo(msg);
      const cliente = nomeDoCliente(msg);
      const nomeFinal = cliente ? `${cliente} - ${nome}` : nome;

      for (let tentativa = 1; tentativa <= 5; tentativa++) {
        try {
          const blob = await baixarMidia(id);
          if (blob && blob.size > 0) {
            const tipo = await tipoReal(blob);
            if (!tipo) {
              console.log(`[Nexcafe] ignorado (nao e PDF nem foto): ${nome}`);
              return;
            }
            const nomeSalvo = comExtensao(nomeFinal, tipo);
            const enviado = await enviarAoServidor(blob, nomeSalvo);
            if (enviado.ok) {
              console.log(`[Nexcafe] arquivo entregue na fila local: ${enviado.name || nomeSalvo} (${blob.size} bytes)`);
              return;
            }
            console.warn(`[Nexcafe] servidor local indisponivel (${enviado.error || "sem resposta"}); salvando pelo Chrome: ${nomeSalvo}`);
            salvar(blob, nomeSalvo);
            console.log(`[Nexcafe] arquivo baixado: ${nomeSalvo} (${blob.size} bytes)`);
            return;
          }
        } catch (erro) {
          const texto = String(erro && erro.message ? erro.message : erro);
          // Sem midia no proprio WhatsApp (contato @lid): repetir nao resolve e so enche a tela de erros.
          if (/not contains media/i.test(texto)) {
            console.log(`[Nexcafe] documento sem midia para download automatico: ${nome}`);
            return;
          }
          if (tentativa === 5) console.warn(`[Nexcafe] nao consegui baixar ${nome}:`, texto);
        }
        await espera(1000 * tentativa);
      }
    } catch (erro) {
      console.warn("[Nexcafe] erro ao tratar mensagem:", erro?.message || erro, id);
    }
  }

  function iniciar() {
    if (!window.WPP?.on || !window.WPP?.chat?.downloadMedia) return false;
    window.WPP.on("chat.new_message", baixar);
    console.log("[Nexcafe] download automatico de PDF e fotos ativo (somente conversas individuais).");
    return true;
  }

  if (!iniciar()) {
    // O WaSpeed injeta o WPP alguns segundos depois de a pagina abrir.
    const timer = setInterval(() => {
      if (iniciar()) clearInterval(timer);
    }, 1000);
    setTimeout(() => clearInterval(timer), 90000);
  }
})();
