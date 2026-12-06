# Gestão de Kitnets

Programa para Windows que gerencia as 16 kitnets: cadastro de moradores com os dados legais, cobranças de aluguel e outros valores, despesas e consertos, relatório detalhado por kitnet e mensagens padrão de WhatsApp.

## Como instalar

1. Abra a página de [Releases](../../releases/latest).
2. Baixe o arquivo **Gestao de Kitnets Setup x.y.z.exe** e execute.
3. O Windows pode mostrar o aviso "O Windows protegeu seu computador". Clique em **Mais informações** e depois em **Executar assim mesmo** (o instalador não tem assinatura digital paga).

## Atualizações

O programa confere sozinho se há versão nova ao abrir. Quando houver, ele baixa e pergunta se você quer reiniciar para atualizar. Seus dados não são afetados.

## Seus dados

Os dados ficam **somente no seu computador**, em um arquivo, e são salvos automaticamente a cada alteração. O programa guarda uma cópia por dia (últimos 60 dias). Neste repositório há apenas o código do programa, nunca os dados dos moradores.

No menu **Backup** do programa há o botão para abrir a pasta dos dados.

## Para o desenvolvedor

A cada push na branch `main` com o número de `version` do `package.json` ainda não publicado, o GitHub Actions gera o instalador e cria a release automaticamente. Para lançar uma atualização, aumente a `version` (por exemplo, 1.0.1) junto com as mudanças.
