
/**
 * Sincronização do Karts Print com Supabase.
 * A primeira sincronização nunca substitui dados locais
 * quando já existe um registro na nuvem.
 */

export async function sincronizarInicial(supabase, obterDadosLocais) {
  if (!supabase) {
    throw new Error('Supabase não está conectado.');
  }

  const { data: { user }, error: erroLogin } =
    await supabase.auth.getUser();

  if (erroLogin || !user) {
    throw new Error('Faça login antes de sincronizar.');
  }

  const { data: remoto, error: erroBusca } = await supabase
    .from('dados_painel')
    .select('id, dados, atualizado_em')
    .eq('usuario_id', user.id)
    .maybeSingle();

  if (erroBusca) {
    throw new Error('Erro ao consultar a nuvem: ' + erroBusca.message);
  }

  // Se já existem dados na nuvem, não sobrescreve nada.
  if (remoto) {
    return {
      status: 'nuvem_existente',
      dados: remoto.dados,
      atualizadoEm: remoto.atualizado_em
    };
  }

  // Primeira sincronização: envia os dados locais.
  const dadosLocais = obterDadosLocais();

  const { data, error } = await supabase
    .from('dados_painel')
    .insert({
      usuario_id: user.id,
      dados: dadosLocais
    })
    .select()
    .single();

  if (error) {
    throw new Error('Erro ao enviar dados: ' + error.message);
  }

  return {
    status: 'enviado',
    atualizadoEm: data.atualizado_em
  };
}

export async function salvarDadosNaNuvem(supabase, dados) {
  const { data: { user }, error: erroLogin } =
    await supabase.auth.getUser();

  if (erroLogin || !user) {
    throw new Error('Usuário não autenticado.');
  }

  const { error } = await supabase
    .from('dados_painel')
    .upsert({
      usuario_id: user.id,
      dados,
      atualizado_em: new Date().toISOString()
    }, {
      onConflict: 'usuario_id'
    });

  if (error) {
    throw new Error('Erro ao sincronizar: ' + error.message);
  }

  return true;
}
