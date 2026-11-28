# Integração com o Supabase: etapa 1 (somente a conexão)

## O que esta etapa faz, e o que NÃO faz

**Faz:**
- instala o pacote `@supabase/supabase-js` e cria o cliente de conexão a partir de duas variáveis: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`;
- cria um teste de conexão que não usa tabelas;
- cria uma trava de segurança que impede publicar uma chave secreta por engano;
- passa a publicar o painel com um build (GitHub Actions), que é o que permite ler essas variáveis.

**Não faz (de propósito):**
- não muda nenhuma tela, nenhuma função e nenhum dado: o painel continua usando os dados do navegador, como hoje;
- não cria tabelas, não roda migrações, não lê nem envia nenhum dado ao Supabase;
- não cria login. A etapa 2 será o login (veja "Antes de guardar qualquer dado").

## Por que virou um projeto Vite

Variáveis `VITE_...` só existem em projetos Vite: o Vite as lê no momento do **build** e as grava dentro do site publicado. O painel era um arquivo único, sem build. Por isso o projeto agora tem `package.json`, `vite.config.js` e uma publicação por GitHub Actions. O `index.html` continua sendo o painel inteiro: ele só ganhou **uma linha** (veja a tabela).

## Arquivos

| Arquivo | Ação | Para que serve |
|---|---|---|
| `index.html` | **Modificar** | É o painel, idêntico ao anterior, com 1 linha a mais antes de `</body>`: `<script type="module" src="/src/main.js"></script>` |
| `package.json` | **Novo** | Dependências (`@supabase/supabase-js` e `vite`) e comandos (`dev`, `build`, `preview`) |
| `vite.config.js` | **Novo** | Caminhos relativos (funciona em qualquer endereço do GitHub Pages) e a **trava de segurança** do build |
| `src/main.js` | **Novo** | Cria a conexão ao abrir o painel e deixa `window.kpSupabase` e `window.kpSupabaseStatus()` disponíveis |
| `src/supabase.js` | **Novo** | Lê e valida as variáveis, cria o cliente e faz o teste de conexão |
| `src/chave.js` | **Novo** | Reconhece se a chave é pública ou **secreta** (usado pelo build e pelo navegador) |
| `.env.example` | **Novo** | Modelo das duas variáveis, para testar no seu computador |
| `.github/workflows/deploy.yml` | **Novo** | Faz o build e publica no GitHub Pages, lendo as variáveis dos *Secrets* |
| `.gitignore` | **Modificar** | Passa a ignorar `.env`, `node_modules/` e `dist/`, além dos backups |
| `README.md`, `COMO-PUBLICAR.md`, `CHANGELOG.md` | **Modificar** | Documentação atualizada |
| `.nojekyll` | **Pode apagar** | Não é mais necessário (a publicação agora é por Actions) |

## Passo a passo

### A. No Supabase: criar o projeto e copiar a URL e a chave pública

1. Crie a conta em supabase.com e um projeto (**New project**). Escolha a região mais próxima (por exemplo, América do Sul) e **guarde a senha do banco** num lugar seguro.
2. No projeto, abra **Settings** (configurações) e procure:
   - **Project URL**: o endereço do projeto, no formato `https://xxxxxxxx.supabase.co`;
   - **API Keys**: a **chave publicável** (`sb_publishable_...`). Se o seu projeto for antigo e só tiver as chaves antigas, copie a chave **`anon`**, ou use o botão **Create new API Keys** (criar as novas chaves é seguro e não desativa as antigas).
3. **Nunca copie** a chave **secreta** (`sb_secret_...`) nem a `service_role`. Elas dão acesso total ao banco.

> O nome da variável continua `VITE_SUPABASE_ANON_KEY`, como pedido, mas o valor pode ser a chave publicável nova. O Supabase está substituindo as chaves `anon` e `service_role` pelas publicável e secreta até o fim de 2026; o `createClient` aceita qualquer uma das duas como chave pública.

### B. No GitHub: guardar as credenciais

1. Abra o seu repositório e vá em **Settings › Secrets and variables › Actions**.
2. Clique em **New repository secret**.
3. Em **Name**, escreva exatamente `VITE_SUPABASE_URL`. Em **Secret**, cole a Project URL. Clique em **Add secret**.
4. Repita: **Name** `VITE_SUPABASE_ANON_KEY`, **Secret** a chave pública. **Add secret**.

> Os nomes precisam ser idênticos. O GitHub esconde os valores nos registros, mas, mesmo assim, **os dois valores aparecem dentro do site publicado** (é assim que o Vite funciona). Por isso só a chave **pública** pode ir aqui.

### C. No GitHub: enviar os arquivos e ligar a publicação

1. Descompacte o `.zip` e abra a pasta `karts-print-supabase`.
2. No repositório, clique em **Add file › Upload files** e arraste **tudo que está dentro da pasta**, incluindo as pastas `src` e `.github`. Faça o **Commit changes**.
   - Se a pasta `.github` não subir (alguns computadores a escondem), crie o arquivo pelo próprio GitHub: **Add file › Create new file**, digite `.github/workflows/deploy.yml` no nome (as barras criam as pastas), cole o conteúdo do arquivo `deploy.yml` e faça o commit.
3. Vá em **Settings › Pages**. Em **Source**, escolha **GitHub Actions** (não mais "Deploy from a branch").
4. Abra a aba **Actions**. Deve aparecer a execução "Publicar no GitHub Pages". Quando ficar com o ✓ verde (1 a 3 minutos), o link do painel aparece nessa execução e em Settings › Pages.

### D. Conferir que a conexão funciona

1. Abra o link do painel e pressione **F12** (console do navegador).
2. Deve aparecer: `[Karts Print] Supabase configurado (xxxxxxxx.supabase.co, chave publicável)...`
3. No console, escreva `await kpSupabaseStatus()` e tecle Enter. O esperado é `ok: true` e `mensagem: "Conexão com o Supabase funcionando."`.
4. Se aparecer "não configurado", os *Secrets* estão com nome errado ou vazios: confira o passo B e rode de novo (**Actions › Publicar no GitHub Pages › Re-run all jobs**).

### E. Testar no seu computador (opcional)

Precisa do Node.js (versão 20.19 ou mais nova). Copie `.env.example` para `.env.local`, preencha as duas variáveis e rode `npm install` e depois `npm run dev`. O arquivo `.env.local` nunca vai para o GitHub (o `.gitignore` bloqueia).

## Segurança: leia antes da próxima etapa

- **A chave pública aparece no site, e isso é normal**, mas só é seguro se **todas as tabelas tiverem o Row Level Security (RLS) ligado e com regras**. O RLS é o que decide o que cada pessoa pode ver ou mudar. Sem ele, qualquer visitante poderia ler e apagar seus dados.
- **Não crie tabelas nem rode as migrações antes de existir login.** As migrações propostas (pasta `banco-de-dados-proposto`) assumem usuário logado (`auth.uid()`), e o painel **não tem login**.
- **Quando houver login:** crie o seu usuário e **desative os cadastros públicos** no Supabase (Authentication › configurações de cadastro), para ninguém mais criar conta.
- **Chave secreta no GitHub:** o build **para** se detectar `sb_secret_...` ou `service_role` em `VITE_SUPABASE_ANON_KEY`. Se mesmo assim você colocar uma por engano em algum lugar, **gere uma nova no Supabase e apague a antiga**: o histórico do GitHub guarda o que foi enviado.
- **Dados de verdade:** continuam só no navegador. Faça backup (Configurações › Dados e backup).

## Próximas etapas (não feitas)

1. **Login** com o Supabase Auth (tela de entrada), mantendo o painel idêntico por dentro.
2. **Banco de dados:** testar as migrações em um projeto de teste, com RLS revisada, antes de usar o projeto real.
3. **Camada de dados:** passar a gravar no Supabase (com cópia local de segurança) e **migrar seus dados pelo backup**, sem apagar nada do navegador até você confirmar.

Cada etapa merece sua própria revisão. A etapa 3 é a maior e a mais arriscada.

## Voltar atrás (se algo der errado)

Em **Settings › Pages**, volte **Source** para **Deploy from a branch** (`main`, `/ (root)`) e, no repositório, envie de novo o `index.html` da versão anterior (o do primeiro zip, sem a linha do Supabase). O painel volta a ser publicado como antes.

## Se o build falhar

Aba **Actions › clique na execução com ✗ › clique no passo vermelho** e leia a mensagem. Os casos mais comuns:

| Mensagem | Causa |
|---|---|
| `BUILD INTERROMPIDO: ... chave SECRETA` | Você colocou a chave secreta no lugar da pública. Troque (e gere uma nova no Supabase). |
| `npm ERR! ...` ao instalar | Instabilidade do npm ou versão de pacote: rode de novo (**Re-run all jobs**); se repetir, me envie o texto do erro. |
| Página em branco no link | Confira em Settings › Pages se **Source** é **GitHub Actions** e se a execução terminou com ✓. |
