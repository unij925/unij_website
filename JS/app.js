
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const BUCKET = "unij-private";
const MAX_HOME_ITEMS = 4;

document.addEventListener("DOMContentLoaded", initUniJ);

function initUniJ() {

    // ====================================
    // ELEMENTOS GERAIS
    // ====================================

    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    // ====================================
    // MENU MOBILE
    // ====================================

    const menuToggle = $("#menuToggle");
    const mainNav = $("#mainNav");

    if (menuToggle && mainNav) {
        menuToggle.addEventListener("click", () => {
            const isOpen = mainNav.classList.toggle("open");

            menuToggle.setAttribute("aria-expanded", String(isOpen));
            menuToggle.setAttribute(
                "aria-label",
                isOpen ? "Fechar menu" : "Abrir menu"
            );
        });

        $$(".nav-link", mainNav).forEach(link => {
            link.addEventListener("click", () => {
                mainNav.classList.remove("open");
                menuToggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    // ====================================
    // RESUMOS DOS ARTIGOS ANTIGOS
    // ====================================

    const articleContent = {
        direitos: {
            title: "Os direitos fundamentais na Constituição Angolana",
            paragraphs: [
                "Os direitos fundamentais ocupam um lugar central na Constituição da República de Angola. Expressam posições jurídicas essenciais da pessoa e funcionam como referência para a actuação dos poderes públicos.",
                "A sua compreensão exige distinguir direitos, liberdades e garantias de direitos económicos, sociais e culturais, sem esquecer os deveres fundamentais e os mecanismos de protecção previstos no ordenamento jurídico.",
                "Para um estudo completo, consulte a Constituição da República de Angola, a legislação complementar aplicável e a jurisprudência relevante."
            ]
        },

        ilicitude: {
            title: "O erro sobre a ilicitude no Direito Penal",
            paragraphs: [
                "O erro sobre a ilicitude relaciona-se com a consciência de que um comportamento é contrário ao Direito. Não deve ser confundido automaticamente com o erro sobre os elementos de facto que integram o tipo legal de crime.",
                "A análise jurídica deve considerar as regras do Código Penal Angolano sobre o erro, art.14º CP, a censurabilidade e as circunstâncias concretas em que o agente actuou. A consequência depende do regime legal aplicável e dos factos provados.",
                "Este resumo é apenas introdutório. Para trabalhos académicos ou casos concretos, verifique a redacção vigente do Código Penal e a doutrina pertinente."
            ]
        },

        factos: {
            title: "Factos jurídicos com eficácia real",
            paragraphs: [
                "Os factos jurídicos são acontecimentos a que o Direito associa efeitos jurídicos. Quando produzem efeitos no domínio dos direitos reais, podem ser estudados segundo o tipo de alteração que provocam na situação jurídica.",
                "Em termos gerais, fala-se em factos constitutivos quando dão origem a um direito, translativos quando transferem um direito, modificativos quando alteram o seu conteúdo e extintivos quando determinam o seu fim.",
                "A classificação deve ser aplicada com atenção ao instituto jurídico concreto, às regras de aquisição e transmissão de direitos e aos requisitos de forma e publicidade previstos na lei."
            ]
        },

        investigacao: {
            title: "Como estruturar um trabalho de investigação jurídica",
            paragraphs: [
                "Uma investigação jurídica consistente começa com a delimitação do tema. Um tema demasiado amplo dificulta a formulação de uma pergunta clara e a selecção de fontes relevantes.",
                "Depois, formule o problema de investigação, os objectivos e, quando adequado, as hipóteses. Organize a pesquisa entre legislação, jurisprudência, doutrina e outras fontes pertinentes, registando as referências desde o início.",
                "A estrutura deve manter coerência entre problema, metodologia, desenvolvimento e conclusões. As regras de citação exigidas pela instituição devem ser aplicadas de forma uniforme."
            ]
        },

        legalidade: {
            title: "O princípio da legalidade criminal",
            paragraphs: [
                "O princípio da legalidade criminal, previsto no art. 1.ºCP, protege as pessoas contra a criação arbitrária de crimes e penas. Em termos gerais, exige que a responsabilidade criminal tenha fundamento numa lei anterior ao facto.",
                "O princípio está ligado à segurança jurídica, à previsibilidade e à limitação do poder punitivo do Estado. A sua aplicação concreta depende das normas constitucionais e penais em vigor.",
                "Num estudo académico, é importante distinguir as suas dimensões, analisar as disposições legais aplicáveis e consultar doutrina e jurisprudência actualizadas."
            ]
        },

        contratos: {
            title: "O contrato e a força vinculativa das obrigações",
            paragraphs: [
                "O contrato é uma figura central do Direito das Obrigações. Através do acordo de vontades, as partes podem constituir, modificar ou extinguir relações jurídicas, dentro dos limites impostos pela lei.",
                "A validade e os efeitos de um contrato dependem, entre outros aspectos, da capacidade das partes, da declaração negocial, do objecto e da observância da forma legalmente exigida quando aplicável.",
                "A interpretação de uma cláusula ou a solução de um conflito contratual exige a análise do texto, das circunstâncias relevantes e das normas do ordenamento jurídico aplicável."
            ]
        }
    };

    // ====================================
    // JANELA DE RESUMOS
    // ====================================

    const dialog = $("#articleDialog");
    const dialogTitle = $("#dialogTitle");
    const dialogContent = $("#dialogContent");

    function openArticleDialog(title, paragraphs) {
        if (!dialog || !dialogTitle || !dialogContent) return;

        dialogTitle.textContent = title;
        dialogContent.replaceChildren();

        paragraphs.forEach(text => {
            const p = document.createElement("p");
            p.textContent = text;
            dialogContent.appendChild(p);
        });

        if (typeof dialog.showModal === "function") {
            if (!dialog.open) dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }
    }

    $$("[data-article]").forEach(button => {
        button.addEventListener("click", () => {
            const article = articleContent[button.dataset.article];
            if (!article) return;

            openArticleDialog(article.title, article.paragraphs);
        });
    });

    const dialogClose = $("#dialogClose");

    if (dialogClose && dialog) {
        dialogClose.addEventListener("click", () => {
            if (typeof dialog.close === "function") {
                dialog.close();
            } else {
                dialog.removeAttribute("open");
            }
        });

        dialog.addEventListener("click", event => {
            if (event.target === dialog && typeof dialog.close === "function") {
                dialog.close();
            }
        });
    }

    // ====================================
    // FUNÇÕES AUXILIARES
    // ====================================

    function normalizeText(value) {
        return String(value ?? "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    function normalizeArticleCategory(value) {
        const category = normalizeText(value);

        const categories = {
            "constitucional": "constitucional",
            "penal": "penal",
            "civil": "civil",
            "academico": "academia",
            "academia": "academia",
            "comercial": "comercial",
            "economia": "economia",
            "financeiro": "financas",
            "financeira": "financas",
            "financas": "financas",
            "administrativo": "administracao",
            "administrativa": "administracao",
            "administracao": "administracao",
            "trabalho": "trabalho",
            "laboral": "trabalho"
        };

        return categories[category] || category;
    }

    function normalizeBookCategory(value) {
        const category = normalizeText(value);

        const categories = {
            "penal": "penal",
            "direito penal": "penal",
            "civil": "civil",
            "direito civil": "civil",
            "constitucional": "constitucional",
            "direito constitucional": "constitucional",
            "academico": "academico",
            "academia": "academico",
            "geral": "academico"
        };

        return categories[category] || category;
    }

    function getSupabase() {
        return window.supabaseClient || null;
    }

    async function getSignedUrl(path) {
        const client = getSupabase();

        if (!path || !client) return null;

        try {
            const { data, error } = await client
                .storage
                .from(BUCKET)
                .createSignedUrl(path, 3600);

            if (error) {
                console.error("Erro ao criar URL temporário:", error);
                return null;
            }

            return data?.signedUrl || null;

        } catch (error) {
            console.error("Erro de comunicação com Storage:", error);
            return null;
        }
    }

    function getStaticCards(grid, selector) {
        if (!grid) return [];

        return $$(selector, grid).filter(card => {
            return card.dataset.dynamic !== "true";
        });
    }

    function getUniqueTitles(cards) {
        return new Set(
            cards.map(card =>
                normalizeText(
                    card.querySelector("h2, h3, h4")?.textContent ||
                    card.dataset.title ||
                    ""
                )
            ).filter(Boolean)
        );
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;

        return element;
    }

    function getCardSearchText(card) {
        return normalizeText(
            (card.dataset.search || "") + " " + card.textContent
        );
    }

    // ====================================
    // ARTIGOS: FILTROS E PESQUISA
    // ====================================

    const articleGrid = $("#articleGrid");
    const articleSearch = $("#articleSearch");
    const articleFilterButtons = $$(".filter-chip");
    const articleNoResults = $("#noResults");

    let currentArticleFilter = "todos";

    function filterArticles() {
        if (!articleGrid) return;

        const term = normalizeText(articleSearch?.value);

        const cards = $$(".article-card", articleGrid)
            .filter(card => card.dataset.homeVisible === "true");

        let shown = 0;

        cards.forEach(card => {
            const category = normalizeArticleCategory(
                card.dataset.category || ""
            );

            const selectedCategory = normalizeArticleCategory(
                currentArticleFilter
            );

            const categoryMatch =
                selectedCategory === "todos" ||
                category === selectedCategory;

            const textMatch = getCardSearchText(card).includes(term);

            const visible = categoryMatch && textMatch;

            card.hidden = !visible;

            if (visible) shown++;
        });

        if (articleNoResults) {
            articleNoResults.hidden = shown !== 0;
        }
    }

    if (articleSearch) {
        articleSearch.addEventListener("input", filterArticles);
    }

    articleFilterButtons.forEach(button => {
        button.addEventListener("click", () => {
            currentArticleFilter = normalizeArticleCategory(
                button.dataset.filter || "todos"
            );

            articleFilterButtons.forEach(item => {
                const active = item === button;

                item.classList.toggle("selected", active);
                item.setAttribute("aria-pressed", String(active));
            });

            filterArticles();
        });
    });

    // ====================================
    // CRIAR CARTÃO DE ARTIGO DINÂMICO
    // ====================================

    async function createArticleCard(article) {
        const card = createElement("article", "article-card art-red");

        card.dataset.dynamic = "true";
        card.dataset.homeVisible = "false";
        card.dataset.category = normalizeArticleCategory(article.category);

        card.dataset.search = [
            article.title,
            article.description,
            article.category,
            article.content
        ].join(" ");

        const imageUrl = await getSignedUrl(article.image_path);

        const art = createElement("div", "article-art");

        if (imageUrl) {
            const image = createElement("img");
            image.src = imageUrl;
            image.alt = article.title || "Imagem do artigo";
            image.loading = "lazy";
            image.decoding = "async";

            art.appendChild(image);
        } else {
            art.classList.add("art-red");
            art.appendChild(createElement("span", "", "UNIJ"));
        }

        const body = createElement("div", "article-body");

        const meta = createElement(
            "div",
            "article-meta",
            article.category || "Artigo"
        );

        const title = createElement(
            "h3",
            "",
            article.title || "Artigo sem título"
        );

        const description = createElement(
            "p",
            "",
            article.description || ""
        );

        const button = createElement(
            "button",
            "read-more",
            "Ler resumo"
        );

        button.type = "button";

        button.addEventListener("click", () => {
            const content = String(
                article.content || article.description || ""
            );

            const paragraphs = content
                .split(/\n+/)
                .map(text => text.trim())
                .filter(Boolean);

            openArticleDialog(
                article.title || "Artigo",
                paragraphs.length
                    ? paragraphs
                    : ["Conteúdo não disponível."]
            );
        });

        body.append(meta, title, description, button);

        if (article.file_path) {
            const pdfUrl = await getSignedUrl(article.file_path);

            if (pdfUrl) {
                const pdfLink = createElement(
                    "a",
                    "article-pdf-link",
                    "Consultar PDF"
                );

                pdfLink.href = pdfUrl;
                pdfLink.target = "_blank";
                pdfLink.rel = "noopener noreferrer";

                body.appendChild(pdfLink);
            }
        }

        card.append(art, body);

        return card;
    }

    // ====================================
    // CARREGAR ARTIGOS DO SUPABASE
    // ====================================

    async function loadPublicArticles() {
        if (!articleGrid) return;

        const staticCards = getStaticCards(
            articleGrid,
            ".article-card"
        );

        const client = getSupabase();

        $$(".article-card[data-dynamic='true']", articleGrid)
            .forEach(card => card.remove());

        staticCards.forEach(card => {
            card.dataset.homeVisible = "false";
            card.hidden = true;
        });

        if (!client) {
            console.warn("Supabase indisponível. A apresentar artigos antigos.");

            staticCards.slice(0, MAX_HOME_ITEMS).forEach(card => {
                card.dataset.homeVisible = "true";
                card.hidden = false;
            });

            filterArticles();
            return;
        }

        try {
            const { data, error } = await client
                .from("contents")
                .select("id,title,description,category,content,file_path,image_path,created_at")
                .eq("is_published", true)
                .order("created_at", { ascending: false });

            if (error) throw error;

            const existingTitles = getUniqueTitles(staticCards);

            const uniqueArticles = (data || []).filter(article => {
                const title = normalizeText(article.title);

                if (!title) return false;

                if (existingTitles.has(title)) return false;

                existingTitles.add(title);
                return true;
            });

            const dynamicCards = [];

            for (const article of uniqueArticles.slice(0, MAX_HOME_ITEMS)) {
                try {
                    const card = await createArticleCard(article);
                    articleGrid.appendChild(card);
                    dynamicCards.push(card);
                } catch (error) {
                    console.error(
                        "Erro ao criar cartão do artigo:",
                        article.title,
                        error
                    );
                }
            }

            dynamicCards.forEach(card => {
                card.dataset.homeVisible = "true";
                card.hidden = false;
            });

            const remaining = MAX_HOME_ITEMS - dynamicCards.length;

            staticCards.slice(0, remaining).forEach(card => {
                card.dataset.homeVisible = "true";
                card.hidden = false;
            });

            filterArticles();

        } catch (error) {
            console.error("Erro ao carregar artigos:", error);

            staticCards.slice(0, MAX_HOME_ITEMS).forEach(card => {
                card.dataset.homeVisible = "true";
                card.hidden = false;
            });

            filterArticles();
        }
    }

    // ====================================
    // LIVROS: FILTROS E PESQUISA
    // ====================================

    const bookGrid = $("#bookGrid");
    const bookSearch = $("#bookSearch");
    const bookFilterButtons = $$(".library-filter");
    const bookNoResults = $("#bookNoResults");

    let selectedBookCategory = "todos";

    function filterBooks() {
        if (!bookGrid) return;

        const searchText = normalizeText(bookSearch?.value);

        const books = $$(".book-card", bookGrid)
            .filter(book => book.dataset.homeVisible === "true");

        let visibleBooks = 0;

        books.forEach(book => {
            const category = normalizeBookCategory(
                book.dataset.category || ""
            );

            const selectedCategory = normalizeBookCategory(
                selectedBookCategory
            );

            const matchesCategory =
                selectedCategory === "todos" ||
                category === selectedCategory;

            const matchesSearch = getCardSearchText(book)
                .includes(searchText);

            const show = matchesCategory && matchesSearch;

            book.hidden = !show;

            if (show) visibleBooks++;
        });

        if (bookNoResults) {
            bookNoResults.hidden = visibleBooks > 0;
        }
    }

    if (bookSearch) {
        bookSearch.addEventListener("input", filterBooks);
    }

    bookFilterButtons.forEach(button => {
        button.addEventListener("click", () => {
            selectedBookCategory = normalizeBookCategory(
                button.dataset.category || "todos"
            );

            bookFilterButtons.forEach(item => {
                const active = item === button;

                item.classList.toggle("active", active);
                item.setAttribute("aria-pressed", String(active));
            });

            filterBooks();
        });
    });

    // ====================================
    // CRIAR CARTÃO DE LIVRO DINÂMICO
    // ====================================

    async function createBookCard(book) {
        const card = createElement("article", "book-card");

        card.dataset.dynamic = "true";
        card.dataset.homeVisible = "false";
        card.dataset.category = normalizeBookCategory(book.category);

        card.dataset.search = [
            book.title,
            book.author,
            book.description,
            book.category
        ].join(" ");

        const cover = createElement("div", "book-cover");

        const coverUrl = await getSignedUrl(book.cover_path);

        if (coverUrl) {
            const image = createElement("img");

            image.src = coverUrl;
            image.alt = "Capa de " + (book.title || "livro");
            image.loading = "lazy";
            image.decoding = "async";

            image.style.width = "100%";
            image.style.height = "100%";
            image.style.objectFit = "cover";

            cover.appendChild(image);
        } else {
            cover.appendChild(
                createElement("span", "", "UNIJ")
            );
        }

        const info = createElement("div", "book-info");

        const title = createElement(
            "h3",
            "",
            book.title || "Livro sem título"
        );

        const author = createElement(
            "p",
            "",
            book.author || "Autor não indicado"
        );

        const description = createElement(
            "p",
            "",
            book.description || ""
        );

        info.append(title, author, description);

        if (book.file_path) {
            const pdfUrl = await getSignedUrl(book.file_path);

            if (pdfUrl) {
                const link = createElement(
                    "a",
                    "book-download",
                    "Ler / Descarregar"
                );

                link.href = pdfUrl;
                link.target = "_blank";
                link.rel = "noopener noreferrer";

                info.appendChild(link);
            }
        }

        card.append(cover, info);

        return card;
    }

    // ====================================
    // CARREGAR LIVROS DO SUPABASE
    // ====================================

    async function loadPublicBooks() {
        if (!bookGrid) return;

        const staticBooks = getStaticCards(
            bookGrid,
            ".book-card"
        );

        const client = getSupabase();

        $$(".book-card[data-dynamic='true']", bookGrid)
            .forEach(book => book.remove());

        staticBooks.forEach(book => {
            book.dataset.homeVisible = "false";
            book.hidden = true;
        });

        if (!client) {
            console.warn("Supabase indisponível. A apresentar livros antigos.");

            staticBooks.slice(0, MAX_HOME_ITEMS).forEach(book => {
                book.dataset.homeVisible = "true";
                book.hidden = false;
            });

            filterBooks();
            return;
        }

        try {
            const { data, error } = await client
                .from("books")
                .select("id,title,author,description,category,file_path,cover_path,created_at")
                .eq("is_published", true)
                .order("created_at", { ascending: false });

            if (error) throw error;

            const existingTitles = getUniqueTitles(staticBooks);

            const uniqueBooks = (data || []).filter(book => {
                const title = normalizeText(book.title);

                if (!title) return false;

                if (existingTitles.has(title)) return false;

                existingTitles.add(title);
                return true;
            });

            const dynamicBooks = [];

            for (const book of uniqueBooks.slice(0, MAX_HOME_ITEMS)) {
                try {
                    const card = await createBookCard(book);
                    bookGrid.appendChild(card);
                    dynamicBooks.push(card);
                } catch (error) {
                    console.error(
                        "Erro ao criar cartão do livro:",
                        book.title,
                        error
                    );
                }
            }

            dynamicBooks.forEach(book => {
                book.dataset.homeVisible = "true";
                book.hidden = false;
            });

            const remaining = MAX_HOME_ITEMS - dynamicBooks.length;

            staticBooks.slice(0, remaining).forEach(book => {
                book.dataset.homeVisible = "true";
                book.hidden = false;
            });

            filterBooks();

        } catch (error) {
            console.error("Erro ao carregar livros:", error);

            staticBooks.slice(0, MAX_HOME_ITEMS).forEach(book => {
                book.dataset.homeVisible = "true";
                book.hidden = false;
            });

            filterBooks();
        }
    }

    // ====================================
    // FORMULÁRIO DE CONTACTO
    // ====================================

    const contactForm = $("#contactForm");

    if (contactForm) {
        contactForm.addEventListener("submit", async event => {
            event.preventDefault();

            const feedback = $("#formFeedback");
            const submit = $(".form-submit", contactForm);
            const payload = new FormData(contactForm);

            if (!feedback || !submit) return;

            submit.disabled = true;
            submit.style.opacity = ".65";
            feedback.textContent = "A enviar a mensagem...";

            try {
                const response = await fetch(
                    "https://formspree.io/f/xyekndqk",
                    {
                        method: "POST",
                        body: payload,
                        headers: {
                            "Accept": "application/json"
                        }
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.errors?.[0]?.message ||
                        "Não foi possível enviar a mensagem."
                    );
                }

                feedback.textContent =
                    "Mensagem enviada com sucesso! Obrigado por contactar a UniJ.";

                contactForm.reset();

            } catch (error) {
                feedback.textContent =
                    error.message ||
                    "Ocorreu um erro. Verifica a tua ligação à Internet e tenta novamente.";

            } finally {
                submit.disabled = false;
                submit.style.opacity = "1";
            }
        });
    }

    // ====================================
    // DESTAQUE DA SECÇÃO ACTUAL
    // ====================================

    const sections = $$("main section[id]");

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;

                $$(".nav-link").forEach(link => {
                    link.classList.toggle(
                        "active",
                        link.getAttribute("href") === `#${entry.target.id}`
                    );
                });
            });
        }, {
            rootMargin: "-35% 0px -55% 0px"
        });

        sections.forEach(section => observer.observe(section));
    }

    // ====================================
    // INICIAR CARREGAMENTO
    // ====================================

    loadPublicArticles();
    loadPublicBooks();
}
setTimeout(async () => {
    const client = window.supabaseClient;

    if (!client) {
        alert("ERRO: O cliente Supabase não foi carregado.");
        return;
    }

    const [articles, books] = await Promise.all([
        client.from("contents")
            .select("id")
            .eq("is_published", true),

        client.from("books")
            .select("id")
            .eq("is_published", true)
    ]);

    alert(
        "TESTE SUPABASE\n\n" +
        "Artigos: " +
        (articles.error ? articles.error.message : articles.data.length) +
        "\n\nLivros: " +
        (books.error ? books.error.message : books.data.length)
    );
}, 3000);
