// Impressao automatica de 1 pagina so vale para folha de documento (boleto, CRLV,
// comprovante, declaracao): A4, carta, oficio e legal, em pe ou deitado.
// Logo e arte do Canva (pagina quadrada), cartaz A3, foto do celular em PDF e etiqueta
// ficam para o atendente escolher papel, tamanho e copias.
// ponytail: so mede a folha; arte feita em A4 ainda imprime sozinha. Se incomodar,
// somar teste de "pagina so com imagem e sem texto" (cuidado: comprovante escaneado tambem e assim).
const LADO_CURTO_MM = [195, 225];
const LADO_LONGO_MM = [265, 365];

/**
 * @param {{ widthMm?: number|null, heightMm?: number|null }} file
 * @returns {boolean}
 */
function ehFolhaDeDocumento(file) {
  const w = Number(file && file.widthMm);
  const h = Number(file && file.heightMm);
  if (!(w > 0) || !(h > 0)) return false;
  const curto = Math.min(w, h);
  const longo = Math.max(w, h);
  return curto >= LADO_CURTO_MM[0] && curto <= LADO_CURTO_MM[1] && longo >= LADO_LONGO_MM[0] && longo <= LADO_LONGO_MM[1];
}

module.exports = { ehFolhaDeDocumento };
