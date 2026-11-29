// Prepara a conexão com o Supabase SEM mexer no painel: nenhuma tela muda e nenhum dado é lido ou enviado.
import { criarClienteSupabase, verificarConexao } from './supabase.js'

const { cliente, config } = criarClienteSupabase()

// Fica disponível para a próxima etapa (login e dados). Vale null quando as variáveis não estão configuradas.
window.kpSupabase = cliente

// Teste manual: abra o console do navegador (F12) e rode:  await kpSupabaseStatus()
window.kpSupabaseStatus = () => verificarConexao(config)

if (config.configurado) {
  console.info('[Karts Print] Supabase configurado (' + config.host + ', chave ' + config.tipoChave + '). Nenhum dado é enviado nesta etapa. Teste: await kpSupabaseStatus()')
} else {
  console.info('[Karts Print] Supabase não configurado: ' + config.motivo + ' O painel continua usando os dados do navegador.')
}

const formulario = document.getElementById('kp-login-form');

if (formulario) {
  formulario.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('kp-email').value.trim();
    const senha = document.getElementById('kp-password').value;
    const mensagem = document.getElementById('kp-login-msg');

    if (!window.kpSupabase) {
      mensagem.textContent = 'Conexão com Supabase não configurada.';
      return;
    }

    mensagem.textContent = 'Verificando acesso...';

    const { data, error } = await window.kpSupabase.auth.signInWithPassword({
      email,
      password: senha
    });

    if (error) {
      mensagem.textContent = 'Erro: ' + error.message;
      return;
    }

    document.getElementById('kp-login').style.display = 'none';

    mensagem.textContent = 'Login realizado com sucesso!';
  });
}

const formulario = document.getElementById('kp-login-form');

if (formulario) {
  formulario.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('kp-email').value.trim();
    const senha = document.getElementById('kp-password').value;
    const mensagem = document.getElementById('kp-login-msg');

    if (!window.kpSupabase) {
      mensagem.textContent = 'Conexão com Supabase não configurada.';
      return;
    }

    mensagem.textContent = 'Verificando acesso...';

    const { data, error } = await window.kpSupabase.auth.signInWithPassword({
      email,
      password: senha
    });

    if (error) {
      mensagem.textContent = 'Erro: ' + error.message;
      return;
    }

    document.getElementById('kp-login').style.display = 'none';

    mensagem.textContent = 'Login realizado com sucesso!';
  });
}
