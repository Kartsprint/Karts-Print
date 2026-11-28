import { createClient } from '@supabase/supabase-js'
import { diagnosticarChave } from './chave.js'

/**
 * Lê e valida as duas variáveis de ambiente.
 * Não lança erro: se faltar algo, devolve { configurado: false, motivo } e o painel segue funcionando como hoje.
 */
export function lerConfig(env) {
  const url = String((env && env.VITE_SUPABASE_URL) || '').trim().replace(/\/+$/, '')
  const chave = String((env && env.VITE_SUPABASE_ANON_KEY) || '').trim()
  if (!url || !chave) {
    return { configurado: false, motivo: 'VITE_SUPABASE_URL e/ou VITE_SUPABASE_ANON_KEY não foram definidas.' }
  }
  let u
  try {
    u = new URL(url)
  } catch (e) {
    return { configurado: false, motivo: 'VITE_SUPABASE_URL não é um endereço válido.' }
  }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) {
    return { configurado: false, motivo: 'VITE_SUPABASE_URL precisa começar com https://.' }
  }
  const d = diagnosticarChave(chave)
  if (d.secreta) {
    return { configurado: false, motivo: 'A chave informada é SECRETA e foi recusada. Use somente a chave pública.' }
  }
  return { configurado: true, url, chave, host: u.host, tipoChave: d.tipo }
}

/** Cria o cliente do Supabase (ou devolve null quando não está configurado). Não envia nem lê nenhum dado. */
export function criarClienteSupabase(env = import.meta.env, criar = createClient) {
  const config = lerConfig(env)
  if (!config.configurado) return { cliente: null, config }
  const cliente = criar(config.url, config.chave, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // chave de armazenamento própria, fora do prefixo "kp." (não entra no backup do painel)
      storageKey: 'sb-karts-print-auth'
    }
  })
  return { cliente, config }
}

/**
 * Teste de conexão que NÃO usa tabelas: pergunta ao Supabase as configurações públicas de autenticação.
 * Serve só para confirmar que a URL e a chave estão corretas.
 */
export async function verificarConexao(config, buscar = (...a) => fetch(...a)) {
  if (!config.configurado) return { ok: false, etapa: 'configuração', mensagem: config.motivo }
  try {
    const r = await buscar(config.url + '/auth/v1/settings', { headers: { apikey: config.chave } })
    if (r.ok) return { ok: true, etapa: 'conexão', mensagem: 'Conexão com o Supabase funcionando.', host: config.host, chave: config.tipoChave }
    if (r.status === 401 || r.status === 403) {
      return { ok: false, etapa: 'chave', status: r.status, mensagem: 'O Supabase recusou a chave (VITE_SUPABASE_ANON_KEY). Confira se copiou a chave pública do projeto certo.' }
    }
    return { ok: false, etapa: 'resposta', status: r.status, mensagem: 'O Supabase respondeu com um erro inesperado.' }
  } catch (e) {
    return { ok: false, etapa: 'rede', mensagem: 'Não consegui falar com o Supabase. Confira a URL (VITE_SUPABASE_URL) e a internet.' }
  }
}
