
async function registarMembro(nome, email, password) {
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: 'https://unij925.github.io/unij_website/login.html',
      data: {
        full_name: nome
      }
    }
  });

  if (error) {
    throw error;
  }

  return data;
}

async function iniciarSessao(email, password) {
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    throw error;
  }

  return data;
}

async function terminarSessao() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    throw error;
  }

  window.location.href = './login.html';
}

async function obterMembro() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error) {
    throw error;
  }

  return data.user;
}

async function protegerPagina() {
  const utilizador = await obterMembro();

  if (!utilizador) {
    window.location.href = './login.html';
    return null;
  }

  return utilizador;
}

async function verificarAdministrador() {
  const utilizador = await obterMembro();

  if (!utilizador) {
    window.location.href = './login.html';
    return false;
  }

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('role')
    .eq('id', utilizador.id)
    .single();

  if (error || !data || data.role !== 'admin') {
    window.location.href = './membros.html';
    return false;
  }

  return true;
}
