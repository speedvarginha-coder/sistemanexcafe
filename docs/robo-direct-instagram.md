# Robô de resposta no Direct do Instagram (stories de caixinha)

Situação em 19/11/2026. O robô ainda **não existe**. O usuário vai procurar outra opção para substituir o ManyChat. Até lá, as respostas no Direct são feitas à mão com as mensagens abaixo.

## O que o robô precisa fazer

Os stories de caixinha terminam com "Responda **CLT** / **FOLHA** / **INSS** que te chamo no WhatsApp". Quando alguém responder ao story (ou mandar a palavra no Direct), o robô deve:

1. reconhecer a palavra (CLT, FOLHA ou INSS, sem diferenciar maiúscula e minúscula);
2. responder na hora, no Direct, com a mensagem da palavra e o link do WhatsApp;
3. deixar o clique contado no Nexcafe (os links abaixo já contam).

Regra da Meta: só é possível responder a quem escreveu primeiro, e em até 24 horas depois da mensagem da pessoa.

## Já pronto (publicado em 19/11/2026)

Links curtos que abrem o WhatsApp da Speed, (35) 3067-5017, com mensagem pronta e contam o toque:

| Palavra | Link | Mensagem que já vem escrita no WhatsApp |
|---|---|---|
| CLT | `speedfinanceira.com.br/w/story-clt` | Olá! Respondi CLT no story da Speed Financeira e quero simular o consignado CLT. |
| FOLHA | `speedfinanceira.com.br/w/story-folha` | Olá! Respondi FOLHA no story da Speed Financeira. Quero saber se a minha empresa tem convênio. Trabalho na empresa: |
| INSS | `speedfinanceira.com.br/w/story-inss` | Olá! Respondi INSS no story da Speed Financeira e quero comparar o meu empréstimo. |
| FGTS | `speedfinanceira.com.br/w/story-fgts` | Olá! Respondi FGTS no story da Speed Financeira e quero saber quanto consigo antecipar. |
| CARRO | `speedfinanceira.com.br/w/story-carro` | Olá! Respondi CARRO no story da Speed Financeira e quero simular um financiamento de veículo. |
| SIMULAR | `speedfinanceira.com.br/w/story-simular` | Olá! Respondi SIMULAR no story da Speed Financeira e quero fazer uma simulação. |

Desde 24/11/2026 o plano é de 10 stories por dia (4 manhã, 3 tarde, 3 noite), um tema por dia: seg CLT, ter INSS, qua FGTS, qui financiamento de veículos, sex portabilidade INSS, sáb dúvidas e simulações, dom organização financeira. Cada tema novo precisa da sua origem `story-<tema>` aqui e no Nexcafe. Os dias são gerados com `python gerar_stories.py AAAA-MM-DD` (lista `DIAS`).

- Arquivo no site: `L:\Meu Drive\Criar Site Speed Financeira\site\build\wa-clique.php` (lista `ORIGENS`). Regra `/w/<origem>` no `.htaccess` da mesma pasta.
- No Nexcafe: `server/wa-cliques.js` (lista `ORIGENS`). Os toques aparecem em Financeira > "Cliques no WhatsApp por origem" como "Story caixinha · CLT / FOLHA / INSS".
- Para uma palavra nova: acrescentar a origem nos dois arquivos, subir só o `wa-clique.php` por FTP e reiniciar a tarefa `LanHouseManager-Servidor`.

## Mensagens de resposta (usar no robô ou à mão)

**CLT**
> Oi! Aqui é da Speed Financeira. Vamos simular o seu consignado CLT? Toque no link e fale com a gente no WhatsApp: speedfinanceira.com.br/w/story-clt

**FOLHA**
> Oi! Aqui é da Speed Financeira. Para conferir se a sua empresa tem convênio, toque no link e mande o nome da empresa no WhatsApp: speedfinanceira.com.br/w/story-folha

**INSS**
> Oi! Aqui é da Speed Financeira. Para comparar o seu empréstimo, toque no link e fale com a gente no WhatsApp: speedfinanceira.com.br/w/story-inss. Se puder, tenha em mãos o extrato de empréstimos do Meu INSS.

Ao abrir a conversa no WhatsApp, registrar a pessoa no Nexcafe (Financeira > Novo contato), com origem Instagram e a dúvida marcada. Isso alimenta as próximas caixinhas.

## Opções avaliadas

### ManyChat (recomendado em 19/11, não adotado)
- Parceiro oficial da Meta; tem gatilho de resposta ao story (Story Reply) e palavra-chave no Direct.
- O usuário cria a conta e conecta o Instagram; as 3 automações usam as mensagens acima.
- Contras: planos maiores pagos; conversas ficam na ferramenta (os cliques chegam ao Nexcafe pelos links).

### Robô próprio (webhook na Hostinger + Nexcafe)
Como seria: um arquivo PHP no site recebe os avisos de mensagem da Meta, confere a assinatura, reconhece a palavra e responde pela API de mensagens; o Nexcafe lê a contagem, como já faz com o `wa-clique.php`.

O que a documentação da Meta exige (lida em 19/11/2026):
- App na Meta (developers.facebook.com) com o produto Instagram, permissões `instagram_business_basic` e `instagram_business_manage_messages`, e assinatura do webhook `messages`.
- O app precisa estar em modo **Live** para a Meta enviar os avisos.
- Acesso padrão vale para contas próprias; acesso avançado (com verificação da empresa e revisão do app) é exigido para contas de terceiros. A documentação não deixa claro se o acesso padrão basta para receber mensagens de qualquer pessoa na própria conta, e há relato de desenvolvedor com app Live e acesso padrão que não recebia as mensagens.
- Prazo incerto (revisão da Meta pode levar semanas) e sem garantia de aprovação. Criar o app e verificar a empresa são passos do dono da conta.

Fontes:
- https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api
- https://developers.facebook.com/docs/instagram-platform/webhooks
- https://developers.facebook.com/docs/instagram-platform/app-review
- https://developers.facebook.com/community/threads/2029428894384878/

### Critérios para comparar outras ferramentas
Ao avaliar uma alternativa, conferir:
1. É parceira oficial da Meta (usa a API oficial, sem automação de login que arrisque bloquear a conta)?
2. Tem gatilho de **resposta ao story** com palavra-chave, além de palavra-chave no Direct?
3. Permite mensagem com link (os links `/w/story-*` acima)?
4. Custo mensal e limite de contatos ou mensagens no plano.
5. Exporta os contatos ou avisa por webhook (para no futuro registrar o contato no Nexcafe sozinho)?

## Stories que dependem disto

Agendados no Metricool (Story do Instagram, publicação automática):
- seg 23/11, 11h00 e 11h02: nome sujo e carteira assinada (CLT)
- qua 25/11, 11h00 e 11h02: desconto em folha (FOLHA)
- sex 27/11, 10h00 e 10h02: portabilidade INSS (INSS)

Gerador das artes: `D:\Gestão Speed Financeira Marketing\marketing\social\gerar_stories.py`.
