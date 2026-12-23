
document.addEventListener("DOMContentLoaded", async () => {

    const search = document.getElementById("shelfSearch");
    const container = document.getElementById("shelfBooks");
    const buttons = Array.from(document.querySelectorAll(".shelf-filter"));
    const empty = document.getElementById("shelfEmpty");
    const count = document.getElementById("shelfCount");

    const PER_PAGE = 8;

    let selected = "todos";
    let currentPage = 1;

    function norm(s) {
        return String(s || "")
            .toLocaleLowerCase("pt-PT")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }

    function slug(s) {
        const v = norm(s).trim();

        if (v.includes("penal")) return "penal";
        if (v.includes("civil")) return "civil";
        if (v.includes("constitucional")) return "constitucional";
        if (v.includes("academ")) return "academico";
        if (v.includes("econom")) return "economia";

        if (v.includes("introducao")) {
            return "introducao ao estudo do direito";
        }

        return v;
    }

    async function signed(path) {
        if (!path) throw new Error("Ficheiro não disponível.");

        const { data, error } = await supabaseClient
            .storage
            .from("unij-private")
            .createSignedUrl(path, 3600);

        if (error) throw error;

        return data.signedUrl;
    }

    // =====================================
    // PAGINAÇÃO
    // =====================================

    const pagination = document.createElement("div");
    pagination.className = "shelf-pagination";

    container.insertAdjacentElement("afterend", pagination);

    const paginationStyle = document.createElement("style");

    paginationStyle.textContent = `
        .shelf-pagination {
            display:flex;
            justify-content:center;
            align-items:center;
            flex-wrap:wrap;
            gap:8px;
            margin:30px 0;
        }

        .shelf-pagination button {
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

        .shelf-pagination button.active {
            background:#b5122b;
            border-color:#b5122b;
            color:#fff;
        }

        .shelf-pagination button:disabled {
            opacity:.4;
            cursor:not-allowed;
        }

        .shelf-pagination button:hover:not(:disabled) {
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
            filter();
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
                filter();
            });

            pagination.appendChild(button);
        }

        const next = document.createElement("button");
        next.textContent = "Seguinte →";
        next.disabled = currentPage === totalPages;

        next.addEventListener("click", () => {
            currentPage++;
            filter();
        });

        pagination.appendChild(next);
    }

    // =====================================
    // PESQUISA, FILTROS E PAGINAÇÃO
    // =====================================

    function filter() {

        const term = norm(search.value.trim());

        const allBooks = Array.from(
            container.querySelectorAll(".shelf-book")
        );

        const matchingBooks = allBooks.filter(book => {

            const category = slug(book.dataset.category || "");

            const categoryOK =
                selected === "todos" || category === selected;

            const textOK = norm(
                (book.dataset.search || "") + " " + book.textContent
            ).includes(term);

            return categoryOK && textOK;
        });

        const total = matchingBooks.length;
        const totalPages = Math.ceil(total / PER_PAGE);

        if (currentPage > totalPages) {
            currentPage = Math.max(1, totalPages);
        }

        const start = (currentPage - 1) * PER_PAGE;
        const end = start + PER_PAGE;

        const visibleBooks = new Set(
            matchingBooks.slice(start, end)
        );

        allBooks.forEach(book => {
            book.hidden = !visibleBooks.has(book);
        });

        container.querySelectorAll(".shelf-category")
            .forEach(section => {

                const hasVisible = Array.from(
                    section.querySelectorAll(".shelf-book")
                ).some(book => !book.hidden);

                section.hidden = !hasVisible;
            });

        empty.hidden = total !== 0;

        count.textContent =
            total === 1
                ? "1 livro encontrado"
                : total + " livros encontrados";

        renderPagination(totalPages);
    }

    // =====================================
    // CRIAR CATEGORIA
    // =====================================

    function categoryName(category) {
        return category || "Outros";
    }

    // =====================================
    // CARREGAR LIVROS
    // =====================================

    async function loadBooks() {

        try {

            if (typeof supabaseClient === "undefined") {
                throw new Error("Ligação ao Supabase indisponível.");
            }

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

            (data || []).forEach(book => {

                const slugCat = slug(book.category);

                let section = Array.from(
                    container.querySelectorAll(".shelf-category")
                ).find(item =>
                    item.dataset.sectionCategory === slugCat
                );

                if (!section) {

                    section = document.createElement("section");
                    section.className = "shelf-category";
                    section.dataset.sectionCategory = slugCat;

                    const heading = document.createElement("h2");
                    heading.textContent =
                        categoryName(book.category).toUpperCase();

                    const grid = document.createElement("div");
                    grid.className = "shelf-grid";

                    section.append(heading, grid);
                    container.appendChild(section);
                }

                const card = document.createElement("article");

                card.className = "shelf-book dynamic-book";
                card.dataset.category = slugCat;

                card.dataset.search = [
                    book.title,
                    book.author,
                    book.description,
                    book.category
                ].join(" ");

                const cover = document.createElement("div");
                cover.className = "book-cover";

                if (book.cover_path) {

                    const img = document.createElement("img");

                    img.alt = "Capa de " + book.title;
                    img.loading = "lazy";

                    cover.appendChild(img);

                    signed(book.cover_path)
                        .then(url => {
                            img.src = url;
                        })
                        .catch(error => {
                            console.warn("Capa indisponível:", error);
                            img.remove();
                            cover.textContent =
                                "UNIJ · BIBLIOTECA JURÍDICA";
                        });

                } else {

                    cover.textContent = "UNIJ · BIBLIOTECA JURÍDICA";

                }

                const info = document.createElement("div");
                info.className = "book-info";

                const label = document.createElement("span");
                label.className = "book-category";
                label.textContent =
                    categoryName(book.category).toUpperCase();

                const title = document.createElement("h3");
                title.textContent = book.title;

                const desc = document.createElement("p");
                desc.textContent =
                    book.description ||
                    "Obra de " + (book.author || "autor não indicado") + ".";

                const link = document.createElement("a");
                link.className = "book-download";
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

                        link.href = await signed(book.file_path);
                        link.target = "_blank";
                        link.rel = "noopener";
                        link.textContent =
                            "Abrir / descarregar PDF ↓";

                    } catch (error) {

                        link.textContent = "PDF indisponível";
                        console.error(error);

                    }
                });

                info.append(label, title, desc, link);

                card.append(cover, info);

                section.querySelector(".shelf-grid").appendChild(card);

            });

        } catch (error) {

            console.error("Erro ao carregar livros publicados:", error);

            count.textContent =
                "Não foi possível carregar os livros publicados do portal.";

        }

        filter();
    }

    // =====================================
    // EVENTOS
    // =====================================

    buttons.forEach(button => {

        button.addEventListener("click", () => {

            selected = button.dataset.category === "todos"
                ? "todos"
                : slug(button.dataset.category || "");

            currentPage = 1;

            buttons.forEach(item => {

                const active = item === button;

                item.classList.toggle("active", active);
                item.setAttribute("aria-pressed", String(active));

            });

            filter();
        });
    });

    search.addEventListener("input", () => {
        currentPage = 1;
        filter();
    });

    const year = document.getElementById("year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // =====================================
    // INICIAR
    // =====================================

    filter();
    await loadBooks();

});
