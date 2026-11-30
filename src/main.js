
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

// Reconhece a sessão e restaura os dados da nuvem.
if (window.kpSupabase) {
  window.kpSupabase.auth.getSession()
    .then(async ({ data, error }) => {
      if (error) throw error
      if (!data.session) return

      const login = document.getElementById('kp-login')

      // Evita repetir a restauração depois de atualizar a página.
      if (sessionStorage.getItem('kp_restauracao_concluida') === '1') {
        sessionStorage.removeItem('kp_restauracao_concluida')
        if (login) login.style.display = 'none'
        return
      }

      try {
        if (!window.kpPainelSync) {
          throw new Error('Conexão com os dados do painel não encontrada.')
        }

        const resultado = await sincronizarInicial(
          window.kpSupabase,
          () => window.kpPainelSync.obterDados()
        )

        if (resultado.status === 'nuvem_existente') {
          if (
            !resultado.dados ||
            typeof resultado.dados !== 'object' ||
            Array.isArray(resultado.dados)
          ) {
            throw new Error('Os dados encontrados na nuvem são inválidos.')
          }

          window.kpPainelSync.restaurarDados(resultado.dados)

          sessionStorage.setItem('kp_restauracao_concluida', '1')
          location.reload()
          return
        }

        if (login) login.style.display = 'none'

      } catch (erro) {
        console.error('[Karts Print] Erro ao carregar dados:', erro)
      }
    })
    .catch((erro) => {
      console.error('[Karts Print] Erro ao verificar sessão:', erro)
    })
}

// Formulário de login.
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

    try {
      const { error: erroLogin } =
        await window.kpSupabase.auth.signInWithPassword({
          email,
          password: senha
        })

      if (erroLogin) {
        mensagem.textContent = 'Erro: ' + erroLogin.message
        return
      }

      if (!window.kpPainelSync) {
        throw new Error('A conexão com os dados do painel não foi encontrada.')
      }

      mensagem.textContent = 'Verificando os dados na nuvem...'

      const resultado = await sincronizarInicial(
        window.kpSupabase,
        () => window.kpPainelSync.obterDados()
      )

      if (resultado.status === 'nuvem_existente') {
        if (
          !resultado.dados ||
          typeof resultado.dados !== 'object' ||
          Array.isArray(resultado.dados)
        ) {
          throw new Error('Os dados encontrados na nuvem são inválidos.')
        }

        mensagem.textContent = 'Restaurando os dados neste dispositivo...'

        window.kpPainelSync.restaurarDados(resultado.dados)

        sessionStorage.setItem('kp_restauracao_concluida', '1')
        mensagem.textContent = 'Dados restaurados! Atualizando o painel...'

        location.reload()
        return
      }

      if (resultado.status === 'enviado') {
        const login = document.getElementById('kp-login')
        if (login) login.style.display = 'none'

        mensagem.textContent =
          'Login realizado e primeira cópia enviada para a nuvem!'

        console.info('[Karts Print] Primeira sincronização concluída.')
        return
      }

      throw new Error('Resultado inesperado da sincronização.')

    } catch (erro) {
      mensagem.textContent =
        'Login realizado, mas houve um erro na sincronização: ' + erro.message

      console.error('[Karts Print] Erro na sincronização:', erro)
    }
  })
}
