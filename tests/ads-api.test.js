const test = require("node:test");
const assert = require("node:assert");
const { fetchAdsResults, mergeAdsResults } = require("../server/ads-api");

function resposta(status, corpo) {
  return { ok: status >= 200 && status < 300, status, json: async () => corpo };
}

test("sem credencial nao inventa nada", async () => {
  const r = await fetchAdsResults({});
  assert.deepStrictEqual(r.registros, []);
  assert.deepStrictEqual(r.erros, []);
});

test("Google Ads: le custo em micros e cliques por campanha e dia", async () => {
  const chamadas = [];
  const fetchImpl = async (url, init = {}) => {
    chamadas.push({ url, body: init.body });
    if (url === "https://oauth2.googleapis.com/token") return resposta(200, { access_token: "tok" });
    return resposta(200, {
      results: [
        { campaign: { name: "Consignado CLT" }, metrics: { costMicros: "35500000", clicks: "42" }, segments: { date: "2026-11-29" } },
        { campaign: { name: "INSS" }, metrics: { costMicros: "12000000", clicks: "11" }, segments: { date: "2026-11-29" } }
      ]
    });
  };
  const r = await fetchAdsResults({ google_ads: { developerToken: "d", clientId: "c", clientSecret: "s", refreshToken: "r", customerId: "123-456-7890" } }, { fetchImpl, dias: 7 });
  assert.strictEqual(r.erros.length, 0);
  assert.strictEqual(r.registros.length, 2);
  const clt = r.registros.find(x => x.campaign === "Consignado CLT");
  assert.strictEqual(clt.spend, 35.5);
  assert.strictEqual(clt.clicks, 42);
  assert.strictEqual(clt.date, "2026-11-29");
  assert.strictEqual(clt.source, "google_ads");
  assert.ok(clt.id.startsWith("ads-google_ads-2026-11-29-"));
  assert.ok(chamadas[1].url.includes("customers/1234567890/googleAds:search"));
  assert.ok(String(chamadas[1].body).includes("LAST_7_DAYS"));
});

test("Meta Ads: le investimento e cliques por campanha e dia", async () => {
  const fetchImpl = async url => {
    assert.ok(url.includes("graph.facebook.com"));
    assert.ok(url.includes("act_987654"));
    return resposta(200, {
      data: [
        { campaign_name: "Consignado CLT", spend: "87.42", clicks: "55", date_start: "2026-11-30" }
      ]
    });
  };
  const r = await fetchAdsResults({ meta_ads: { accessToken: "t", adAccountId: "987654" } }, { fetchImpl });
  assert.strictEqual(r.erros.length, 0);
  assert.strictEqual(r.registros.length, 1);
  assert.strictEqual(r.registros[0].spend, 87.42);
  assert.strictEqual(r.registros[0].clicks, 55);
  assert.strictEqual(r.registros[0].source, "meta_ads");
});

test("plataforma que falha nao derruba a outra", async () => {
  const fetchImpl = async url => {
    if (url.includes("googleads")) return resposta(403, { error: { message: "developer token invalido" } });
    if (url === "https://oauth2.googleapis.com/token") return resposta(200, { access_token: "tok" });
    return resposta(200, { data: [{ campaign_name: "Meta ok", spend: "10", clicks: "3", date_start: "2026-11-30" }] });
  };
  const r = await fetchAdsResults({
    google_ads: { developerToken: "d", clientId: "c", clientSecret: "s", refreshToken: "r", customerId: "1" },
    meta_ads: { accessToken: "t", adAccountId: "act_1" }
  }, { fetchImpl });
  assert.strictEqual(r.registros.length, 1);
  assert.strictEqual(r.registros[0].campaign, "Meta ok");
  assert.strictEqual(r.erros.length, 1);
  assert.strictEqual(r.erros[0].fonte, "google_ads");
  assert.match(r.erros[0].erro, /developer token invalido/);
});

test("merge preserva o que foi digitado a mao e atualiza so o que veio da API", () => {
  const manuais = [
    { id: "manual-1", date: "2026-11-29", source: "indicacao", campaign: "Boca a boca", spend: 0, clicks: null, qualified: 3, proposals: 1, contracts: 1, commission: 500 }
  ];
  const antigosApi = [
    { id: "ads-google_ads-2026-11-29-clt", date: "2026-11-29", source: "google_ads", campaign: "clt", spend: 30, clicks: 10 }
  ];
  const novos = [
    { id: "ads-google_ads-2026-11-29-clt", date: "2026-11-29", source: "google_ads", campaign: "clt", spend: 35.5, clicks: 42 }
  ];
  const final = mergeAdsResults([...manuais, ...antigosApi], novos);
  assert.strictEqual(final.length, 2);
  assert.ok(final.some(x => x.id === "manual-1"));
  assert.strictEqual(final.find(x => x.id.startsWith("ads-")).spend, 35.5);
});
