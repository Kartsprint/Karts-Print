# Histórico

## 28/11/2026 · conexão com o Supabase (etapa 1)
- Projeto passa a ter build (Vite) e publicação por GitHub Actions.
- Conexão com o Supabase preparada com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, sem enviar nem ler dados e sem alterar o painel.
- Teste de conexão pelo console: `await kpSupabaseStatus()`.
- Trava de segurança: o build é interrompido se a chave informada for secreta.

## 27/11/2026 · estado do painel
- **Metas financeiras** (Financeiro › Metas): trilha de 10 etapas, depósitos com histórico, correção e exclusão. Controle à parte do caixa.
- **Compras parceladas** (Financeiro › Pagar): trilha de parcelas; cada parcela é uma despesa no mês do vencimento, ligada ao caixa só quando é paga.
- **Nova Visão geral do Financeiro**: período, comparação com o período anterior, saldo da empresa com opção de ocultar, gráficos, movimentações recentes e navegação em abas.
- **Novo Início**: saudação por horário, indicadores clicáveis, calendário compacto e lista de pedidos.
- **Gerar cobrança** (Clientes): arte em imagem com o valor pendente de cada pedido.

Antes disso: clientes, pedidos, orçamento rápido por imagem, fornecedores, estoque, produtos e serviços, precificação, caixa, pró-labore, relatórios, planejamento, Central Criativa, Marketing com Kanban, lixeira, backup com verificação de integridade e personalização visual.
