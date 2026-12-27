# Truckerson

Aplicativo de celular para caminhoneiro controlar viagens, diesel, despesas e frete, com fechamento por quinzena (dia 1 a 15 e dia 16 ao fim do mês). Funciona sem internet depois de aberto uma vez.

- **Entrada:** senha de 4 números, criada no primeiro uso. Depois de 3 minutos sem mexer, pede de novo. É uma barreira contra curiosos, sem criptografia. Quem esquecer a senha cria outra segurando "Fala, Quebra-Galho" por 5 segundos; nada é apagado.
- **Ajustes (engrenagem no topo):** travar na hora, trocar a senha (pede a atual) e nome e placa.
- **Lançar:** viagens, diesel, despesas e fretes, sempre na quinzena de hoje. A viagem pode ser lançada em duas partes ("Estou saindo", com destino e frete, e na chegada só o km final) ou inteira de uma vez ("Já cheguei"). O aplicativo abre na opção usada da última vez. O tipo da despesa é marcado pelo que a pessoa escreve. Número muito fora do normal ou frete repetido pede confirmação, e o que foi digitado pela metade volta se o celular fechar o aplicativo.
- **Fechamento:** soma da quinzena, pontos para conferir, texto para WhatsApp e cópia de segurança ao fechar.
- **Avisos:** contas a pagar (com parcelas), fretes a receber e manutenção por km.
- **Ano:** resultado por quinzena, lucro por destino e planilha Excel.

Regras que valem lembrar: uma conta só entra nas despesas quando é marcada como paga; o frete conta na quinzena da viagem, mesmo que o dinheiro venha depois; a viagem lançada na saída só entra nas contas na chegada, na quinzena em que chegou; o lucro por destino é estimado, dividindo o gasto da quinzena pelos km de cada viagem.

Os lançamentos ficam só no aparelho de quem usa. Nada é enviado para este repositório nem para outro servidor.

## Instalar no celular

Com o site ligado em Settings > Pages, abra o endereço no celular:

- Android (Chrome): menu de três pontos > Adicionar à tela inicial > Instalar.
- iPhone (Safari): Compartilhar > Adicionar à Tela de Início. No iOS 26, Compartilhar fica dentro dos três pontinhos.

Vale instalar antes de começar a usar: aberto pelo Safari, o iPhone pode apagar os dados depois de 7 dias sem uso, e o aplicativo instalado não enxerga o que foi lançado no Safari. Nesse caso, salve a cópia de segurança no Safari e traga no aplicativo instalado. Aberto pelo navegador do celular, o próprio aplicativo mostra esse aviso.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Tela e aparência |
| `app.js` | Telas, formulários e gravação dos dados |
| `trava.js` | Tela de entrada com senha |
| `calc.js` | Contas da quinzena, perguntas de conferência, tipos de despesa e texto do WhatsApp |
| `xlsx.js` | Gera a planilha Excel do ano, com fórmulas |
| `sw.js` | Faz abrir sem internet e controla a versão |
| `manifest.json` | Nome e ícone do aplicativo instalado |

## Publicar uma mudança

1. Altere os arquivos.
2. Em `sw.js`, aumente o número da versão (`relatorio-v10` vira `relatorio-v11`). Sem isso, o celular continua na versão antiga.
3. Envie para a branch `main`. Ao abrir com internet, o celular baixa a versão nova e já troca para ela. Se houver um formulário aberto, a troca espera ele ser fechado.

Ao mudar o formato dos dados, mantenha a leitura do que já está gravado no aparelho. Os dados ficam presos ao endereço do site: se ele mudar, é preciso salvar a cópia de segurança antes e trazê-la depois.
