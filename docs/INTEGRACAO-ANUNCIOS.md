# Integração automática com Google Ads e Meta Ads

O servidor já sabe ler as duas plataformas. Falta apenas a credencial, porque ela pertence à sua conta de anúncios e só você pode gerar.

Enquanto o arquivo `server/data/ads-credentials.json` não existir, a rotina fica desligada e o painel não muda. Nada é inventado.

## O que roda depois de configurado

- A cada 6 horas o servidor busca, nos últimos 30 dias, uma linha por campanha e por dia.
- Grava investimento e cliques em `speed_resultados_reais_v1`, com id começando em `ads-`.
- Linhas digitadas à mão nunca são sobrescritas.
- Se uma plataforma falhar, a outra continua e o erro aparece no painel.
- O banco com esses dados entra no backup de hora em hora no Drive.

## Google Ads

Precisa de cinco valores.

| Campo | Onde encontrar |
|---|---|
| `developerToken` | Google Ads → Ferramentas → API Center (precisa aprovação; nível básico já resolve) |
| `clientId` e `clientSecret` | Google Cloud Console → APIs e serviços → Credenciais → ID do cliente OAuth |
| `refreshToken` | gerado uma vez autorizando o escopo `https://www.googleapis.com/auth/adwords` |
| `customerId` | número da conta do Google Ads, sem traços (ex.: `1234567890`) |
| `loginCustomerId` | só se a conta for administrada por outra (MCC). Senão, repita o `customerId` |

## Meta Ads

Precisa de dois valores.

| Campo | Onde encontrar |
|---|---|
| `accessToken` | Meta for Developers → seu app → Marketing API → token de usuário de sistema de longa duração |
| `adAccountId` | Gerenciador de Anúncios, formato `act_1234567890` |

## Arquivo de credenciais

Crie `server/data/ads-credentials.json` com este formato (o `.gitignore` já impede que ele vá para o GitHub):

```json
{
  "google_ads": {
    "developerToken": "",
    "clientId": "",
    "clientSecret": "",
    "refreshToken": "",
    "customerId": "",
    "loginCustomerId": "",
    "apiVersion": "v21"
  },
  "meta_ads": {
    "accessToken": "",
    "adAccountId": "act_",
    "apiVersion": "v21.0"
  }
}
```

Preencha só a plataforma que você usa. Se deixar um bloco de fora, ele é ignorado.

`apiVersion` é ajustável de propósito: quando o Google ou a Meta descontinuarem a versão, basta trocar aqui, sem mexer no código.

## Como testar

Depois de criar o arquivo, no painel autenticado:

```
POST /api/marketing/ads/run
```

Resposta esperada:

```json
{ "ok": true, "resultado": { "registros": 42, "erros": [] } }
```

Para conferir se a credencial está sendo encontrada:

```
GET /api/marketing/ads
```

Resposta: `{"ok":true,"configurado":{"google_ads":true,"meta_ads":false},"ultima":null}`

## Se der erro

O erro volta na resposta e também aparece no painel como "Falha ao ler anúncios". Os casos mais comuns:

- **Developer token inválido**: token ainda em análise ou de outra conta.
- **`USER_PERMISSION_DENIED`**: a conta do Google Ads não está vinculada ao usuário do OAuth.
- **Meta `(#200)` ou `(#190)`**: token expirado ou sem permissão `ads_read`.
- **Nenhum registro**: campanha sem gasto no período, ou o fuso da conta diferente do esperado.
