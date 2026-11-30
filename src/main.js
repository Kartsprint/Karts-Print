
import {
  criarClienteSupabase,
  verificarConexao
} from './supabase.js'

import {
  sincronizarInicial,
  salvarDadosNaNuvem,
  ouvirAlteracoesNuvem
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
let canalRealtime = null

function definirVersao(versao) {
  versaoAtual = versao || ''

  if (versaoAtual) {
    localStorage.setItem('kp_sync_versao', versaoAtual)
  }
}

function ativarSincronizacao() {
  sincronizacaoAtiva = true

  console.info('[Karts Print] Envio automático ativado.')

  if (localStorage.getItem('kp_sync_pendente') === '1') {
    agendarEnvio(500)
  }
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
        '[Karts Print] Conflito: a nuvem mudou em outro dispositivo. ' +
        'O envio foi interrompido para proteger os dados.'
      )

      return
    }

    definirVersao(resultado.atualizadoEm)
    localStorage.removeItem('kp_sync_pendente')

    console.info('[Karts Print] Dados enviados para a nuvem.')

  } catch (erro) {
    console.error('[Karts Print] Falha ao enviar:', erro)

  } finally {
    salvando = false

    if (envioPendente && sincronizacaoAtiva) {
      agendarEnvio(500)
    }
  }
}

window.kpSyncNotificarAlteracao = function () {
  if (!sincronizacaoAtiva || restaurando) return

  localStorage.setItem('kp_sync_pendente', '1')
  agendarEnvio()
}

function restaurarDaNuvem(dados, versao) {
  if (restaurando) return

  restaurando = true
  sincronizacaoAtiva = false

  try {
    window.kpPainelSync.restaurarDados(dados)

    definirVersao(versao)
    localStorage.removeItem('kp_sync_pendente')

    console.info('[Karts Print] Atualização recebida da nuvem.')

  } catch (erro) {
    console.error('[Karts Print] Erro ao restaurar:', erro)
    restaurando = false
    return
  }

  location.reload()
}

async function conectarRealtime() {
  if (canalRealtime) return

  canalRealtime = await ouvirAlteracoesNuvem(
    window.kpSupabase,

    (registro) => {
      if (!registro || !registro.atualizado_em) return
      if (restaurando || salvando) return

      // Ignora a confirmação da própria versão.
      if (registro.atualizado_em === versaoAtual) return

      // Não substitui alterações locais ainda não enviadas.
      if (
        localStorage.getItem('kp_sync_pendente') === '1'
      ) {
        sincronizacaoAtiva = false

        console.error(
          '[Karts Print] Atualização remota recebida, mas existem ' +
          'alterações locais pendentes. Atualização automática pausada ' +
          'para proteger seus dados.'
        )

        return
      }

      if (
        !registro.dados ||
        typeof registro.dados !== 'object' ||
        Array.isArray(registro.dados)
      ) {
        console.error('[Karts Print] Dados remotos inválidos.')
        return
      }

      restaurarDaNuvem(
        registro.dados,
        registro.atualizado_em
      )
    },

    (status) => {
      console.info('[Karts Print] Realtime:', status)
    }
  )
}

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

    await conectarRealtime()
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
  const pendente =
    localStorage.getItem('kp_sync_pendente') === '1'

  // Não sobrescreve alterações locais sem uma versão conhecida.
  if (!versaoAtual && pendente) {
    throw new Error(
      'Existem alterações locais pendentes sem versão conhecida. ' +
      'Os dados foram preservados.'
    )
  }

  // Primeiro acesso deste aparelho: recebe os dados da nuvem.
  if (!versaoAtual) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  // Há alterações locais ainda não enviadas.
  if (pendente) {
    if (versaoAtual !== versaoRemota) {
      throw new Error(
        'Conflito: a nuvem mudou enquanto existem alterações locais. ' +
        'Os dados locais foram preservados.'
      )
    }

    await conectarRealtime()
    ativarSincronizacao()
    return
  }

  // A nuvem mudou desde a última sincronização.
  if (versaoAtual !== versaoRemota) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  definirVersao(versaoRemota)

  await conectarRealtime()
  ativarSincronizacao()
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
        'Erro na sincronização: ' + erro.message

      console.error('[Karts Print] Erro:', erro)
    }
  })
}
