# Como publicar o painel no GitHub (versão com build e Supabase)

Esta versão substitui o passo a passo anterior (que publicava por "Deploy from a branch"). Se você ainda **não publicou nada**, siga direto este.

## Antes de começar: guarde um backup
No painel que você usa hoje: **Configurações › Dados e backup › Baixar backup (JSON)**. Guarde o arquivo e **não o envie ao GitHub**. O endereço do GitHub é novo e começa **vazio**.

## 1. Conta e repositório
1. Crie a conta em github.com/signup e confirme o e-mail.
2. **+ › New repository**. Nome: `karts-print-painel`. Marque **Public** (na conta gratuita o GitHub Pages só publica repositórios públicos). Não marque README, .gitignore nem license. **Create repository**.

## 2. Credenciais do Supabase (opcional nesta etapa)
Siga os passos A e B do arquivo `INTEGRACAO-SUPABASE.md`. Sem elas o painel publica normalmente, só com o Supabase "não configurado".

## 3. Enviar os arquivos
Descompacte o zip, abra a pasta `karts-print-supabase` e, no repositório, use **uploading an existing file** (ou **Add file › Upload files**) para arrastar **tudo que está dentro dela**, incluindo as pastas `src` e `.github`. Faça o **Commit changes**. Não envie arquivos de backup (`.json`).

## 4. Ligar a publicação
**Settings › Pages › Source: GitHub Actions.** Depois abra a aba **Actions** e espere a execução ficar com ✓ verde (1 a 3 minutos). O link aparece nela: `https://SEU-USUARIO.github.io/karts-print-painel/`.

## 5. Trazer seus dados
Abra o link › **Configurações › Dados e backup › Restaurar de um backup › Escolher arquivo de backup**. O painel mostra um resumo e pede duas coisas antes de liberar o botão: **Baixar backup dos dados atuais** e **marcar a caixinha de confirmação**. Depois, **Restaurar agora**, e confira Início, Clientes e Financeiro.

## Para atualizar no futuro
Envie o novo `index.html` (nome exato) por **Add file › Upload files** e faça o commit. A publicação roda sozinha (veja em Actions). Abra o link com **Ctrl + F5**.

## Cuidados
- Repositório público = código visível. Os dados ficam só no navegador de cada pessoa. Quem tiver o link abre o painel vazio (não há login).
- Nunca envie backups (`.json`) nem planilhas com clientes.
- Um navegador, um conjunto de dados: celular e computador não se sincronizam. Use o backup.
- Limpar os dados do navegador apaga o painel: faça backups com frequência.
- Não hospede sites de terceiros na mesma conta do GitHub (todos os sites de `SEU-USUARIO.github.io` compartilham o armazenamento do navegador).
