// ========================================
// AUTENTICAÇÃO DA UNIJ
// ========================================

function obterSupabase() {

  const cliente = window.supabaseClient;

  if (!cliente) {
    throw new Error(
      "A configuração do Supabase não foi carregada."
    );
  }

  return cliente;
}


// ========================================
// REGISTAR MEMBRO
// ========================================

async function registarMembro(
  nome,
  email,
  password,
  redirectTo = null
) {

  const supabaseClient = obterSupabase();

  const destino = redirectTo
    ? new URL(redirectTo, window.location.href)
    : new URL("./login.html", window.location.href);

  const parametros = new URLSearchParams(
    window.location.search
  );

  const curso = parametros.get("curso");

  if (curso) {
    destino.searchParams.set("curso", curso);
  }

  const { data, error } =
    await supabaseClient.auth.signUp({

      email: email.trim(),

      password: password,

      options: {

        emailRedirectTo: destino.toString(),

        data: {
          full_name: nome.trim()
        }

      }

    });

  if (error) throw error;

  return data;

}

// ========================================
// INICIAR SESSÃO
// ========================================

async function iniciarSessao(email, password) {

  const supabaseClient = obterSupabase();

  const { data, error } =
    await supabaseClient.auth.signInWithPassword({

      email: email.trim(),

      password: password

    });

  if (error) {
    throw error;
  }

  return data;
}


// ========================================
// TERMINAR SESSÃO
// ========================================

async function terminarSessao() {

  const supabaseClient = obterSupabase();

  const { error } =
    await supabaseClient.auth.signOut();

  if (error) {
    throw error;
  }

  window.location.href = "./login.html";
}


// ========================================
// OBTER UTILIZADOR
// ========================================

async function obterMembro() {

  const supabaseClient = obterSupabase();

  const { data, error } =
    await supabaseClient.auth.getUser();

  if (error) {
    throw error;
  }

  return data.user;
}


// ========================================
// PROTEGER PÁGINAS DOS MEMBROS
// ========================================

async function protegerPagina() {

  const utilizador = await obterMembro();

  if (!utilizador) {

    window.location.href = "./login.html";

    return null;
  }

  return utilizador;
}


// ========================================
// VERIFICAR ADMINISTRADOR
// ========================================

async function verificarAdministrador() {

  const supabaseClient = obterSupabase();

  const utilizador = await obterMembro();

  if (!utilizador) {

    window.location.href = "./login.html";

    return false;
  }

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("id", utilizador.id)
    .single();

  if (error || !data || data.role !== "admin") {

    window.location.href = "./membros.html";

    return false;
  }

  return true;
}
