
import { criarClienteSupabase, verificarConexao } from './supabase.js'
import { sincronizarInicial } from './sync.js'

const { cliente, config } = criarClienteSupabase()

window.kpSupabase = cliente
window.kpSupabaseStatus = () => verificarConexao(config)

if (config.configurado) {
  console.info('[Karts Print] Supabase configurado:', config.host)
} else {
  console.info('[Karts Print] Supabase não configurado:', config.motivo)
}

const formulario = document.getElementById('kp-login-form')

if (formulario) {
  formulario.addEventListener('submit', async (event) => {
    event.preventDefault()

    const email = document.getElementById('kp-email').value.trim()
    const senha = document.getElementById('kp-password').value
    const mensagem = document.getElementById('kp-login-msg')

    if (!window.kpSupabase) {
      mensagem.textContent = 'Conexão com Supabase não configurada.'
      return
    }

    mensagem.textContent = 'Verificando acesso...'

    const { error } = await window.kpSupabase.auth.signInWithPassword({
      email,
      password: senha
    })

    if (error) {
      mensagem.textContent = 'Erro: ' + error.message
      return
    }

    try {
      mensagem.textContent = 'Enviando seus dados para a nuvem...'

      if (!window.kpPainelSync) {
        throw new Error('A conexão com os dados do painel não foi encontrada.')
      }

      const resultado = await sincronizarInicial(
        window.kpSupabase,
        () => window.kpPainelSync.obterDados()
      )

      if (resultado.status === 'nuvem_existente') {
        mensagem.textContent =
          'Já existem dados na nuvem. Nenhum dado local foi alterado. Precisamos conferir antes de continuar.'
        return
      }

      document.getElementById('kp-login').style.display = 'none'
      mensagem.textContent = 'Login realizado e primeira cópia enviada para a nuvem!'
      
      console.info('[Karts Print] Primeira sincronização concluída.')
    } catch (erro) {
      mensagem.textContent = 'Login realizado, mas houve um erro na sincronização: ' + erro.message
      console.error('[Karts Print] Erro na sincronização:', erro)
    }
  })
}
