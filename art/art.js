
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

    const PER_PAGE = 8;

    let currentFilter = "todos";
    let currentPage = 1;
    let articles = [];

    // ======================================
    // PAGINAÇÃO
    // ======================================

    const pagination = document.createElement("div");
    pagination.className = "article-pagination";

    grid.insertAdjacentElement("afterend", pagination);

    const paginationStyle = document.createElement("style");

    paginationStyle.textContent = `
        .article-pagination {
            display:flex;
            justify-content:center;
            align-items:center;
            flex-wrap:wrap;
            gap:8px;
            margin:30px 0;
        }

        .article-pagination button {
            min-width:38px;
            height:38px;
            padding:0 12px;
            border:1px solid #ddd;
            border-radius:6px;
            background:#fff;
            color:#333;
            cursor:pointer;
            font-size:13px;
        }

        .article-pagination button.active {
            background:#b5122b;
            border-color:#b5122b;
            color:#fff;
        }

        .article-pagination button:disabled {
            opacity:.4;
            cursor:not-allowed;
        }

        .article-pagination button:hover:not(:disabled) {
            border-color:#b5122b;
        }
    `;

    document.head.appendChild(paginationStyle);

    function renderPagination(totalPages) {

        pagination.replaceChildren();

        if (totalPages <= 1) return;

        const previous = document.createElement("button");
        previous.textContent = "← Anterior";
        previous.disabled = currentPage === 1;

        previous.addEventListener("click", () => {
            currentPage--;
            filterArticles();
        });

        pagination.appendChild(previous);

        for (let i = 1; i <= totalPages; i++) {

            const button = document.createElement("button");
            button.textContent = i;

            if (i === currentPage) {
                button.classList.add("active");
                button.setAttribute("aria-current", "page");
            }

            button.addEventListener("click", () => {
                currentPage = i;
                filterArticles();
            });

            pagination.appendChild(button);
        }

        const next = document.createElement("button");
        next.textContent = "Seguinte →";
        next.disabled = currentPage === totalPages;

        next.addEventListener("click", () => {
            currentPage++;
            filterArticles();
        });

        pagination.appendChild(next);
    }

    // ======================================
    // NORMALIZAÇÃO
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
    // CRIAR CARTÃO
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
    // PESQUISA, FILTROS E PAGINAÇÃO
    // ======================================

    function filterArticles() {

        const term = norm(search.value);

        const allCards = Array.from(
            grid.querySelectorAll(".article-card")
        );

        const matchingCards = allCards.filter(card => {

            const matchesCategory =
                currentFilter === "todos" ||
                card.dataset.category === currentFilter;

            const matchesSearch = norm(
                card.dataset.search + " " + card.textContent
            ).includes(term);

            return matchesCategory && matchesSearch;

        });

        const total = matchingCards.length;
        const totalPages = Math.ceil(total / PER_PAGE);

        if (currentPage > totalPages) {
            currentPage = Math.max(1, totalPages);
        }

        const start = (currentPage - 1) * PER_PAGE;
        const end = start + PER_PAGE;

        const visibleCards = new Set(
            matchingCards.slice(start, end)
        );

        allCards.forEach(card => {
            card.hidden = !visibleCards.has(card);
        });

        noResults.hidden = total !== 0;

        if (total === 0) {

            noResults.textContent = articles.length
                ? "Não encontrámos artigos com esses termos. Experimente outra pesquisa."
                : "Ainda não existem artigos publicados.";

        }

        renderPagination(totalPages);
    }

    search.addEventListener("input", () => {
        currentPage = 1;
        filterArticles();
    });

    filters.forEach(button => {

        button.addEventListener("click", () => {

            currentFilter =
                button.dataset.filter === "todos"
                    ? "todos"
                    : slug(button.dataset.filter);

            currentPage = 1;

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

            grid.replaceChildren();

            articles.forEach(article => {
                grid.appendChild(makeCard(article));
            });

            currentPage = 1;
            filterArticles();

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
