# TNG Pesquisa: análise de produto (18/11/2026)

Status: concluída. Fontes:
- uso real com a conta do dono: Termos, 2 estudos e 2 tentativas de estratégia (as tentativas falharam e o crédito foi devolvido);
- leitura de todas as abas;
- código público do site (`assets/index-DOBFACx1.js`), incluindo o modelo do relatório em PDF.

Sem acesso ao servidor deles: o que está dito sobre o servidor vem dos nomes de funções e tabelas no código público.

## O que é

SaaS por assinatura para quem vende SEO local e perfil do Google a negócios locais. Cobre o ciclo inteiro da agência:
1. escolher o nicho (Prospecção);
2. achar empresas (lista do Maps);
3. medir a demanda (Estudo, Termos);
4. montar a ficha (Estratégia de perfil);
5. vender (relatório e orçamento em PDF com a marca da agência, Funil);
6. provar o resultado (links de WhatsApp com contagem).

## Pontos fortes

1. **Dado real em vez de palpite de IA.** A IA só sugere candidatas; o número vem do Planejador do Google Ads. A aba Termos é "sem IA no meio". Quando o Google esconde o volume, a ferramenta explica por quê, sem omitir nem inventar.
2. **Resultado que vira ação.** Separa "para contratar" (serviço na ficha e no site) de "para conteúdo" (pauta de blog).
3. **Entregável que vende.** Relatório A4 com a marca, a cor e o logo de quem assina, em forma de narrativa:
   - os termos mais procurados;
   - o que isso pode virar em clientes;
   - e as pessoas que perguntam para a IA;
   - o próximo passo.

   O acabamento é cuidadoso: fundo branco mesmo em modo escuro, cabeçalho de tabela repetido na quebra de página, gráfico de barras.
4. **Cota justa e previsível.**
   - A sobra acumula até 150 pesquisas.
   - Reabrir o histórico não gasta, e a pesquisa que falha volta sozinha com o motivo.
   - Termos já consultados vêm do cache.
   - 30 nichos ou 1.000 termos custam 1 pesquisa, e a lista do Maps reaberta não gasta.
5. **Espera honesta.** Avisa "costuma levar dois minutos" e mostra o cronômetro e a etapa ("A IA está montando", "Na fila do Google"). Pode-se sair da aba que a pesquisa continua no servidor.
6. **Texto na língua de quem usa.**
   - Explica cada coluna.
   - Dá erros que dizem o que fazer ("salve como .docx ou PDF").
   - Os exemplos são de negócio real.
7. **Prova de resultado com contagem limpa.** Um link de WhatsApp por origem (site, postagens, produtos, Instagram, agendamento).
   - Separa clique de pessoa.
   - Descarta robôs, prévias de link e quem repete em menos de 30 segundos.
   - Guarda 18 meses.
   - Mantém o link funcionando 30 dias depois do cancelamento, o que tira o medo de quem assina.
8. **Inteligência comercial, não só SEO.** O catálogo de 439 nichos traz ticket, quanto cobrar, peso do Google, disputa entre agências e recorrência, com nota de 0 a 100 e selo de "pouco explorado".
9. **Confiança e lei.**
   - Cancelamento sem falar com ninguém, com devolução em 7 dias (art. 49 do CDC).
   - Exportação dos dados em JSON (LGPD) e exclusão com avisos claros.
   - Indicação com crédito liberado só depois do prazo de arrependimento.
10. **Privacidade de verdade.** O briefing anexado é lido no navegador e não é enviado. Os dados do briefing ficam 90 dias e depois são apagados, e isso é avisado.
11. **Operação de uma pessoa bem automatizada:**
    - painel do dono com receita e custo de API medidos (não estimados);
    - régua de cobrança de 3, 7 e 15 dias;
    - nota fiscal automática pelo Asaas;
    - alertas e reentrega de pagamentos.
12. **Treinamento embutido**, com um vídeo curto por aba.
13. **Tecnologia enxuta e barata:** React, Vite e Tailwind numa página só; Supabase para login, banco, funções e arquivos; Cloudflare para a hospedagem e os links curtos.

## Pontos fracos observados

- **O resultado da IA muda entre execuções.** Com a mesma entrada, uma rodada gerou 95 candidatas e a outra 96. "Empréstimo com garantia de veículo" saiu como conteúdo numa e como contratar na outra.
- **Variantes do mesmo termo não são juntadas.** "Financiamento veículos" deu 10 e "financiamento de veículos" deu 70; "empréstimo para clt" e "empréstimo clt" deram os mesmos 260.
- **A Estratégia de perfil falhou duas vezes** ("a IA não devolveu o formato esperado"). O crédito foi devolvido, mas o recurso ficou indisponível.
- **Nada impede gerar em dobro.** Um segundo clique gerou um estudo repetido e gastou 1 pesquisa a mais.
- **Relatório e estratégia abrem em janela nova**, e alguns navegadores bloqueiam pop-up.
- **Não há filtro de conformidade por setor.** As candidatas incluíram "aprovação rápida", "sem comprovação de renda" e "consignado urgente", que o setor financeiro não pode usar em anúncio nem em promessa.

## O que levar para a Speed e o Nexcafe

- **Custo visível antes de cada ação e crédito devolvido em caso de falha:** padrão para o painel Speed Marketing.
- **Espera com etapa e tempo estimado:** vale para o GeoGrid, a saúde da ficha e a sincronização.
- **"Contratar" ou "conteúdo"** como critério para o calendário do blog e da ficha.
- **Links de WhatsApp por origem na ficha do Google e no Instagram**, somados à contagem do site que já está no ar.
- **Um relatório mensal da Speed no mesmo formato de narrativa** (o que se busca, de onde vieram os contatos, próximo passo) para acompanhar o marketing.
