# Karts Print · Painel de gestão

Painel de gestão da gráfica personalizada **Karts Print**: clientes, pedidos, orçamentos, estoque, financeiro, planejamento e marketing. O painel inteiro está no `index.html` (HTML, CSS e JavaScript puros).

## Estado atual
- Os dados ficam no **navegador** (`localStorage`), no aparelho em que você usa. Faça backup em **Configurações › Dados e backup**.
- A **conexão com o Supabase** está preparada (etapa 1), mas **nenhum dado é enviado ou lido**: veja [`INTEGRACAO-SUPABASE.md`](INTEGRACAO-SUPABASE.md).

## Como publicar
Veja [`COMO-PUBLICAR.md`](COMO-PUBLICAR.md). A publicação é feita pelo GitHub Actions (`.github/workflows/deploy.yml`) com o Vite.

## Estrutura
```
index.html                      o painel completo (+1 linha que carrega src/main.js)
src/main.js                     cria a conexão com o Supabase ao abrir o painel
src/supabase.js                 lê as variáveis, cria o cliente e testa a conexão
src/chave.js                    reconhece chave pública x secreta
vite.config.js                  build (caminhos relativos + trava contra chave secreta)
package.json                    dependências: @supabase/supabase-js e vite
.env.example                    modelo das variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
.github/workflows/deploy.yml    build e publicação no GitHub Pages
```

## Limites conhecidos
- Sem login e sem banco online: quem abre o link vê um painel vazio e só enxerga os dados do próprio navegador.
- Testado em Chromium (Chrome/Edge). Outros navegadores e celulares reais não foram testados.
- O WhatsApp é aberto com a mensagem pronta; o painel não envia nada sozinho.
