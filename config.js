
(() => {
    "use strict";

    const SUPABASE_URL = "COLOCA_A_TUA_URL";
    const SUPABASE_ANON_KEY = "COLOCA_A_TUA_CHAVE_PUBLICAVEL";

    // Evita inicializações duplicadas
    if (window.supabaseClient) {
        return;
    }

    // Verifica se a biblioteca foi carregada
    if (!window.supabase) {
        console.error(
            "UniJ: Biblioteca Supabase não encontrada."
        );
        return;
    }

    try {
        window.supabaseClient = window.supabase.createClient(
            SUPABASE_URL,
            SUPABASE_ANON_KEY,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            }
        );

        console.info("UniJ: Supabase inicializado.");

    } catch (error) {
        console.error(
            "UniJ: Erro ao inicializar Supabase:",
            error
        );
    }
})();
