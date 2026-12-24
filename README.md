# Relatório de viagem

Aplicativo de celular para caminhoneiro controlar viagens, diesel, despesas e frete, com fechamento por quinzena (dia 1 a 15 e dia 16 ao fim do mês). Funciona sem internet depois de aberto uma vez.

Os lançamentos ficam só no aparelho de quem usa. Nada é enviado para este repositório nem para outro servidor.

## Instalar no celular

Com o site ligado em Settings > Pages, abra o endereço no celular:

- Android (Chrome): menu de três pontos > Adicionar à tela inicial > Instalar.
- iPhone (Safari): Compartilhar > Adicionar à Tela de Início.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Tela e aparência |
| `app.js` | Telas, formulários e gravação dos dados |
| `calc.js` | Contas da quinzena, avisos de conferência, tipos de despesa e texto do WhatsApp |
| `xlsx.js` | Gera a planilha Excel do ano, com fórmulas |
| `sw.js` | Faz abrir sem internet e controla a versão |
| `manifest.json` | Nome e ícone do aplicativo instalado |

## Publicar uma mudança

1. Altere os arquivos.
2. Em `sw.js`, aumente o número da versão (`relatorio-v1` vira `relatorio-v2`). Sem isso, o celular continua na versão antiga.
3. Envie para a branch `main`. O celular baixa a versão nova ao abrir com internet e a mostra na abertura seguinte.

Ao mudar o formato dos dados, mantenha a leitura do que já está gravado no aparelho. Os dados ficam presos ao endereço do site: se ele mudar, é preciso salvar a cópia de segurança antes e trazê-la depois.
