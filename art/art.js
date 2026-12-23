
document.addEventListener("DOMContentLoaded", async () => {

    const $ = id => document.getElementById(id);

    const search = $("articleSearch");
    const grid = $("articleGrid");
    const filters = document.querySelectorAll(".filter-chip");
    const noResults = $("noResults");

    const dialog = $("articleDialog");
    const dialogTitle = $("dialogTitle");
    const dialogContent = $("dialogContent");
    const dialogPdf = $("dialogPdf");
    const dialogImage = $("dialogImage");

    let currentFilter = "todos";
    let articles = [];

    // ======================================
    // NORMALIZAÇÃO DE TEXTO
    // ======================================

    function norm(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    // ======================================
    // CATEGORIAS
    // ======================================

    function slug(category) {

        const value = norm(category);

        const map = {
            constitucional: "constitucional",
            penal: "penal",
            civil: "civil",
            academia: "academia",
            academico: "academia",
            comercial: "comercial",
            economia: "economia",
            economico: "economia",
            financas: "financas",
            administracao: "administracao",
            administrativo: "administracao",
            trabalho: "trabalho",
            outros: "outros"
        };

        return map[value] || "outros";
    }

    function categoryLabel(category) {

        const labels = {
            constitucional: "DIREITO CONSTITUCIONAL",
            penal: "DIREITO PENAL",
            civil: "DIREITO CIVIL",
            academia: "VIDA ACADÉMICA",
            comercial: "DIREITO COMERCIAL",
            economia: "ECONOMIA",
            financas: "FINANÇAS",
            administracao: "DIREITO ADMINISTRATIVO",
            trabalho: "DIREITO DO TRABALHO",
            outros: "OUTROS TEMAS"
        };

        return labels[slug(category)];
    }

    // ======================================
    // IMAGENS E DOCUMENTOS
    // ======================================

    async function signed(path) {

        if (!path) return null;

        const { data, error } = await supabaseClient
            .storage
            .from("unij-private")
            .createSignedUrl(path, 3600);

        if (error) throw error;

        return data.signedUrl;
    }

    // ======================================
    // ABRIR ARTIGO
    // ======================================

    async function openArticle(article) {

        dialogTitle.textContent = article.title || "Artigo UniJ";

        dialogContent.replaceChildren();

        dialogPdf.hidden = true;
        dialogPdf.removeAttribute("href");

        dialogImage.hidden = true;
        dialogImage.removeAttribute("src");

        if (article.image_path) {

            try {

                dialogImage.src = await signed(article.image_path);
                dialogImage.alt = "Imagem de " + article.title;
                dialogImage.hidden = false;

            } catch (error) {

                console.warn("Imagem indisponível:", error);

            }
        }

        const paragraphs = String(article.content || "")
            .split(/\n+/)
            .map(text => text.trim())
            .filter(Boolean);

        const content = paragraphs.length
            ? paragraphs
            : [article.description || "Este artigo ainda não possui conteúdo disponível."];

        content.forEach(text => {

            const p = document.createElement("p");
            p.textContent = text;

            dialogContent.appendChild(p);

        });

        if (article.file_path) {

            try {

                dialogPdf.href = await signed(article.file_path);
                dialogPdf.hidden = false;

            } catch (error) {

                console.warn("PDF indisponível:", error);

            }
        }

        if (dialog.showModal) {
            dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }
    }

    // ======================================
    // FECHAR ARTIGO
    // ======================================

    $("dialogClose").addEventListener("click", () => {

        if (dialog.close) {
            dialog.close();
        } else {
            dialog.removeAttribute("open");
        }

    });

    dialog.addEventListener("click", event => {

        if (event.target === dialog && dialog.close) {
            dialog.close();
        }

    });

    // ======================================
    // CRIAR CARTÃO DO ARTIGO
    // ======================================

    function makeCard(article) {

        const card = document.createElement("article");

        card.className = "article-card dynamic-article";

        card.dataset.category = slug(article.category);

        card.dataset.search = [
            article.title,
            article.description,
            article.category,
            article.content
        ].join(" ");

        // Área visual

        const art = document.createElement("div");
        art.className = "article-art art-red";

        const label = document.createElement("span");
        label.className = "art-label";
        label.textContent = categoryLabel(article.category);

        if (article.image_path) {

            const image = document.createElement("img");

            image.className = "article-cover-photo";
            image.alt = "Fotografia de " + article.title;
            image.loading = "lazy";

            art.classList.add("has-photo");

            art.append(image, label);

            signed(article.image_path)
                .then(url => {
                    image.src = url;
                })
                .catch(error => {
                    console.warn("Capa indisponível:", error);
                    art.classList.remove("has-photo");
                    image.remove();

                    const placeholder = document.createElement("div");
                    placeholder.className = "article-placeholder";
                    placeholder.textContent = "UNIJ";

                    art.appendChild(placeholder);
                });

        } else {

            const placeholder = document.createElement("div");

            placeholder.className = "article-placeholder";
            placeholder.textContent = "UNIJ";

            art.append(label, placeholder);

        }

        // Corpo do cartão

        const body = document.createElement("div");
        body.className = "article-body";

        const meta = document.createElement("div");
        meta.className = "article-meta";
        meta.textContent = "ARTIGO PUBLICADO";

        const title = document.createElement("h3");
        title.textContent = article.title;

        const description = document.createElement("p");

        description.textContent =
            article.description ||
            "Consulte este artigo e aprofunde os seus conhecimentos.";

        const button = document.createElement("button");

        button.type = "button";
        button.className = "read-more";
        button.textContent = "Ler artigo →";

        button.addEventListener("click", () => {
            openArticle(article);
        });

        body.append(meta, title, description, button);

        card.append(art, body);

        return card;
    }

    // ======================================
    // PESQUISA E FILTROS
    // ======================================

    function filterArticles() {

        const term = norm(search.value);

        let count = 0;

        grid.querySelectorAll(".article-card").forEach(card => {

            const matchesCategory =
                currentFilter === "todos" ||
                card.dataset.category === currentFilter;

            const matchesSearch = norm(
                card.dataset.search + " " + card.innerText
            ).includes(term);

            const visible = matchesCategory && matchesSearch;

            card.hidden = !visible;

            if (visible) count++;

        });

        noResults.hidden = count !== 0;

        if (count === 0) {

            noResults.textContent =
                "Não encontrámos artigos com esses termos. Experimente outra pesquisa.";

        }
    }

    search.addEventListener("input", filterArticles);

    filters.forEach(button => {

        button.addEventListener("click", () => {

            currentFilter =
                button.dataset.filter === "todos"
                    ? "todos"
                    : slug(button.dataset.filter);

            filters.forEach(item => {
                item.classList.toggle("selected", item === button);
            });

            filterArticles();

        });

    });

    // ======================================
    // CARREGAR ARTIGOS DO SUPABASE
    // ======================================

    async function loadArticles() {

        try {

            if (typeof supabaseClient === "undefined") {
                throw new Error("A ligação ao Supabase não foi inicializada.");
            }

            const { data, error } = await supabaseClient
                .from("contents")
                .select(`
                    id,
                    title,
                    description,
                    category,
                    content,
                    file_path,
                    image_path,
                    created_at
                `)
                .eq("is_published", true)
                .order("created_at", { ascending: false });

            if (error) throw error;

            articles = data || [];

            // Limpar cartões anteriores

            grid.replaceChildren();

            // Criar cartões a partir da base de dados

            articles.forEach(article => {

                grid.appendChild(makeCard(article));

            });

            filterArticles();

            if (articles.length === 0) {

                noResults.hidden = false;
                noResults.textContent =
                    "Ainda não existem artigos publicados.";

            }

        } catch (error) {

            console.error("Erro ao carregar artigos:", error);

            noResults.hidden = false;

            noResults.textContent =
                "Não foi possível carregar os artigos publicados. Verifique a ligação e tente novamente.";

        }
    }

    // ======================================
    // ANO DO RODAPÉ
    // ======================================

    $("year").textContent = new Date().getFullYear();

    // ======================================
    // INICIAR
    // ======================================

    await loadArticles();

});
