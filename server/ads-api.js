// Coleta automatica de investimento e cliques das plataformas de anuncio.
//
// Regra de ouro: nada aqui inventa numero. Se a credencial de uma plataforma nao existe
// ou a chamada falha, aquela fonte fica de fora e o erro volta na lista, para o painel avisar.
// Os registros gerados levam id que comeca com "ads-": assim o servidor sabe quais linhas
// vieram da API e nunca sobrescreve o que foi digitado a mao.

const FONTES = { google_ads: "Google Ads", meta_ads: "Meta Ads" };

function soDigitos(valor) {
  return String(valor || "").replace(/\D+/g, "");
}

function slug(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "campanha";
}

function dia(valor) {
  const texto = String(valor || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : "";
}

function numero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function montarRegistro({ fonte, data, campanha, spend, clicks }) {
  const date = dia(data);
  if (!date) return null;
  const campaign = String(campanha || "Sem nome").slice(0, 80);
  return {
    id: `ads-${fonte}-${date}-${slug(campaign)}`.slice(0, 100),
    date,
    source: fonte,
    campaign,
    spend: numero(spend),
    clicks: numero(clicks),
    qualified: null,
    proposals: null,
    contracts: null,
    commission: null
  };
}

async function googleAccessToken(cred, fetchImpl) {
  const corpo = new URLSearchParams({
    client_id: cred.clientId,
    client_secret: cred.clientSecret,
    refresh_token: cred.refreshToken,
    grant_type: "refresh_token"
  });
  const resposta = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: corpo.toString()
  });
  const json = await resposta.json().catch(() => ({}));
  if (!resposta.ok || !json.access_token) throw new Error(json.error_description || json.error || `OAuth HTTP ${resposta.status}`);
  return json.access_token;
}

// Google Ads: uma linha por campanha e dia nos ultimos N dias.
async function googleAds(cred, { fetchImpl, dias }) {
  if (!cred.developerToken || !cred.clientId || !cred.clientSecret || !cred.refreshToken || !cred.customerId) {
    throw new Error("credenciais do Google Ads incompletas");
  }
  const accessToken = await googleAccessToken(cred, fetchImpl);
  const versao = cred.apiVersion || "v21";
  const customer = soDigitos(cred.customerId);
  const login = soDigitos(cred.loginCustomerId || cred.customerId);
  const consulta = [
    "SELECT campaign.name, metrics.cost_micros, metrics.clicks, segments.date",
    "FROM campaign",
    `WHERE segments.date DURING LAST_${dias}_DAYS`
  ].join(" ");
  const resposta = await fetchImpl(`https://googleads.googleapis.com/${versao}/customers/${customer}/googleAds:search`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "developer-token": cred.developerToken,
      "login-customer-id": login,
      "content-type": "application/json"
    },
    body: JSON.stringify({ query: consulta })
  });
  const json = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(json.error?.message || `Google Ads HTTP ${resposta.status}`);
  const registros = [];
  for (const linha of json.results || []) {
    const campanha = linha.campaign?.name || linha.campaign?.resourceName || "Sem nome";
    const spend = linha.metrics?.costMicros ? Number(linha.metrics.costMicros) / 1e6 : null;
    const registro = montarRegistro({ fonte: "google_ads", data: linha.segments?.date, campanha, spend, clicks: linha.metrics?.clicks });
    if (registro) registros.push(registro);
  }
  return registros;
}

// Meta Ads: uma linha por campanha e dia nos ultimos N dias.
async function metaAds(cred, { fetchImpl, dias }) {
  if (!cred.accessToken || !cred.adAccountId) throw new Error("credenciais do Meta Ads incompletas");
  const versao = cred.apiVersion || "v21.0";
  const conta = String(cred.adAccountId).startsWith("act_") ? cred.adAccountId : `act_${soDigitos(cred.adAccountId)}`;
  const params = new URLSearchParams({
    level: "campaign",
    fields: "campaign_name,spend,clicks,date_start",
    time_increment: "1",
    date_preset: `last_${dias}_d`,
    limit: "500",
    access_token: cred.accessToken
  });
  const resposta = await fetchImpl(`https://graph.facebook.com/${versao}/${conta}/insights?${params.toString()}`);
  const json = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(json.error?.message || `Meta HTTP ${resposta.status}`);
  const registros = [];
  for (const linha of json.data || []) {
    const registro = montarRegistro({ fonte: "meta_ads", data: linha.date_start, campanha: linha.campaign_name, spend: linha.spend, clicks: linha.clicks });
    if (registro) registros.push(registro);
  }
  return registros;
}

async function fetchAdsResults(credenciais = {}, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const dias = Number(options.dias) > 0 ? Math.min(Number(options.dias), 90) : 30;
  const registros = [];
  const erros = [];
  if (credenciais.google_ads) {
    try { registros.push(...await googleAds(credenciais.google_ads, { fetchImpl, dias })); }
    catch (cause) { erros.push({ fonte: "google_ads", erro: cause.message }); }
  }
  if (credenciais.meta_ads) {
    try { registros.push(...await metaAds(credenciais.meta_ads, { fetchImpl, dias })); }
    catch (cause) { erros.push({ fonte: "meta_ads", erro: cause.message }); }
  }
  return { registros, erros, dias };
}

// Junta o que veio da API com o que foi digitado a mao. Linha da API substitui a linha
// anterior da mesma campanha/dia; linha manual nunca e tocada.
function mergeAdsResults(existentes, novos) {
  const manuais = (Array.isArray(existentes) ? existentes : []).filter(item => !String(item?.id || "").startsWith("ads-"));
  const porId = new Map();
  for (const item of novos) porId.set(item.id, item);
  return [...manuais, ...porId.values()];
}

module.exports = { fetchAdsResults, mergeAdsResults, montarRegistro, FONTES };
