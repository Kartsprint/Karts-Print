// Funções puras (sem dependências), usadas pelo build (vite.config.js) e pelo navegador.

/** Lê o campo "role" de uma chave no formato JWT (a anon legada é "anon"; a secreta é "service_role"). */
export function papelDaChave(chave) {
  try {
    const partes = String(chave).split('.')
    if (partes.length !== 3) return null
    const b64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)))
    return json.role || null
  } catch (e) {
    return null
  }
}

/** Diz se a chave está vazia, se é SECRETA (proibida no navegador) e de que tipo parece ser. */
export function diagnosticarChave(chave) {
  const k = String(chave || '').trim()
  if (!k) return { vazia: true, secreta: false, tipo: 'vazia' }
  const secreta = /^sb_secret_/i.test(k) || papelDaChave(k) === 'service_role'
  const tipo = secreta
    ? 'secreta'
    : /^sb_publishable_/i.test(k)
      ? 'publicável'
      : papelDaChave(k) === 'anon'
        ? 'anon (legada)'
        : 'desconhecida'
  return { vazia: false, secreta, tipo }
}
