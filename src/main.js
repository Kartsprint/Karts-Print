
import {
  criarClienteSupabase,
  verificarConexao
} from './supabase.js'

import {
  sincronizarInicial,
  salvarDadosNaNuvem
} from './sync.js'

const { cliente, config } = criarClienteSupabase()

window.kpSupabase = cliente
window.kpSupabaseStatus = () => verificarConexao(config)

if (config.configurado) {
  console.info('[Karts Print] Supabase configurado:', config.host)
} else {
  console.info('[Karts Print] Supabase não configurado:', config.motivo)
}

let versaoAtual = localStorage.getItem('kp_sync_versao') || ''
let sincronizacaoAtiva = false
let restaurando = false
let temporizador = null
let salvando = false
let envioPendente = false

function definirVersao(versao) {
  versaoAtual = versao || ''
  if (versaoAtual) {
    localStorage.setItem('kp_sync_versao', versaoAtual)
  }
}

function ativarSincronizacao() {
  sincronizacaoAtiva = true

  if (localStorage.getItem('kp_sync_pendente') === '1') {
    agendarEnvio(500)
  }

  console.info('[Karts Print] Envio automático ativado.')
}

function agendarEnvio(atraso = 1200) {
  if (!sincronizacaoAtiva || restaurando) return

  if (salvando) {
    envioPendente = true
    return
  }

  clearTimeout(temporizador)

  temporizador = setTimeout(enviarAlteracoes, atraso)
}

async function enviarAlteracoes() {
  if (!sincronizacaoAtiva || restaurando) return

  if (salvando) {
    envioPendente = true
    return
  }

  if (!versaoAtual || !window.kpPainelSync) return

  salvando = true
  envioPendente = false

  try {
    const dados = window.kpPainelSync.obterDados()

    const resultado = await salvarDadosNaNuvem(
      window.kpSupabase,
      dados,
      versaoAtual
    )

    if (resultado.status === 'conflito') {
      sincronizacaoAtiva = false

      console.error(
        '[Karts Print] CONFLITO: os dados da nuvem mudaram. ' +
        'O envio foi interrompido para proteger suas informações.'
      )

      return
    }

    definirVersao(resultado.atualizadoEm)

    localStorage.removeItem('kp_sync_pendente')

    console.info('[Karts Print] Dados enviados para a nuvem.')

  } catch (erro) {
    console.error(
      '[Karts Print] Falha ao enviar alterações:',
      erro
    )

  } finally {
    salvando = false

    if (envioPendente && sincronizacaoAtiva) {
      agendarEnvio(500)
    }
  }
}

// Recebe avisos do armazenamento do painel.
window.kpSyncNotificarAlteracao = function () {
  if (!sincronizacaoAtiva || restaurando) return

  localStorage.setItem('kp_sync_pendente', '1')
  agendarEnvio()
}

// Prepara a sessão e verifica se é necessário restaurar dados.
async function prepararSessao() {
  if (!window.kpSupabase) {
    throw new Error('Supabase não está conectado.')
  }

  if (!window.kpPainelSync) {
    throw new Error('Conexão com os dados do painel não encontrada.')
  }

  const resultado = await sincronizarInicial(
    window.kpSupabase,
    () => window.kpPainelSync.obterDados()
  )

  if (resultado.status === 'enviado') {
    definirVersao(resultado.atualizadoEm)
    localStorage.removeItem('kp_sync_pendente')

    ativarSincronizacao()
    return
  }

  if (resultado.status !== 'nuvem_existente') {
    throw new Error('Resultado inesperado da sincronização.')
  }

  if (
    !resultado.dados ||
    typeof resultado.dados !== 'object' ||
    Array.isArray(resultado.dados)
  ) {
    throw new Error('Os dados encontrados na nuvem são inválidos.')
  }

  const versaoRemota = resultado.atualizadoEm
  const pendente = localStorage.getItem('kp_sync_pendente') === '1'

  // Aparelho novo: recebe a cópia existente na nuvem.
  if (!versaoAtual) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  // Existem alterações locais ainda não enviadas.
  if (pendente) {
    if (versaoAtual !== versaoRemota) {
      sincronizacaoAtiva = false

      throw new Error(
        'Conflito: a nuvem foi alterada enquanto existem ' +
        'alterações locais pendentes. Os dados locais foram preservados.'
      )
    }

    ativarSincronizacao()
    return
  }

  // A nuvem mudou desde a última sincronização.
  if (versaoAtual !== versaoRemota) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  // As versões são iguais: pode ativar o envio.
  definirVersao(versaoRemota)
  ativarSincronizacao()
}

function restaurarDaNuvem(dados, versao) {
  restaurando = true
  sincronizacaoAtiva = false

  try {
    window.kpPainelSync.restaurarDados(dados)

    definirVersao(versao)
    localStorage.removeItem('kp_sync_pendente')

    console.info('[Karts Print] Dados restaurados da nuvem.')

  } finally {
    restaurando = false
  }

  location.reload()
}

// Reconhece uma sessão já existente.
if (window.kpSupabase) {
  window.kpSupabase.auth.getSession()
    .then(async ({ data, error }) => {
      if (error) throw error
      if (!data.session) return

      await prepararSessao()

      const login = document.getElementById('kp-login')
      if (login) login.style.display = 'none'
    })
    .catch((erro) => {
      console.error(
        '[Karts Print] Erro ao preparar sincronização:',
        erro
      )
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
      const { error } =
        await window.kpSupabase.auth.signInWithPassword({
          email,
          password: senha
        })

      if (error) {
        mensagem.textContent = 'Erro: ' + error.message
        return
      }

      mensagem.textContent = 'Verificando dados na nuvem...'

      await prepararSessao()

      const login = document.getElementById('kp-login')
      if (login) login.style.display = 'none'

      mensagem.textContent = 'Login realizado com sucesso!'

    } catch (erro) {
      mensagem.textContent =
        'Erro na preparação da sincronização: ' + erro.message

      console.error('[Karts Print] Erro:', erro)
    }
  })
}
