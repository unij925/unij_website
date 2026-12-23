
document.addEventListener("DOMContentLoaded", async function () {

    // ==========================================
    // ELEMENTOS DA PÁGINA
    // ==========================================

    const searchInput = document.getElementById("articleSearch");
    const cardsContainer = document.getElementById("articleGrid");
    const filterButtons = document.querySelectorAll(".filter-chip");
    const noResults = document.getElementById("noResults");

    const dialog = document.getElementById("articleDialog");
    const dialogTitle = document.getElementById("dialogTitle");
    const dialogContent = document.getElementById("dialogContent");
    const dialogPdf = document.getElementById("dialogPdf");
    const dialogClose = document.getElementById("dialogClose");

    let currentFilter = "todos";

    // ==========================================
    // ARTIGOS ANTIGOS DA UNIJ
    // ==========================================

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

                "A análise jurídica deve considerar as regras do Código Penal Angolano sobre o erro, art. 14.º do CP, a censurabilidade e as circunstâncias concretas em que o agente actuou. A consequência depende do regime legal aplicável e dos factos provados.",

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
                "O princípio da legalidade criminal, previsto no art. 1.º do Código Penal, protege as pessoas contra a criação arbitrária de crimes e penas. Em termos gerais, exige que a responsabilidade criminal tenha fundamento numa lei anterior ao facto.",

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

    // ==========================================
    // NORMALIZAR TEXTO
    // ==========================================

    function normalizar(texto) {

        return String(texto || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    // ==========================================
    // CATEGORIAS
    // ==========================================

    function categoriaSlug(categoria) {

        const valor = normalizar(categoria);

        const categorias = {
            "constitucional": "constitucional",
            "penal": "penal",
            "civil": "civil",
            "academico": "academia",
            "comercial": "comercial",
            "economia": "economia",
            "financas": "financas",
            "administracao": "administracao",
            "trabalho": "trabalho",
            "outros": "outros"
        };

        return categorias[valor] || "outros";
    }

    // ==========================================
    // ABRIR ARTIGO
    // ==========================================

    async function abrirArtigo(artigo) {

        dialogTitle.textContent = artigo.title || "Artigo UniJ";

        dialogContent.replaceChildren();

        dialogPdf.hidden = true;
        dialogPdf.removeAttribute("href");

        const texto = artigo.content || "";

        const paragrafos = texto
            .split(/\n+/)
            .map(paragrafo => paragrafo.trim())
            .filter(Boolean);

        if (paragrafos.length > 0) {

            paragrafos.forEach(textoParagrafo => {

                const p = document.createElement("p");

                p.textContent = textoParagrafo;

                dialogContent.appendChild(p);
            });

        } else {

            const p = document.createElement("p");

            p.textContent = artigo.description ||
                "Este artigo ainda não possui conteúdo disponível.";

            dialogContent.appendChild(p);
        }

        // PDF guardado no Storage privado

        if (artigo.file_path) {

            try {

                const { data, error } = await supabaseClient
                    .storage
                    .from("unij-private")
                    .createSignedUrl(artigo.file_path, 3600);

                if (error) {
                    throw error;
                }

                if (data && data.signedUrl) {

                    dialogPdf.href = data.signedUrl;
                    dialogPdf.hidden = false;
                }

            } catch (error) {

                console.error("Erro ao obter PDF:", error);
            }
        }

        if (typeof dialog.showModal === "function") {

            dialog.showModal();

        } else {

            dialog.setAttribute("open", "");
        }
    }

    // ==========================================
    // ABRIR OS SEIS ARTIGOS ANTIGOS
    // ==========================================

    document.querySelectorAll("[data-article]").forEach(button => {

        button.addEventListener("click", function () {

            const artigo = articleContent[this.dataset.article];

            if (!artigo) return;

            abrirArtigo({
                title: artigo.title,
                content: artigo.paragraphs.join("\n\n")
            });
        });
    });

    // ==========================================
    // FECHAR JANELA
    // ==========================================

    dialogClose.addEventListener("click", function () {
        dialog.close();
    });

    dialog.addEventListener("click", function (event) {

        if (event.target === dialog) {
            dialog.close();
        }
    });

    // ==========================================
    // CRIAR CARTÃO DE ARTIGO DINÂMICO
    // ==========================================

    function criarCartao(artigo) {

        const card = document.createElement("article");

        card.className = "article-card dynamic-article";

        card.dataset.category = categoriaSlug(artigo.category);

        card.dataset.search = [
            artigo.title,
            artigo.description,
            artigo.category,
            artigo.content
        ].join(" ");

        const arte = document.createElement("div");
        arte.className = "article-art art-red";

        const etiqueta = document.createElement("span");
        etiqueta.className = "art-label";
        etiqueta.textContent = (artigo.category || "Outros").toUpperCase();

        const marca = document.createElement("div");
        marca.className = "art-watermark";
        marca.textContent = "📄";

        const rodape = document.createElement("div");
        rodape.className = "art-bottom";
        rodape.textContent = "UNIJ";

        const info = document.createElement("div");
        info.className = "article-body";

        const meta = document.createElement("div");
        meta.className = "article-meta";
        meta.textContent = "ARTIGO PUBLICADO";

        const titulo = document.createElement("h3");
        titulo.textContent = artigo.title;

        const descricao = document.createElement("p");
        descricao.textContent = artigo.description ||
            "Consulte este artigo e aprofunde os seus conhecimentos.";

        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "read-more";
        botao.textContent = "Ler artigo →";

        botao.addEventListener("click", function () {
            abrirArtigo(artigo);
        });

        arte.append(etiqueta, marca, rodape);

        info.append(
            meta,
            titulo,
            descricao,
            botao
        );

        card.append(arte, info);

        return card;
    }

    // ==========================================
    // CARREGAR ARTIGOS DO SUPABASE
    // ==========================================

    async function carregarArtigos() {

        try {

            if (typeof supabaseClient === "undefined") {

                throw new Error(
                    "A ligação ao Supabase não foi inicializada. Verifique os ficheiros config.js e a ligação à Internet."
                );
            }

            const { data, error } = await supabaseClient
                .from("contents")
                .select("id, title, description, category, content, file_path, created_at")
                .eq("is_published", true)
                .order("created_at", { ascending: false });

            if (error) {
                throw error;
            }

            if (data && data.length > 0) {

                data.forEach(artigo => {

                    const cartao = criarCartao(artigo);

                    cardsContainer.appendChild(cartao);
                });
            }

            filtrarArtigos();

        } catch (error) {

            console.error(
                "Erro ao carregar artigos do Supabase:",
                error
            );

            noResults.hidden = false;

            noResults.textContent =
                "Não foi possível carregar os artigos publicados. Verifique a ligação e tente novamente.";
        }
    }

    // ==========================================
    // PESQUISA E FILTROS
    // ==========================================

    function filtrarArtigos() {

        const termo = normalizar(searchInput.value);

        const cards = cardsContainer.querySelectorAll(".article-card");

        let quantidade = 0;

        cards.forEach(card => {

            const categoria = card.dataset.category;

            const categoriaValida =
                currentFilter === "todos" ||
                categoria === currentFilter;

            const texto = normalizar(
                card.dataset.search + " " + card.innerText
            );

            const pesquisaValida = texto.includes(termo);

            const visivel = categoriaValida && pesquisaValida;

            card.hidden = !visivel;

            if (visivel) {
                quantidade++;
            }
        });

        noResults.hidden = quantidade !== 0;

        if (quantidade === 0) {

            noResults.textContent =
                "Não encontrámos artigos com esses termos. Experimente outra pesquisa.";
        }
    }

    searchInput.addEventListener("input", filtrarArtigos);

    filterButtons.forEach(button => {

        button.addEventListener("click", function () {

            const filtro = this.dataset.filter;

            currentFilter = filtro === "todos"
                ? "todos"
                : categoriaSlug(filtro);

            filterButtons.forEach(item => {

                item.classList.toggle(
                    "selected",
                    item === this
                );
            });

            filtrarArtigos();
        });
    });

    // ==========================================
    // ANO AUTOMÁTICO
    // ==========================================

    const year = document.getElementById("year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // ==========================================
    // INICIAR A PÁGINA
    // ==========================================

    await carregarArtigos();

});
