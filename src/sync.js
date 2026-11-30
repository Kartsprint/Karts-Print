
/**
 * Sincronização segura do Karts Print com Supabase.
 * Usa atualizado_em para evitar sobrescrever
 * dados remotos que mudaram desde a última leitura.
 */

export async function obterDadosDaNuvem(supabase) {
  if (!supabase) {
    throw new Error('Supabase não está conectado.');
  }

  const { data: { user }, error: erroLogin } =
    await supabase.auth.getUser();

  if (erroLogin || !user) {
    throw new Error('Usuário não autenticado.');
  }

  const { data, error } = await supabase
    .from('dados_painel')
    .select('id, dados, atualizado_em')
    .eq('usuario_id', user.id)
    .maybeSingle();

  if (error) {
    throw new Error('Erro ao consultar a nuvem: ' + error.message);
  }

  return data;
}

export async function sincronizarInicial(supabase, obterDadosLocais) {
  const remoto = await obterDadosDaNuvem(supabase);

  if (remoto) {
    return {
      status: 'nuvem_existente',
      dados: remoto.dados,
      atualizadoEm: remoto.atualizado_em
    };
  }

  const dadosLocais = obterDadosLocais();

  const { data: { user }, error: erroLogin } =
    await supabase.auth.getUser();

  if (erroLogin || !user) {
    throw new Error('Usuário não autenticado.');
  }

  const { data, error } = await supabase
    .from('dados_painel')
    .insert({
      usuario_id: user.id,
      dados: dadosLocais
    })
    .select('id, atualizado_em')
    .single();

  if (error) {
    throw new Error('Erro ao enviar dados: ' + error.message);
  }

  return {
    status: 'enviado',
    atualizadoEm: data.atualizado_em
  };
}

export async function salvarDadosNaNuvem(
  supabase,
  dados,
  versaoEsperada
) {
  if (!supabase) {
    throw new Error('Supabase não está conectado.');
  }

  const { data: { user }, error: erroLogin } =
    await supabase.auth.getUser();

  if (erroLogin || !user) {
    throw new Error('Usuário não autenticado.');
  }

  if (!versaoEsperada) {
    throw new Error('Versão remota não informada. Atualize os dados antes de salvar.');
  }

  const { data, error } = await supabase
    .from('dados_painel')
    .update({
      dados,
      atualizado_em: new Date().toISOString()
    })
    .eq('usuario_id', user.id)
    .eq('atualizado_em', versaoEsperada)
    .select('atualizado_em')
    .maybeSingle();

  if (error) {
    throw new Error('Erro ao sincronizar: ' + error.message);
  }

  if (!data) {
    return {
      status: 'conflito',
      mensagem: 'Os dados da nuvem foram alterados em outro dispositivo. Atualize antes de salvar.'
    };
  }

  return {
    status: 'salvo',
    atualizadoEm: data.atualizado_em
  };
}
