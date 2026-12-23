
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const BUCKET = "unij-private";
const MAX_HOME_ITEMS = 4;

let currentCourse = null;

document.addEventListener("DOMContentLoaded", initUniJ);

function initUniJ() {

    // ====================================
    // ELEMENTOS GERAIS
    // ====================================

    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    const menuToggle = $("#menuToggle");
    const mainNav = $("#mainNav");

    if (menuToggle && mainNav) {
        menuToggle.addEventListener("click", () => {
            const opened = mainNav.classList.toggle("open");
            menuToggle.setAttribute("aria-expanded", String(opened));
        });

        $$(".nav-link, .nav-cta", mainNav).forEach(link => {
            link.addEventListener("click", () => {
                mainNav.classList.remove("open");
                menuToggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    // ====================================
    // RESUMOS DOS ARTIGOS
    // ====================================

    const articleSummaries = {
        direitos: {
            title: "Os direitos fundamentais na Constituição Angolana",
            content: `
                <p>Os direitos fundamentais representam posições jurídicas essenciais reconhecidas às pessoas pela Constituição. São instrumentos de protecção da dignidade humana e de limitação do exercício do poder público.</p>

                <p>Na Constituição da República de Angola, os direitos fundamentais abrangem direitos, liberdades e garantias, bem como direitos económicos, sociais e culturais.</p>

                <p>A sua importância manifesta-se na relação entre o cidadão e o Estado, impondo às autoridades públicas o dever de respeitar e proteger os direitos constitucionalmente reconhecidos.</p>

                <p>O estudo desta matéria exige a leitura da Constituição e a compreensão das garantias previstas para a protecção dos cidadãos.</p>
            `
        },

        ilicitude: {
            title: "O erro sobre a ilicitude no Direito Penal",
            content: `
                <p>O erro sobre a ilicitude ocorre quando o agente desconhece que o comportamento praticado é contrário ao Direito.</p>

                <p>Esta figura distingue-se do erro sobre os elementos de facto do tipo legal de crime. No primeiro caso, o desconhecimento incide sobre a proibição jurídica; no segundo, sobre circunstâncias que integram a descrição legal do crime.</p>

                <p>A relevância penal do erro depende das condições previstas na lei, nomeadamente da possibilidade de o agente ter alcançado a consciência da ilicitude.</p>

                <p>Para compreender a matéria, é necessário analisar as disposições do Código Penal angolano aplicáveis ao erro.</p>
            `
        },

        factos: {
            title: "Factos jurídicos com eficácia real",
            content: `
                <p>Os factos jurídicos são acontecimentos aos quais o Direito atribui consequências jurídicas.</p>

                <p>Consoante os seus efeitos, podem ser classificados como constitutivos, translativos, modificativos ou extintivos de situações jurídicas.</p>

                <p>Os factos constitutivos dão origem a uma situação jurídica. Os translativos transferem uma posição jurídica de um sujeito para outro. Os modificativos alteram uma situação existente e os extintivos determinam o seu desaparecimento.</p>

                <p>Esta classificação facilita o estudo da constituição, transmissão, modificação e extinção de direitos.</p>
            `
        },

        investigacao: {
            title: "Como estruturar um trabalho de investigação jurídica",
            content: `
                <p>Um trabalho de investigação jurídica exige organização, rigor metodológico e delimitação adequada do objecto de estudo.</p>

                <p>O primeiro passo consiste em escolher e delimitar o tema. Em seguida, deve formular-se o problema científico, definir os objectivos e estabelecer as perguntas de investigação.</p>

                <p>A pesquisa bibliográfica permite identificar a legislação, a doutrina, a jurisprudência e outras fontes relevantes.</p>

                <p>A estrutura do trabalho deve apresentar uma sequência lógica entre introdução, desenvolvimento, conclusão e referências bibliográficas.</p>

                <p>Uma investigação rigorosa distingue as fontes consultadas das opiniões do investigador.</p>
            `
        },

        legalidade: {
            title: "O princípio da legalidade criminal",
            content: `
                <p>O princípio da legalidade criminal constitui uma garantia essencial do Direito Penal. Significa que ninguém pode ser punido por um comportamento que não esteja previamente definido como crime por lei.</p>

                <p>Este princípio protege os cidadãos contra a arbitrariedade do poder punitivo do Estado.</p>

                <p>A legalidade criminal exige que os crimes e as respectivas penas tenham fundamento legal anterior à prática do facto.</p>

                <p>O princípio encontra-se ligado à segurança jurídica, à previsibilidade das consequências penais e à protecção da liberdade individual.</p>
            `
        },

        contratos: {
            title: "O contrato e a força vinculativa das obrigações",
            content: `
                <p>O contrato é uma das principais fontes das obrigações. Resulta do acordo de vontades entre duas ou mais partes, destinado a produzir efeitos jurídicos.</p>

                <p>Uma vez validamente celebrado, o contrato pode gerar direitos e deveres para os contraentes.</p>

                <p>A força vinculativa traduz a ideia de que as partes devem cumprir aquilo a que se obrigaram, nos termos legalmente estabelecidos.</p>

                <p>O estudo dos contratos exige a compreensão dos requisitos de validade, dos efeitos jurídicos e dos mecanismos de cumprimento e incumprimento das obrigações.</p>
            `
        }
    };

    const articleDialog = $("#articleDialog");
    const dialogTitle = $("#dialogTitle");
    const dialogContent = $("#dialogContent");
    const dialogClose = $("#dialogClose");

    $$("[data-article]").forEach(button => {
        button.addEventListener("click", () => {
            const article = articleSummaries[button.dataset.article];

            if (!article || !articleDialog) return;

            if (dialogTitle) dialogTitle.textContent = article.title;

            if (dialogContent) {
                dialogContent.innerHTML = article.content;
            }

            if (typeof articleDialog.showModal === "function") {
                articleDialog.showModal();
            }
        });
    });

    if (dialogClose && articleDialog) {
        dialogClose.addEventListener("click", () => articleDialog.close());
    }

    if (articleDialog) {
        articleDialog.addEventListener("click", event => {
            if (event.target === articleDialog) articleDialog.close();
        });
    }

    // ====================================
    // NORMALIZAÇÃO DE TEXTO
    // ====================================

    function normalizeText(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    function normalizeCategory(value) {
        return normalizeText(value)
            .replace(/[^a-z0-9]+/g, "");
    }

    // ====================================
    // SUPABASE
    // ====================================

    function getSupabase() {
        if (window.supabaseClient) {
            return window.supabaseClient;
        }

        if (window.supabase && typeof window.supabase.createClient === "function") {
            return window.supabase.createClient(
                window.SUPABASE_URL,
                window.SUPABASE_ANON_KEY
            );
        }

        return null;
    }

    const client = getSupabase();

    // ====================================
    // STORAGE: URL DOS FICHEIROS PRIVADOS
    // ====================================

    async function getSignedUrl(path) {
        if (!client || !path) return "";

        try {
            if (String(path).startsWith("http")) {
                return String(path);
            }

            const { data, error } = await client.storage
                .from(BUCKET)
                .createSignedUrl(path, 3600);

            if (error) {
                console.error("Erro ao criar URL do ficheiro:", error);
                return "";
            }

            return data?.signedUrl || "";

        } catch (error) {
            console.error("Erro no Storage:", error);
            return "";
        }
    }

    // ====================================
    // CRIAÇÃO SEGURA DE ELEMENTOS
    // ====================================

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;
        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function getCardSearchText(card) {
        return normalizeText(
            (card.dataset.search || "") + " " +
            (card.textContent || "")
        );
    }

    // ====================================
    // ARTIGOS: CARTÕES ESTÁTICOS
    // ====================================

    function getStaticCards(container) {
        if (!container) return [];

        return [...container.children].filter(element =>
            element.matches(".article-card, .book-card")
        );
    }

    // ====================================
    // ARTIGOS: FILTROS E PESQUISA
    // ====================================

    const articleGrid = $("#articleGrid");
    const articleSearch = $("#articleSearch");
    const articleFilters = $$(".filter-chip");
    const noResults = $("#noResults");

    let selectedArticleCategory = "todos";

    function filterArticles() {
        if (!articleGrid) return;

        const search = normalizeText(articleSearch?.value || "");
        const cards = $$(".article-card", articleGrid);

        let visible = 0;

        cards.forEach(card => {
            const category = normalizeCategory(card.dataset.category);
            const selected = normalizeCategory(selectedArticleCategory);

            const categoryMatches =
                selected === "todos" || category === selected;

            const searchMatches =
                !search || getCardSearchText(card).includes(search);

            const show = categoryMatches && searchMatches;

            card.hidden = !show;

            if (show) visible++;
        });

        if (noResults) {
            noResults.hidden = visible !== 0;
        }
    }

    articleFilters.forEach(button => {
        button.addEventListener("click", () => {
            selectedArticleCategory = button.dataset.filter || "todos";

            articleFilters.forEach(item => {
                item.classList.toggle("selected", item === button);
            });

            filterArticles();
        });
    });

    if (articleSearch) {
        articleSearch.addEventListener("input", filterArticles);
    }

    // ====================================
    // ARTIGOS: CRIAÇÃO DE CARTÕES DINÂMICOS
    // ====================================

    function createArticleCard(article) {
        const card = createElement("article", "article-card");

        card.dataset.category = article.category || "";
        card.dataset.search = [
            article.title,
            article.description,
            article.category
        ].join(" ");

        const art = createElement("div", "article-art art-red");

        const label = createElement(
            "span",
            "art-label",
            article.category || "ARTIGO UNIJ"
        );

        const watermark = createElement("div", "art-watermark", "📄");
        const bottom = createElement("div", "art-bottom", "UNIJ");

        art.append(label, watermark, bottom);

        const body = createElement("div", "article-body");

        const meta = createElement("div", "article-meta", "CONTEÚDO UNIJ");

        const title = createElement("h3", "", article.title);
        const description = createElement("p", "", article.description || "");

        const button = createElement("button", "read-more", "Ler artigo →");
        button.type = "button";

        button.addEventListener("click", () => {
            if (article.url) {
                window.location.href = article.url;
                return;
            }

            if (article.content) {
                if (dialogTitle) dialogTitle.textContent = article.title;

                if (dialogContent) {
                    dialogContent.textContent = article.content;
                }

                if (articleDialog?.showModal) articleDialog.showModal();
            }
        });

        body.append(meta, title, description, button);
        card.append(art, body);

        return card;
    }

    // ====================================
    // CARREGAR ARTIGOS PUBLICADOS
    // ====================================

    async function loadPublicArticles() {
        if (!client || !articleGrid) return;

        try {
            const { data, error } = await client
                .from("contents")
                .select("*")
                .eq("is_published", true)
                .order("created_at", { ascending: false })
                .limit(MAX_HOME_ITEMS);

            if (error) throw error;

            if (!data || !data.length) return;

            const staticCards = getStaticCards(articleGrid);

            staticCards.forEach(card => card.remove());

            for (const article of data) {
                const card = createArticleCard({
                    title: article.title || article.name || "Artigo UniJ",
                    description: article.description || article.excerpt || "",
                    content: article.content || article.body || "",
                    category: article.category || "Geral",
                    url: article.slug ? `./art/artigo.html?slug=${encodeURIComponent(article.slug)}` : ""
                });

                articleGrid.appendChild(card);
            }

            filterArticles();

        } catch (error) {
            console.error("Erro ao carregar artigos:", error);
        }
    }

    // ====================================
    // BIBLIOTECA: PESQUISA E FILTROS
    // ====================================

    const bookGrid = $("#bookGrid");
    const bookSearch = $("#bookSearch");
    const bookFilters = $$(".library-filter");
    const bookNoResults = $("#bookNoResults");

    let selectedBookCategory = "todos";

    function filterBooks() {
        if (!bookGrid) return;

        const search = normalizeText(bookSearch?.value || "");
        const cards = $$(".book-card", bookGrid);

        let visible = 0;

        cards.forEach(card => {
            const category = normalizeCategory(card.dataset.category);
            const selected = normalizeCategory(selectedBookCategory);

            const categoryMatches =
                selected === "todos" || category === selected;

            const searchMatches =
                !search || getCardSearchText(card).includes(search);

            const show = categoryMatches && searchMatches;

            card.hidden = !show;

            if (show) visible++;
        });

        if (bookNoResults) {
            bookNoResults.hidden = visible !== 0;
        }
    }

    bookFilters.forEach(button => {
        button.addEventListener("click", () => {
            selectedBookCategory = button.dataset.category || "todos";

            bookFilters.forEach(item => {
                item.classList.toggle("active", item === button);
                item.setAttribute(
                    "aria-pressed",
                    String(item === button)
                );
            });

            filterBooks();
        });
    });

    if (bookSearch) {
        bookSearch.addEventListener("input", filterBooks);
    }

    // ====================================
    // BIBLIOTECA: CARTÕES DINÂMICOS
    // ====================================

    async function createBookCard(book) {
        const card = createElement("article", "book-card");

        card.dataset.category = book.category || "";
        card.dataset.search = [
            book.title,
            book.description,
            book.category
        ].join(" ");

        const cover = createElement("div", "book-cover cover-penal");

        if (book.cover_path) {
            const imageUrl = await getSignedUrl(book.cover_path);

            if (imageUrl) {
                const image = document.createElement("img");
                image.src = imageUrl;
                image.alt = book.title || "Capa do livro";
                image.loading = "lazy";
                image.style.width = "100%";
                image.style.height = "100%";
                image.style.objectFit = "cover";

                cover.replaceChildren(image);
            }
        }

        if (!cover.children.length) {
            cover.append(
                createElement("span", "", "UNIJ · BIBLIOTECA JURÍDICA"),
                createElement("strong", "", book.title || "LIVRO"),
                createElement("small", "", "MATERIAL DE ESTUDO")
            );
        }

        const info = createElement("div", "book-info");

        const category = createElement(
            "span",
            "book-category",
            book.category || "ACADÉMICO"
        );

        const title = createElement("h3", "", book.title || "Livro UniJ");

        const description = createElement(
            "p",
            "",
            book.description || "Material de estudo e consulta."
        );

        const link = createElement(
            "a",
            "book-download",
            "Descarregar PDF ↓"
        );

        link.href = "#";
        link.addEventListener("click", async event => {
            event.preventDefault();

            const url = await getSignedUrl(book.file_path || book.pdf_path);

            if (url) {
                window.open(url, "_blank", "noopener");
            } else {
                alert("Não foi possível abrir este ficheiro.");
            }
        });

        info.append(category, title, description, link);
        card.append(cover, info);

        return card;
    }

    // ====================================
    // CARREGAR LIVROS PUBLICADOS
    // ====================================

    async function loadPublicBooks() {
        if (!client || !bookGrid) return;

        try {
            const { data, error } = await client
                .from("books")
                .select("*")
                .eq("is_published", true)
                .order("created_at", { ascending: false })
                .limit(MAX_HOME_ITEMS);

            if (error) throw error;

            if (!data || !data.length) return;

            const staticCards = getStaticCards(bookGrid);

            staticCards.forEach(card => card.remove());

            for (const book of data) {
                const card = await createBookCard({
                    title: book.title || book.name || "Livro UniJ",
                    description: book.description || book.summary || "",
                    category: book.category || "Académico",
                    cover_path: book.cover_path || book.image_path,
                    file_path: book.file_path || book.pdf_path
                });

                bookGrid.appendChild(card);
            }

            filterBooks();

        } catch (error) {
            console.error("Erro ao carregar livros:", error);
        }
    }

    // ====================================
    // ACADEMIA: FORMATAÇÃO DE PREÇOS
    // ====================================

    function formatCoursePrice(price, currency = "AOA") {
        const amount = Number(price || 0);

        try {
            return new Intl.NumberFormat("pt-AO", {
                style: "currency",
                currency: currency || "AOA",
                maximumFractionDigits: 2
            }).format(amount);
        } catch {
            return amount.toLocaleString("pt-AO") + " Kz";
        }
    }

    // ====================================
    // ACADEMIA: ELEMENTOS DA JANELA
    // ====================================

    const courseGrid = $("#courseGrid");
    const courseDialog = $("#courseDialog");
    const courseDialogClose = $("#courseDialogClose");

    const courseDialogTitle = $("#courseDialogTitle");
    const courseDialogDuration = $("#courseDialogDuration");
    const courseDialogPrice = $("#courseDialogPrice");
    const courseDialogDescription = $("#courseDialogDescription");
    const courseDialogSyllabus = $("#courseDialogSyllabus");
    const courseDialogCover = $("#courseDialogCover");

    const courseEnrollButton = $("#courseEnrollButton");
    const courseEnrollFeedback = $("#courseEnrollFeedback");

    // ====================================
    // ACADEMIA: ABRIR DETALHES
    // ====================================

    function openCourseDetails(course) {
        currentCourse = course;

        if (courseDialogTitle) {
            courseDialogTitle.textContent = course.title || "Curso UniJ";
        }

        if (courseDialogDuration) {
            courseDialogDuration.textContent =
                "Duração: " + (course.duration || "Não especificada");
        }

        if (courseDialogPrice) {
            courseDialogPrice.textContent = formatCoursePrice(
                course.price,
                course.currency
            );
        }

        if (courseDialogDescription) {
            courseDialogDescription.textContent =
                course.description || "Sem descrição disponível.";
        }

        if (courseDialogSyllabus) {
            const syllabus = course.syllabus || "";

            courseDialogSyllabus.textContent = syllabus;
            courseDialogSyllabus.hidden = !syllabus;
        }

        if (courseDialogCover) {
            courseDialogCover.hidden = true;
            courseDialogCover.removeAttribute("src");

            if (course.cover_path) {
                getSignedUrl(course.cover_path).then(url => {
                    if (url && currentCourse?.id === course.id) {
                        courseDialogCover.src = url;
                        courseDialogCover.alt = "Capa do curso " + course.title;
                        courseDialogCover.hidden = false;
                    }
                });
            }
        }

        if (courseEnrollButton) {
            courseEnrollButton.disabled = false;
            courseEnrollButton.textContent = "Inscrever-me neste curso";
        }

        if (courseEnrollFeedback) {
            courseEnrollFeedback.textContent = "";
        }

        if (courseDialog?.showModal) {
            courseDialog.showModal();
        }
    }

    // ====================================
    // ACADEMIA: CARTÕES DE CURSOS
    // ====================================

    async function createCourseCard(course) {
        const card = createElement("article", "course-card");

        const cover = createElement("div", "course-cover");

        if (course.cover_path) {
            const imageUrl = await getSignedUrl(course.cover_path);

            if (imageUrl) {
                const image = document.createElement("img");
                image.src = imageUrl;
                image.alt = "Capa do curso " + (course.title || "");
                image.loading = "lazy";

                cover.appendChild(image);
            }
        }

        if (!cover.children.length) {
            cover.appendChild(
                createElement("span", "course-cover-placeholder", "⚖")
            );
        }

        const content = createElement("div", "course-card-content");

        const title = createElement(
            "h3",
            "",
            course.title || "Curso UniJ"
        );

        const description = createElement(
            "p",
            "",
            course.description || "Consulte os detalhes deste curso."
        );

        const duration = createElement(
            "div",
            "course-duration",
            "Duração: " + (course.duration || "Não especificada")
        );

        const price = createElement(
            "div",
            "course-price",
            formatCoursePrice(course.price, course.currency)
        );

        const button = createElement(
            "button",
            "course-details-button",
            "Consultar curso →"
        );

        button.type = "button";

        button.addEventListener("click", () => {
            openCourseDetails(course);
        });

        content.append(title, description, duration, price, button);
        card.append(cover, content);

        return card;
    }

    // ====================================
    // ACADEMIA: CARREGAR CURSOS PUBLICADOS
    // ====================================

    async function loadPublicCourses() {
        if (!courseGrid) return;

        if (!client) {
            courseGrid.replaceChildren(
                createElement(
                    "div",
                    "courses-message",
                    "Não foi possível estabelecer ligação à Academia. Tente novamente mais tarde."
                )
            );
            return;
        }

        try {
            const { data, error } = await client
                .from("courses")
                .select(`
                    id,
                    title,
                    description,
                    syllabus,
                    duration,
                    price,
                    currency,
                    cover_path,
                    is_published,
                    created_at
                `)
                .eq("is_published", true)
                .order("created_at", { ascending: false });

            if (error) throw error;

            courseGrid.replaceChildren();

            if (!data || data.length === 0) {
                courseGrid.appendChild(
                    createElement(
                        "div",
                        "courses-message",
                        "Ainda não existem cursos publicados. Volte em breve para conhecer as próximas formações da UniJ."
                    )
                );
                return;
            }

            for (const course of data) {
                const card = await createCourseCard(course);
                courseGrid.appendChild(card);
            }

        } catch (error) {
            console.error("Erro ao carregar cursos:", error);

            courseGrid.replaceChildren(
                createElement(
                    "div",
                    "courses-message",
                    "Não foi possível carregar os cursos neste momento. Tente novamente mais tarde."
                )
            );
        }
    }

    // ====================================
    // ACADEMIA: FECHAR JANELA
    // ====================================

    if (courseDialogClose && courseDialog) {
        courseDialogClose.addEventListener("click", () => {
            courseDialog.close();
        });
    }

    if (courseDialog) {
        courseDialog.addEventListener("click", event => {
            if (event.target === courseDialog) {
                courseDialog.close();
            }
        });

        courseDialog.addEventListener("close", () => {
            currentCourse = null;

            if (courseEnrollFeedback) {
                courseEnrollFeedback.textContent = "";
            }
        });
    }

    // ====================================
    // ACADEMIA: INSCRIÇÃO DO MEMBRO
    // ====================================

    async function enrollInCourse() {
        if (!client || !currentCourse) return;

        if (courseEnrollButton) {
            courseEnrollButton.disabled = true;
            courseEnrollButton.textContent = "A processar inscrição...";
        }

        if (courseEnrollFeedback) {
            courseEnrollFeedback.textContent = "";
        }

        try {
            const { data: userData, error: userError } =
                await client.auth.getUser();

            if (userError) throw userError;

            const user = userData?.user;

            if (!user) {
                const courseId = currentCourse.id;

                window.location.href =
                    "./login.html?curso=" + encodeURIComponent(courseId);

                return;
            }

            // Verificar se já existe inscrição.

            const { data: existingEnrollment, error: searchError } =
                await client
                    .from("enrollments")
                    .select("id,status")
                    .eq("course_id", currentCourse.id)
                    .eq("user_id", user.id)
                    .maybeSingle();

            if (searchError) throw searchError;

            if (existingEnrollment) {
                const messages = {
                    pending_payment:
                        "A sua inscrição já está registada. Aguarde as instruções para efectuar o pagamento.",

                    awaiting_validation:
                        "O seu pagamento está a aguardar validação pela administração da UniJ.",

                    approved:
                        "A sua inscrição já foi aprovada. Consulte a sua área de membro para aceder ao curso.",

                    rejected:
                        "A sua inscrição anterior foi rejeitada. Contacte a administração da UniJ para obter esclarecimentos.",

                    cancelled:
                        "Esta inscrição foi cancelada. Contacte a administração para obter assistência."
                };

                if (courseEnrollFeedback) {
                    courseEnrollFeedback.textContent =
                        messages[existingEnrollment.status] ||
                        "Já existe uma inscrição para este curso.";
                }

                if (courseEnrollButton) {
                    courseEnrollButton.textContent = "Inscrição existente";
                }

                return;
            }

            // Criar nova inscrição.

            const { error: insertError } = await client
                .from("enrollments")
                .insert({
                    course_id: currentCourse.id,
                    user_id: user.id,
                    status: "pending_payment"
                });

            if (insertError) throw insertError;

            if (courseEnrollFeedback) {
                courseEnrollFeedback.textContent =
                    "A sua inscrição foi registada com sucesso. O próximo passo será consultar as instruções de pagamento na sua área de membro.";
            }

            if (courseEnrollButton) {
                courseEnrollButton.textContent = "Inscrição registada";
            }

        } catch (error) {
            console.error("Erro na inscrição:", error);

            let message =
                "Não foi possível concluir a inscrição. Tente novamente.";

            if (
                error.code === "42501" ||
                error.code === "PGRST301"
            ) {
                message =
                    "O acesso foi recusado pelas regras de segurança. Verifique as permissões de inscrição no Supabase.";
            } else if (error.code === "23505") {
                message =
                    "Já existe uma inscrição para este curso.";
            } else if (error.message) {
                message += " " + error.message;
            }

            if (courseEnrollFeedback) {
                courseEnrollFeedback.textContent = message;
            }

            if (courseEnrollButton) {
                courseEnrollButton.disabled = false;
                courseEnrollButton.textContent = "Tentar novamente";
            }
        }
    }

    if (courseEnrollButton) {
        courseEnrollButton.addEventListener("click", enrollInCourse);
    }

    // ====================================
    // FORMULÁRIO DE CONTACTO
    // ====================================

    const contactForm = $("#contactForm");
    const formFeedback = $("#formFeedback");

    if (contactForm) {
        contactForm.addEventListener("submit", async event => {
            event.preventDefault();

            const submitButton = $('button[type="submit"]', contactForm);

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "A enviar...";
            }

            if (formFeedback) {
                formFeedback.textContent = "";
            }

            try {
                const response = await fetch(contactForm.action, {
                    method: "POST",
                    body: new FormData(contactForm),
                    headers: {
                        Accept: "application/json"
                    }
                });

                if (!response.ok) {
                    throw new Error("Não foi possível enviar a mensagem.");
                }

                contactForm.reset();

                if (formFeedback) {
                    formFeedback.textContent =
                        "Mensagem enviada com sucesso. Obrigado por contactar a UniJ.";
                }

            } catch (error) {
                console.error("Erro no formulário:", error);

                if (formFeedback) {
                    formFeedback.textContent =
                        "Não foi possível enviar a mensagem. Tente novamente ou contacte-nos pelo WhatsApp.";
                }

            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent = "Enviar mensagem →";
                }
            }
        });
    }

    // ====================================
    // DESTAQUE DA SECÇÃO ACTIVA
    // ====================================

    const sections = $$("main section[id]");
    const navLinks = $$(".nav-link");

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;

                const sectionId = entry.target.id;

                navLinks.forEach(link => {
                    link.classList.toggle(
                        "active",
                        link.getAttribute("href") === "#" + sectionId
                    );
                });
            });
        }, {
            rootMargin: "-30% 0px -60% 0px"
        });

        sections.forEach(section => observer.observe(section));
    }

    // ====================================
    // INICIAR CARREGAMENTO
    // ====================================

    loadPublicArticles();
    loadPublicBooks();
    loadPublicCourses();

}
