
document.addEventListener("DOMContentLoaded", async function () {

    const memberName = document.getElementById("memberName");
    const contentsList = document.getElementById("contentsList");
    const logoutButton = document.getElementById("logoutButton");

    // Verificar sessão
    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return;
    }

    // Carregar perfil do membro
    const { data: profile, error: profileError } =
        await supabaseClient
            .from("profiles")
            .select("full_name, role")
            .eq("id", user.id)
            .single();

    if (profileError) {
        memberName.textContent = "Não foi possível carregar o perfil.";
    } else {
        memberName.textContent =
            "Olá, " + (profile.full_name || user.email);
    }

    // Carregar conteúdos publicados
    const { data: contents, error: contentsError } =
        await supabaseClient
            .from("contents")
            .select("id, title, description, category, created_at")
            .eq("is_published", true)
            .order("created_at", { ascending: false });

    if (contentsError) {
        contentsList.textContent =
            "Não foi possível carregar os conteúdos.";
        return;
    }

    if (!contents || contents.length === 0) {
        contentsList.textContent =
            "Ainda não existem conteúdos publicados.";
        return;
    }

    contentsList.innerHTML = "";

    contents.forEach(function (content) {

        const article = document.createElement("article");

        const title = document.createElement("h3");
        title.textContent = content.title;

        const description = document.createElement("p");
        description.textContent =
            content.description || "Sem descrição disponível.";

        const category = document.createElement("small");
        category.textContent =
            "Categoria: " + (content.category || "Geral");

        article.appendChild(title);
        article.appendChild(description);
        article.appendChild(category);

        contentsList.appendChild(article);

    });

    // Terminar sessão
    logoutButton.addEventListener("click", async function () {

        await terminarSessao();

    });

});
