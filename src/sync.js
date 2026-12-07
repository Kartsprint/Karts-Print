/**
 * Karts Print — Sincronização Supabase
 * Mantém a gravação condicional para impedir que um dispositivo
 * sobrescreva silenciosamente uma versão mais recente da nuvem.
 */

async function obterUsuario(supabase) {
  if (!supabase) throw new Error('Supabase não está conectado.')

  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    throw new Error('Usuário não autenticado.')
  }
  return data.user
}

export async function obterDadosDaNuvem(supabase) {
  const user = await obterUsuario(supabase)

  const { data, error } = await supabase
    .from('dados_painel')
    .select('id, dados, atualizado_em')
    .eq('usuario_id', user.id)
    .maybeSingle()

  if (error) {
    throw new Error('Erro ao consultar a nuvem: ' + error.message)
  }
  return data
}

/**
 * Consulta a versão atual. O main.js usa esta função como verificação
 * periódica de segurança além do canal Realtime.
 */
export async function verificarAtualizacaoNaNuvem(
  supabase,
  versaoConhecida
) {
  const registro = await obterDadosDaNuvem(supabase)

  if (!registro) {
    throw new Error('Não foi encontrado o registro deste usuário na nuvem.')
  }

  return {
    mudou: Boolean(
      registro.atualizado_em &&
      registro.atualizado_em !== (versaoConhecida || '')
    ),
    registro
  }
}

export async function sincronizarInicial(supabase, obterDadosLocais) {
  const remoto = await obterDadosDaNuvem(supabase)

  if (remoto) {
    return {
      status: 'nuvem_existente',
      dados: remoto.dados,
      atualizadoEm: remoto.atualizado_em
    }
  }

  const user = await obterUsuario(supabase)

  const { data, error } = await supabase
    .from('dados_painel')
    .insert({
      usuario_id: user.id,
      dados: obterDadosLocais()
    })
    .select('id, atualizado_em')
    .single()

  if (error) {
    // Se outro dispositivo criou a linha ao mesmo tempo, relê em vez
    // de tentar sobrescrever ou criar outro registro.
    const criadoEmParalelo = await obterDadosDaNuvem(supabase)
    if (criadoEmParalelo) {
      return {
        status: 'nuvem_existente',
        dados: criadoEmParalelo.dados,
        atualizadoEm: criadoEmParalelo.atualizado_em
      }
    }
    throw new Error('Erro ao enviar dados: ' + error.message)
  }

  return {
    status: 'enviado',
    atualizadoEm: data.atualizado_em
  }
}

export async function salvarDadosNaNuvem(
  supabase,
  dados,
  versaoEsperada
) {
  if (!versaoEsperada) {
    throw new Error('Versão remota não informada.')
  }

  const user = await obterUsuario(supabase)

  const { data, error } = await supabase
    .from('dados_painel')
    .update({
      dados,
      atualizado_em: new Date().toISOString()
    })
    .eq('usuario_id', user.id)
    .eq('atualizado_em', versaoEsperada)
    .select('atualizado_em')
    .maybeSingle()

  if (error) {
    throw new Error('Erro ao sincronizar: ' + error.message)
  }

  if (!data) {
    return {
      status: 'conflito',
      mensagem:
        'A nuvem foi alterada em outro dispositivo. Os dados locais foram preservados.'
    }
  }

  return {
    status: 'salvo',
    atualizadoEm: data.atualizado_em
  }
}

export async function ouvirAlteracoesNuvem(
  supabase,
  aoAtualizar,
  aoMudarStatus
) {
  const user = await obterUsuario(supabase)

  const canal = supabase
    .channel('kp-dados-painel-' + user.id)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'dados_painel',
        filter: 'usuario_id=eq.' + user.id
      },
      (payload) => {
        if (payload.new) aoAtualizar(payload.new)
      }
    )
    .subscribe((status) => {
      if (typeof aoMudarStatus === 'function') aoMudarStatus(status)
    })

  return canal
}
