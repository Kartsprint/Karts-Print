import {
  criarClienteSupabase,
  verificarConexao
} from './supabase.js'

import {
  sincronizarInicial,
  salvarDadosNaNuvem,
  ouvirAlteracoesNuvem,
  verificarAtualizacaoNaNuvem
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
let conflitoDetectado = false
let verificandoNuvem = false
let intervaloVerificacao = null

function definirVersao(versao) {
  versaoAtual = versao || ''
  if (versaoAtual) localStorage.setItem('kp_sync_versao', versaoAtual)
}

function liberarPainel(mensagem) {
  sincronizacaoAtiva = false
  clearTimeout(temporizador)
  if (intervaloVerificacao) clearInterval(intervaloVerificacao)
  intervaloVerificacao = null

  const login = document.getElementById('kp-login')
  if (login) login.style.display = 'none'
  console.error('[Karts Print] Sincronização pausada:', mensagem)
}

function ativarSincronizacao() {
  sincronizacaoAtiva = true
  conflitoDetectado = false
  console.info('[Karts Print] Sincronização automática ativada.')

  if (localStorage.getItem('kp_sync_pendente') === '1') agendarEnvio(500)
  iniciarVerificacaoPeriodica()
}

function agendarEnvio(atraso = 1200) {
  if (!sincronizacaoAtiva || restaurando || conflitoDetectado) return
  if (salvando) {
    envioPendente = true
    return
  }
  clearTimeout(temporizador)
  temporizador = setTimeout(enviarAlteracoes, atraso)
}

async function enviarAlteracoes() {
  if (!sincronizacaoAtiva || restaurando || conflitoDetectado) return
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
      conflitoDetectado = true
      sincronizacaoAtiva = false
      localStorage.setItem('kp_sync_pendente', '1')
      console.error(
        '[Karts Print] A nuvem mudou durante o envio. ' +
        'As alterações locais foram preservadas e a sincronização foi pausada.'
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
    if (envioPendente && sincronizacaoAtiva && !conflitoDetectado) {
      agendarEnvio(500)
    }
  }
}

window.kpSyncNotificarAlteracao = function () {
  if (restaurando) return
  localStorage.setItem('kp_sync_pendente', '1')
  if (sincronizacaoAtiva) agendarEnvio()
}

function restaurarDaNuvem(dados, versao) {
  if (restaurando || !window.kpPainelSync) return

  restaurando = true
  sincronizacaoAtiva = false
  if (intervaloVerificacao) clearInterval(intervaloVerificacao)
  intervaloVerificacao = null

  try {
    window.kpPainelSync.restaurarDados(dados)
    definirVersao(versao)
    localStorage.removeItem('kp_sync_pendente')
    console.info('[Karts Print] Dados recebidos da nuvem.')
    location.reload()
  } catch (erro) {
    restaurando = false
    console.error('[Karts Print] Erro ao restaurar:', erro)
  }
}

function tratarAtualizacaoRemota(registro) {
  if (!registro || !registro.atualizado_em) return
  if (restaurando || salvando || !sincronizacaoAtiva) return
  if (registro.atualizado_em === versaoAtual) return

  const pendente = localStorage.getItem('kp_sync_pendente') === '1'
  if (pendente) {
    conflitoDetectado = true
    sincronizacaoAtiva = false
    if (intervaloVerificacao) clearInterval(intervaloVerificacao)
    intervaloVerificacao = null
    console.error(
      '[Karts Print] A nuvem mudou enquanto há alterações locais. ' +
      'Os dados locais foram preservados; não houve sobrescrita.'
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

  restaurarDaNuvem(registro.dados, registro.atualizado_em)
}

async function verificarNuvemAgora() {
  if (
    !sincronizacaoAtiva ||
    restaurando ||
    salvando ||
    conflitoDetectado ||
    verificandoNuvem
  ) return

  verificandoNuvem = true
  try {
    const resultado = await verificarAtualizacaoNaNuvem(
      window.kpSupabase,
      versaoAtual
    )
    if (resultado.mudou) tratarAtualizacaoRemota(resultado.registro)
  } catch (erro) {
    console.warn('[Karts Print] Não foi possível verificar a nuvem:', erro.message)
  } finally {
    verificandoNuvem = false
  }
}

function iniciarVerificacaoPeriodica() {
  if (intervaloVerificacao) return

  // Verificação de segurança caso o navegador perca uma notificação Realtime.
  intervaloVerificacao = setInterval(verificarNuvemAgora, 4000)

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificarNuvemAgora()
  })

  window.addEventListener('focus', verificarNuvemAgora)
}

async function conectarRealtime() {
  if (canalRealtime) return

  canalRealtime = await ouvirAlteracoesNuvem(
    window.kpSupabase,
    tratarAtualizacaoRemota,
    (status) => console.info('[Karts Print] Realtime:', status)
  )
}

async function prepararSessao() {
  if (!window.kpSupabase) throw new Error('Supabase não está conectado.')
  if (!window.kpPainelSync) throw new Error('Dados do painel não encontrados.')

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
  const pendente = localStorage.getItem('kp_sync_pendente') === '1'

  if (!versaoAtual && pendente) {
    throw new Error('Existem alterações locais pendentes sem versão conhecida.')
  }

  if (!versaoAtual) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  if (pendente && versaoAtual !== versaoRemota) {
    conflitoDetectado = true
    throw new Error(
      'Conflito: existem alterações locais e a nuvem também mudou. ' +
      'Os dados locais foram preservados.'
    )
  }

  if (pendente) {
    await conectarRealtime()
    ativarSincronizacao()
    return
  }

  if (versaoAtual !== versaoRemota) {
    restaurarDaNuvem(resultado.dados, versaoRemota)
    return
  }

  definirVersao(versaoRemota)
  await conectarRealtime()
  ativarSincronizacao()
}

// Recuperar sessão existente
if (window.kpSupabase) {
  window.kpSupabase.auth.getSession()
    .then(async ({ data, error }) => {
      if (error) throw error
      if (!data.session) return

      try {
        await prepararSessao()
      } catch (erro) {
        liberarPainel(erro.message)
      }

      const login = document.getElementById('kp-login')
      if (login) login.style.display = 'none'
    })
    .catch((erro) => console.error('[Karts Print] Erro de acesso:', erro))
}

// Login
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
      const { error } = await window.kpSupabase.auth.signInWithPassword({
        email,
        password: senha
      })

      if (error) {
        mensagem.textContent = 'Erro: ' + error.message
        return
      }

      mensagem.textContent = 'Verificando dados na nuvem...'

      try {
        await prepararSessao()
      } catch (erro) {
        liberarPainel(erro.message)
        mensagem.textContent =
          'Acesso liberado. Sincronização pausada para proteger seus dados.'
      }

      const login = document.getElementById('kp-login')
      if (login) login.style.display = 'none'
    } catch (erro) {
      mensagem.textContent = 'Erro no acesso: ' + erro.message
      console.error('[Karts Print] Erro:', erro)
    }
  })
}
