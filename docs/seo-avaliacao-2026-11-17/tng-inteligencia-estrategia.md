# TNG Pesquisa: a inteligência e a estratégia do projeto (18/11/2026)

Status: concluída, somente leitura. Nada foi alterado na Speed.

Fonte: o código público do site (`assets/index-DOBFACx1.js`), o uso real com a conta do dono e as abas.

As instruções que a IA recebe ficam no servidor deles e não aparecem. O que segue é o que dá para ver: fórmulas, faixas, campos e a ordem das coisas. As estatísticas de IA citadas no relatório deles são afirmações deles, não conferidas aqui.

## A estratégia em uma frase

Transformar dado do Google em argumento de venda para o pequeno negócio, e prender a agência num ciclo fechado: **prospectar → vender → entregar → provar o resultado**. Cada aba é uma etapa desse ciclo, e cada etapa gera a matéria-prima da seguinte.

## Motor 1: Estudo de cliente (demanda)

1. A agência descreve a empresa (ramo, serviços, foco, público, diferenciais, briefing).
2. A IA gera cerca de 95 **candidatas**: cada serviço vira o termo de contratação, a dúvida, a variação com a cidade e a variação de intenção ("quanto custa", "como funciona", "perto de mim").
3. Cada candidata é **validada no Planejador do Google Ads** para aquela cidade. Volta com volume, disputa, custo médio por clique e lance de topo. O termo já consultado vem do cache e não custa de novo.
4. Os termos são separados em **"para contratar"** (somam o número principal) e **"para conteúdo"** (viram pauta de blog e ficam fora do total). Os termos sem volume caem fora.
5. Os termos que o Google trava são mostrados assim mesmo, com o aviso de que a demanda real é maior. Isso vira argumento, não buraco.

Inteligência: a IA só imagina, o número vem do Google. E a separação por intenção já diz o que vira serviço na ficha e o que vira texto.

## Motor 2: Estratégia de perfil (a ficha pronta)

A IA devolve um pacote estruturado que é montado como uma **prévia que imita a ficha do Google**, com as abas Visão geral, Sobre, Fotos, Avaliações e Serviços. Campos:

- **nome sugerido com justificativa.** A regra é que palavra-chave no nome só entra se o ramo for disputado;
- categoria principal e categorias adicionais;
- descrição, horário, atributos e área de cobertura;
- **títulos de serviços e de produtos**, tirados do estudo;
- grupos de palavras-chave;
- **fotos a produzir**;
- **mensagem pronta para pedir avaliação**, com dicas;
- **plano de SEO local**, diagnóstico do perfil e "onde mais cadastrar" (diretórios);
- **pendências para concluir**, ou seja, o que falta o cliente informar.

Inteligência: a entrega da agência vira um documento que o cliente entende ("é assim que vai ficar"), e as pendências viram tarefa do cliente.

## Motor 3: Prospecção (qual nicho atacar)

Catálogo de 439 nichos montado à mão, com estes campos por nicho:
- ticket do cliente (mínimo e máximo);
- mensalidade que a agência pode cobrar (mínimo e máximo);
- **decisão local** (1 a 5), ou seja, o quanto o Google decide a compra;
- **concorrência** (1 a 5), quantas agências já atuam;
- **recorrência** (1 a 5), se o cliente final volta;
- **pouco explorado** (💎);
- uma observação.

**Fórmula do Potencial (0 a 100), lida no código:**

```
Potencial = 40 × mín(mensalidade média ÷ 1.500 ; 1)
          + 25 × decisão local ÷ 5
          + 15 × recorrência ÷ 5
          + 20 × (6 − concorrência) ÷ 5
```

O dinheiro pesa 40, a dependência do Google 25, a falta de concorrência 20 e a recorrência 15.

Depois da pesquisa na cidade, a nota é trocada pelo **volume real** daquele município. São até 30 nichos por consulta, cerca de 23 termos por nicho, e cada nicho tem um ⭐ "termo principal".

Inteligência: o produto não ensina só SEO; ensina **qual cliente vale a pena** e quanto cobrar dele.

## Motor 4: Lista de empresas do Maps (quem abordar)

Fica numa aba à parte, liberada por conta; a conta do dono não tem. Para cada empresa do nicho na cidade (de 20 a 300), traz:
- telefone e celular;
- site, com a situação dele;
- nota e número de avaliações;
- se o perfil é verificado, as fotos e a descrição;
- a **posição numa busca feita do centro da cidade**.

Cada empresa ganha **pontos e faixa** (a conta é feita no servidor; acima de 50 pontos ganha destaque). Um botão manda a empresa direto para o funil.

O próprio produto ensina a usar a posição como **conversa de venda** ("vocês aparecem em 7º quando alguém procura do centro") e avisa para não prometer que é a posição que todo mundo vê.

## Motor 5: Relatório de demanda (a peça que vende)

Narrativa fixa, em A4, com a marca da agência:

1. **Número principal:** as buscas por mês na cidade.
2. **Os termos mais procurados**, em gráfico e tabela.
3. **Custo evitado:** visitas por mês × **lance de topo** (e não o custo médio, "porque é essa posição que o SEO busca"). Mostra o valor por mês e por ano, com a frase "todo mês, para sempre, ou o tráfego para no dia em que você desligar".
4. **"O que isso pode virar em clientes":**
   - de **20% a 35%** das buscas chegam até o negócio;
   - de **5% a 12%** dessas viram contato (ligação, WhatsApp ou visita).

   Vem marcado como projeção, não promessa.
5. **Os termos que o Google esconde**, usados como argumento de que a demanda real é maior.
6. **Temas para conteúdo** (pautas de blog).
7. **As pessoas que perguntam para a IA**, com estatísticas de pesquisas de 2026 citadas por eles:
   - 45% usaram IA para pedir indicação de negócio local;
   - 63% confiam na indicação;
   - 88% conferem as avaliações depois;
   - o ChatGPT recomenda cerca de 1% dos negócios locais.

   A conclusão é que "o trabalho é o mesmo nos dois canais".
8. **O próximo passo** e uma mensagem de fechamento escrita pela agência.

Inteligência: cada seção responde a uma objeção do cliente. "Tem procura?", "Não é mais barato anunciar?", "Quanto isso vira de cliente?", "E a IA?", "O que eu faço agora?".

## Motor 6: Links de WhatsApp (a prova do resultado)

- **Um link curto por origem:** site, postagens do Google, produtos do Google, agendamento, pedidos, cardápio, reservas, Instagram e outros. O link redireciona para o WhatsApp com uma mensagem pronta que diz a origem.
- **Contagem limpa:**
  - separa clique de pessoa (pela conexão de internet);
  - descarta robôs, a prévia que o WhatsApp e o Instagram montam e a mesma pessoa repetindo em menos de 30 segundos.
- **Relatório** por dia, por dia da semana, mês a mês e por origem, guardado por 18 meses.
- **Carência:** o link continua funcionando 30 dias depois de cancelar a assinatura.

Inteligência: o link entra no Google, no Instagram e no material impresso do cliente. Trocar de ferramenta passa a dar trabalho, então a retenção vem embutida. E o relatório de cliques justifica a mensalidade todo mês.

## Motor 7: Funil, orçamento e marca

- Funil com Prospect, Proposta e Fechado; a situação do cliente sai do funil.
- Catálogo de serviços da agência, com descrição padrão e valores.
- Orçamento em PDF que entra no funil como cartão novo na coluna Proposta.
- Marca da agência (logo, cor, contato, mensagem de fechamento) em todos os PDFs. O cliente final nunca vê o TNG.

## Modelo de negócio

- **Assinatura com cota:** 40 pesquisas ("Geral") ou 50 ("Aluno", ligado a curso ou mentoria). A sobra acumula até 150, e há pacote extra.
- **Custo controlado:**
  - cache de termos e de listas do Maps;
  - 30 nichos ou 1.000 termos por 1 pesquisa;
  - estorno automático em falha;
  - custo de API medido por chamada no painel do dono.
- **Crescimento:** indicação com 10 créditos, liberados depois do prazo de arrependimento.
- **Operação de uma pessoa:**
  - cobrança pelo Asaas com nota fiscal automática;
  - régua de atraso de 3, 7 e 15 dias;
  - alertas;
  - vídeos curtos por aba.
- **Confiança:** cancelamento sem falar com ninguém, devolução em 7 dias, exportação dos dados e exclusão da conta.

## Como isso se aplica à Speed (sem mudar nada agora)

- **Projeção de contatos:** a conta das faixas (20–35% e 5–12%) aplicada às buscas reais de Varginha dá uma estimativa de contatos por produto. Por exemplo, empréstimo CLT, com 260 buscas por mês, daria de 3 a 11 contatos por mês se a Speed estiver bem posicionada.
- **Custo evitado (lance de topo × visitas)** é a forma de medir quanto o SEO da Speed economiza em anúncio.
- **Link por origem com contagem limpa** fecha a medição que hoje só existe no site.
- **Um relatório mensal da Speed** na mesma narrativa: o que se busca, de onde vieram os contatos e o próximo passo.
