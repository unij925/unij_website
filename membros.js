
document.addEventListener("DOMContentLoaded", async () => {

    const $ = id => document.getElementById(id);

    const memberName = $("memberName");
    const logoutButton = $("logoutButton");

    const articleSearch = $("memberArticleSearch");
    const articleGrid = $("memberArticleGrid");
    const articleEmpty = $("memberArticleEmpty");
    const articleFilters = document.querySelectorAll(
        "[data-member-article-filter]"
    );

    const shelfSearch = $("memberShelfSearch");
    const shelfBooks = $("memberShelfBooks");
    const shelfEmpty = $("memberShelfEmpty");
    const shelfCount = $("memberShelfCount");
    const bookFilters = document.querySelectorAll(
        "[data-member-book-category]"
    );

    const dialog = $("memberArticleDialog");
    const dialogTitle = $("memberDialogTitle");
    const dialogImage = $("memberDialogImage");
    const dialogContent = $("memberDialogContent");
    const dialogPdf = $("memberDialogPdf");

    let currentArticleFilter = "todos";
    let currentBookFilter = "todos";

    let articles = [];
    let books = [];

    const BUCKET = "unij-private";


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
    // CATEGORIAS DOS ARTIGOS
    // ======================================

    function articleSlug(category) {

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


    function articleCategoryLabel(category) {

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

        return labels[articleSlug(category)];

    }


    // ======================================
    // CATEGORIAS DOS LIVROS
    // ======================================

    function bookSlug(category) {

        const value = norm(category);

        if (value.includes("penal")) return "penal";
        if (value.includes("civil")) return "civil";

        if (value.includes("constitucional")) {
            return "constitucional";
        }

        if (value.includes("academ")) return "academico";
        if (value.includes("econom")) return "economia";

        if (value.includes("introducao")) {
            return "introducao ao estudo do direito";
        }

        return value || "outros";

    }


    function bookCategoryName(category) {

        return category || "Outros";

    }


    // ======================================
    // URL TEMPORÁRIA DO SUPABASE
    // ======================================

    async function signed(path) {

        if (!path) return null;

        const { data, error } = await supabaseClient
            .storage
            .from(BUCKET)
            .createSignedUrl(path, 3600);

        if (error) throw error;

        return data.signedUrl;

    }


    // ======================================
    // PROTECÇÃO DA PÁGINA
    // ======================================

    async function verifyMember() {

        if (typeof supabaseClient === "undefined") {
            throw new Error("A ligação ao Supabase não foi inicializada.");
        }

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
            window.location.replace("./login.html");
            return null;
        }

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("full_name, role")
                .eq("id", user.id)
                .single();

        if (profileError) {
            console.error("Erro ao carregar perfil:", profileError);
            memberName.textContent = "Olá, " + user.email;
        } else {
            memberName.textContent =
                "Olá, " + (profile.full_name || user.email);
        }

        return user;

    }


    // ======================================
    // JANELA DOS ARTIGOS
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
            : [
                article.description ||
                "Este artigo ainda não possui conteúdo disponível."
            ];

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


    $("memberDialogClose").addEventListener("click", () => {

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
    // CARTÕES DOS ARTIGOS
    // ======================================

    function makeArticleCard(article) {

        const card = document.createElement("article");

        card.className = "member-article-card";
        card.dataset.category = articleSlug(article.category);

        card.dataset.search = [
            article.title,
            article.description,
            article.category,
            article.content
        ].join(" ");

        const art = document.createElement("div");
        art.className = "member-article-art";

        const label = document.createElement("span");
        label.className = "member-article-label";
        label.textContent = articleCategoryLabel(article.category);

        const placeholder = document.createElement("div");
        placeholder.className = "member-article-placeholder";
        placeholder.textContent = "UNIJ";

        art.appendChild(placeholder);
        art.appendChild(label);

        if (article.image_path) {

            art.classList.add("has-photo");

            const image = document.createElement("img");

            image.alt = "Fotografia de " + article.title;
            image.loading = "lazy";

            art.insertBefore(image, label);

            signed(article.image_path)
                .then(url => {
                    image.src = url;
                })
                .catch(error => {
                    console.warn("Capa indisponível:", error);
                    image.remove();
                    art.classList.remove("has-photo");
                });

        }

        const body = document.createElement("div");
        body.className = "member-article-body";

        const meta = document.createElement("div");
        meta.className = "member-article-meta";
        meta.textContent = "ARTIGO PUBLICADO";

        const title = document.createElement("h3");
        title.textContent = article.title;

        const description = document.createElement("p");
        description.textContent =
            article.description ||
            "Consulte este artigo e aprofunde os seus conhecimentos.";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "member-read-more";
        button.textContent = "Ler artigo →";

        button.addEventListener("click", () => {
            openArticle(article);
        });

        body.append(meta, title, description, button);

        card.append(art, body);

        return card;

    }


    // ======================================
    // FILTRAR ARTIGOS
    // ======================================

    function filterArticles() {

        const term = norm(articleSearch.value);

        let visible = 0;

        articleGrid.querySelectorAll(".member-article-card")
            .forEach(card => {

                const matchesCategory =
                    currentArticleFilter === "todos" ||
                    card.dataset.category === currentArticleFilter;

                const matchesSearch = norm(
                    card.dataset.search + " " + card.textContent
                ).includes(term);

                const show = matchesCategory && matchesSearch;

                card.hidden = !show;

                if (show) visible++;

            });

        articleEmpty.hidden = visible !== 0;

        if (visible === 0) {

            articleEmpty.textContent = articles.length
                ? "Não encontrámos artigos com esses termos. Experimente outra pesquisa."
                : "Ainda não existem artigos publicados.";

        }

    }


    articleSearch.addEventListener("input", filterArticles);

    articleFilters.forEach(button => {

        button.addEventListener("click", () => {

            currentArticleFilter =
                button.dataset.memberArticleFilter === "todos"
                    ? "todos"
                    : articleSlug(button.dataset.memberArticleFilter);

            articleFilters.forEach(item => {

                const active = item === button;

                item.classList.toggle("selected", active);
                item.setAttribute("aria-pressed", String(active));

            });

            filterArticles();

        });

    });


    // ======================================
    // CARREGAR ARTIGOS
    // ======================================

    async function loadArticles() {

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

        articleGrid.replaceChildren();

        articles.forEach(article => {

            articleGrid.appendChild(makeArticleCard(article));

        });

        filterArticles();

    }


    // ======================================
    // CRIAR CARTÃO DOS LIVROS
    // ======================================

    function makeBookCard(book) {

        const card = document.createElement("article");

        card.className = "member-book";
        card.dataset.category = bookSlug(book.category);

        card.dataset.search = [
            book.title,
            book.author,
            book.description,
            book.category
        ].join(" ");

        const cover = document.createElement("div");
        cover.className = "member-book-cover";

        if (book.cover_path) {

            const image = document.createElement("img");

            image.alt = "Capa de " + book.title;
            image.loading = "lazy";

            cover.appendChild(image);

            signed(book.cover_path)
                .then(url => {
                    image.src = url;
                })
                .catch(error => {
                    console.warn("Capa indisponível:", error);
                    cover.textContent = "UNIJ · BIBLIOTECA JURÍDICA";
                });

        } else {

            cover.textContent = "UNIJ · BIBLIOTECA JURÍDICA";

        }

        const info = document.createElement("div");
        info.className = "member-book-info";

        const category = document.createElement("span");
        category.className = "member-book-category";
        category.textContent =
            bookCategoryName(book.category).toUpperCase();

        const title = document.createElement("h4");
        title.textContent = book.title;

        const description = document.createElement("p");
        description.textContent =
            book.description ||
            "Obra de " + (book.author || "autor não indicado") + ".";

        const link = document.createElement("a");
        link.className = "member-book-download";
        link.href = "#";
        link.textContent = "Preparar PDF ↓";

        link.addEventListener("click", async event => {

            event.preventDefault();

            if (!book.file_path) {
                link.textContent = "PDF indisponível";
                return;
            }

            link.textContent = "A preparar...";

            try {

                const url = await signed(book.file_path);

                link.href = url;
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Abrir / descarregar PDF ↓";

            } catch (error) {

                console.error("Erro ao preparar PDF:", error);
                link.textContent = "PDF indisponível";

            }

        });

        info.append(category, title, description, link);

        card.append(cover, info);

        return card;

    }


    // ======================================
    // FILTRAR LIVROS
    // ======================================

    function filterBooks() {

        const term = norm(shelfSearch.value);

        let visible = 0;

        shelfBooks.querySelectorAll(".member-book")
            .forEach(card => {

                const category = card.dataset.category;

                const categoryOK =
                    currentBookFilter === "todos" ||
                    category === currentBookFilter;

                const searchOK = norm(
                    card.dataset.search + " " + card.textContent
                ).includes(term);

                const show = categoryOK && searchOK;

                card.hidden = !show;

                if (show) visible++;

            });

        shelfEmpty.hidden = visible !== 0;

        shelfEmpty.textContent = books.length
            ? "Não encontrámos livros com esses termos. Experimente outra pesquisa."
            : "Ainda não existem livros publicados.";

        shelfCount.textContent =
            visible === 1
                ? "1 livro encontrado"
                : visible + " livros encontrados";

        shelfBooks.querySelectorAll(".member-shelf-category")
            .forEach(section => {

                const hasVisible = Array.from(
                    section.querySelectorAll(".member-book")
                ).some(book => !book.hidden);

                section.hidden = !hasVisible;

            });

    }


    shelfSearch.addEventListener("input", filterBooks);

    bookFilters.forEach(button => {

        button.addEventListener("click", () => {

            currentBookFilter =
                button.dataset.memberBookCategory === "todos"
                    ? "todos"
                    : bookSlug(button.dataset.memberBookCategory);

            bookFilters.forEach(item => {

                const active = item === button;

                item.classList.toggle("active", active);
                item.setAttribute("aria-pressed", String(active));

            });

            filterBooks();

        });

    });


    // ======================================
    // CARREGAR LIVROS
    // ======================================

    async function loadBooks() {

        const { data, error } = await supabaseClient
            .from("books")
            .select(`
                id,
                title,
                author,
                description,
                category,
                file_path,
                cover_path,
                created_at
            `)
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        books = data || [];

        shelfBooks.replaceChildren();

        const groups = new Map();

        books.forEach(book => {

            const category = bookSlug(book.category);

            if (!groups.has(category)) {

                const section = document.createElement("section");
                section.className = "member-shelf-category";
                section.dataset.sectionCategory = category;

                const heading = document.createElement("h3");
                heading.textContent =
                    bookCategoryName(book.category).toUpperCase();

                const grid = document.createElement("div");
                grid.className = "member-shelf-grid";

                section.append(heading, grid);

                shelfBooks.appendChild(section);

                groups.set(category, grid);

            }

            groups.get(category).appendChild(makeBookCard(book));

        });

        filterBooks();

    }


    // ======================================
    // TERMINAR SESSÃO
    // ======================================

    logoutButton.addEventListener("click", async () => {

        logoutButton.disabled = true;
        logoutButton.textContent = "A terminar...";

        try {

            if (typeof terminarSessao === "function") {
                await terminarSessao();
            } else {
                await supabaseClient.auth.signOut();
                window.location.replace("./login.html");
            }

        } catch (error) {

            console.error("Erro ao terminar sessão:", error);

            logoutButton.disabled = false;
            logoutButton.textContent = "Terminar sessão";

        }

    });


    // ======================================
    // ANO
    // ======================================

    $("memberYear").textContent = new Date().getFullYear();


    // ======================================
    // INICIALIZAÇÃO
    // ======================================

    try {

        const user = await verifyMember();

        if (!user) return;

        await Promise.all([
            loadArticles(),
            loadBooks()
        ]);

    } catch (error) {

        console.error("Erro ao iniciar área de membros:", error);

        articleGrid.textContent =
            "Não foi possível carregar os artigos.";

        shelfCount.textContent =
            "Não foi possível carregar os livros.";

        articleEmpty.hidden = true;
        shelfEmpty.hidden = true;

    }

});
