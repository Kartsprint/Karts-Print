import { defineConfig, loadEnv } from 'vite'
import { diagnosticarChave } from './src/chave.js'

export default defineConfig(({ mode }) => {
  // Trava de segurança: tudo que começa com VITE_ vira texto público no site publicado.
  // Se alguém colocar uma chave SECRETA (service_role ou sb_secret_) no lugar da chave pública,
  // o build é interrompido e nada é publicado.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const chave = diagnosticarChave(env.VITE_SUPABASE_ANON_KEY)
  if (chave.secreta) {
    throw new Error(
      '\n[Karts Print] BUILD INTERROMPIDO: VITE_SUPABASE_ANON_KEY contém uma chave SECRETA ' +
        '(service_role / sb_secret_). Ela ficaria pública no site. Use somente a chave pública ' +
        '(anon ou sb_publishable_...), apague a chave secreta do GitHub e gere uma nova no Supabase.\n'
    )
  }

  return {
    // './' = caminhos relativos: funciona em qualquer endereço do GitHub Pages (inclusive /nome-do-repositorio/)
    base: './',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      // O painel tem CSS dentro do index.html; não reescrevemos esse CSS no build.
      cssMinify: false
    }
  }
})
