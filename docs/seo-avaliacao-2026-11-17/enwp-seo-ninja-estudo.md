# ENWP SEO Ninja: estudo e o que agregar à Speed (18/11/2026)

Status: concluído, somente leitura. Nada foi comprado nem instalado.

Fontes:
- a página `enwp.com.br/produtos/seo-white-label`, com o texto, a tabela comparativa e as 8 perguntas frequentes abertas;
- as 7 telas reais do sistema publicadas nela (`/images/produtos/seo-white-label/*.webp`): posições, palavras-chave, concorrentes, auditoria, relatório, IA e marca.

O sistema em si não foi acessado: precisa comprar e instalar.

## O serviço

- **O que é:** um software de SEO com a marca de quem compra, vendido como "alternativa ao Semrush".
- **Vendedor:** ENWP (Escola Ninja WP), que também vende o Vitória CRM, AnnePRO, Script Jurídico, Emissor NF-e e Criativos Ninja. A Speed já comprou deles o **Local Ninja** em 04/11, cujo código era MIT.
- **Preço:** **R$ 147, pagamento único**, sem mensalidade e sem licença por usuário. Inclui 3 meses de atualizações, 3 meses de suporte pelo WhatsApp, manual de instalação e garantia de 7 dias.
- **Custos à parte, pagos direto aos fornecedores:**
  - **hospedagem:** Cloudflare no plano grátis (pede cartão para ativar o armazenamento R2) ou servidor próprio com Docker (2 vCPU, 4 GB, 40 GB). Não roda em hospedagem compartilhada comum, como a Hostinger do site;
  - **dados de SEO:** DataForSEO, cobrado por uso. A tela de posições mostra "~$0.04/verificação".
- **Para quem:** agências, consultores e empresas com time de marketing.

## A entrega: o que tem dentro (pelas telas)

| Área | Tela | O que mostra |
|---|---|---|
| Visão geral | Painel | Resumo por cliente; troca de cliente no topo (Clínica Sorriso no exemplo) |
| Pesquisa | Pesquisa de palavras-chave | Volume, dificuldade (KD), custo por clique, concorrência e intenção |
| Pesquisa | Visão geral do domínio, Backlinks | Dados de qualquer domínio |
| Pesquisa | Consulta de marca, Explorador de prompts | Como a marca aparece e o que se pergunta (área de IA) |
| Meu site | Insights do GSC | Cliques, impressões e posição média do Search Console |
| Meu site | Monitoramento de posições | Gráfico de distribuição (top 3, 4–10, 11–20, fora); tabela com posição atual e anterior, URL que ranqueia, volume, KD, CPC e recursos da página do Google ("Local"); verificação semanal agendada |
| Meu site | Concorrentes | Alertas "X passou você em 'lente de contato dental': agora em 5º, você em 9º" e "X publicou 3 páginas novas (sitemap)"; palavras em que o concorrente está à frente; tendência de posição. As posições vêm do top 10 já capturado (sem custo extra) e as páginas novas do sitemap público do concorrente, lido uma vez por dia |
| Meu site | Palavras-chave salvas | Lista com tags, filtro, intenção (Comercial, Transacional, Informativa, Navegação) e data da última coleta |
| Meu site | Auditoria do site | Páginas rastreadas, problemas por gravidade (crítico, aviso, observação): link quebrado, imagem sem texto alternativo, sem meta description, conteúdo raso, título duplicado ou longo, níveis de título pulados, resposta lenta |
| IA | Relatórios | Relatório do cliente em PDF (7 ou 28 dias): resumo em frases, tabela de posições com antes e variação, Search Console, auditoria e concorrentes. Botões Baixar PDF, Salvar e **Envio semanal** por e-mail |
| IA | Contexto | Dados do negócio que a IA usa |
| IA | Configuração do agente | Servidor **MCP** (`https://seo.suaagencia.com.br/mcp`): copia um prompt de configuração para Claude Code, ChatGPT, Grok e outros, com **skills de SEO** e um "SEO Coach" que sugere o próximo passo; prompt de atualização das skills |
| Configurações | Marca | Nome do sistema, logo, favicon e cor nos temas claro e escuro; histórico de quem alterou o quê |

## O que é inteligente

1. **Dono, não inquilino.** Paga uma vez e fica com o sistema e os dados. O custo de dados é por uso, então sai barato para quem acompanha poucas palavras.
2. **Concorrente sem custo extra.** As posições dos concorrentes saem do top 10 que já é capturado para o próprio site. As páginas novas vêm do sitemap público dele.
3. **Alerta em frase, não em gráfico.** "Fulano passou você em X: agora 5º, você 9º" é algo que o dono do negócio entende na hora.
4. **Relatório que chega sozinho.** Semanal, por e-mail, em português, com resumo em frases.
5. **A IA trabalha sobre os dados, não no lugar deles.** O MCP deixa o Claude ou o ChatGPT consultar posições, auditoria e Search Console e montar relatórios e oportunidades. As skills vêm prontas.
6. **Intenção da busca na lista de palavras.** Separa comercial, transacional, informativa e navegação, a mesma lógica do "contratar ou conteúdo" do TNG.

## Limites e cuidados

- É **um sistema separado**, que precisa de hospedagem própria (não roda na Hostinger do site) e de conta no DataForSEO com cartão em dólar.
- As telas são de exemplo. A qualidade real dos dados e da auditoria só aparece instalando.
- O suporte e as atualizações acabam em 3 meses.
- A licença do código não aparece na página. O Local Ninja do mesmo vendedor era MIT; vale confirmar antes de adaptar qualquer parte.

## O que podemos agregar ao nosso projeto

Comparado com o que a Speed e o Nexcafe já têm.

| Recurso do SEO Ninja | O que já temos | O que agregar | Custo estimado |
|---|---|---|---|
| Monitoramento de posições no Google | GeoGrid (posição no Maps) e posição média do Search Console | Verificação semanal da posição orgânica das ~20 palavras da Speed (empréstimo CLT, consignado, FGTS, "empréstimo varginha"), com top 10 e variação | ~US$ 0,04 por verificação no DataForSEO |
| Alertas de concorrentes | GeoGrid mostra o líder do Maps em cada ponto | Alerta quando um concorrente (CrediMais, Ideal Empréstimos, DL Cred) passa a Speed num termo, ou publica páginas novas pelo sitemap | O sitemap é de graça; posições saem da mesma verificação |
| Auditoria técnica agendada | Auditoria manual feita em 17/11 (186 páginas) | Rodar a mesma checagem toda semana no servidor e avisar o que piorou (título longo, sem descrição, link quebrado, promessa proibida) | Grátis (nosso código) |
| Relatório semanal automático | Dados espalhados no Nexcafe (Search Console, GeoGrid, ficha, cliques do WhatsApp, funil) | Um relatório semanal da Speed com tudo junto: buscas, posições, cliques por origem e por cidade, contatos, contratos e próximo passo, em PDF ou e-mail | Grátis |
| MCP para a IA consultar os dados | Nada | Um servidor MCP do Nexcafe para o Claude responder "quantos contatos vieram de Três Pontas este mês?" ou "o que mudou na ficha?" | Grátis (local) |
| Intenção nas palavras-chave | Aba Palavras-chave do Speed Marketing e estudos do TNG | Marcar cada termo como contratar ou conteúdo (e comercial, transacional ou informativo) para orientar páginas, posts e blog | Grátis |
| Consulta de marca e prompts de IA | Nada medido | Checar todo mês o que ChatGPT e Gemini respondem para "onde fazer empréstimo consignado em Varginha" e se citam a Speed | Por uso, se automatizado |
| Histórico de alterações | Log de eventos do Nexcafe | Já coberto | — |

## Comprar ou construir

- **Comprar o SEO Ninja (R$ 147 mais dados por uso):**
  - dá posições, concorrentes, auditoria e relatório em poucos dias;
  - mas fica num sistema separado, com hospedagem própria, e não conversa com o funil, os cliques do WhatsApp e a ficha que estão no Nexcafe.
- **Construir no Nexcafe:**
  - a auditoria agendada, o relatório semanal, a intenção das palavras e o MCP são grátis e aproveitam o que já existe;
  - posições orgânicas e alertas de concorrentes precisam de um provedor pago de dados (DataForSEO ou similar), com o mesmo custo por uso do SEO Ninja.

Recomendação (inferência): construir no Nexcafe, nesta ordem:
1. Relatório semanal da Speed.
2. Auditoria agendada.
3. Posições e concorrentes com DataForSEO, quando houver orçamento para os dados.
4. Servidor MCP.

O SEO Ninja só compensa se a ideia for também vender SEO para outros negócios com a marca da Speed.
