
const SUPABASE_URL = 'https://upfwhjowxirplkckdjzo.supabase.co';

const SUPABASE_ANON_KEY = 'sb_publishable_ygPPg4Z3RDjSyGu8IcjaMw_Xx2KrD6F';

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
