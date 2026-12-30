// ==========================================
// UNIJ — PAINEL DE ADMINISTRAÇÃO
// CURSOS, PAGAMENTOS, INSCRIÇÕES,
// MEMBROS, LIVROS E ARTIGOS
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // CONFIGURAÇÕES E ELEMENTOS
    // ==========================================

    const BUCKET = "unij-private";
    const PROOFS_BUCKET = "unij-proofs";
    const MAX_FILE_SIZE = 30 * 1024 * 1024;
    const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

    const $ = id => document.getElementById(id);

    const message = $("adminMessage");
    const adminApp = $("adminApp");
    const logoutButton = $("logoutButton");

    const bookForm = $("bookForm");
    const bookList = $("bookList");
    const saveBookButton = $("saveBookButton");

    const articleForm = $("articleForm");
    const articleList = $("articleList");
    const saveArticleButton = $("saveArticleButton");
    const cancelArticleEdit = $("cancelArticleEdit");
    const articleCurrentFile = $("articleCurrentFile");

    const courseForm = $("courseForm");
    const courseList = $("courseList");
    const saveCourseButton = $("saveCourseButton");
    const cancelCourseEdit = $("cancelCourseEdit");

    const paymentSettingsForm = $("paymentSettingsForm");
    const paymentSettingsList = $("paymentSettingsList");

    const enrollmentList = $("enrollmentList");
    const memberList = $("memberList");

    let currentUser = null;
    let editingArticle = null;
    let editingCourse = null;

    // ==========================================
    // GERADOR AUTOMÁTICO DE CAPAS PDF
    // ==========================================

    async function createBookCover(pdfFile) {

        if (!window.unijPDFJS) {
            throw new Error(
                "O PDF.js não foi carregado. Verifica o ficheiro de configuração do PDF."
            );
        }

        const pdfjs = await window.unijPDFJS;

        if (!pdfjs || typeof pdfjs.getDocument !== "function") {
            throw new Error(
                "O gerador de capas PDF não está disponível."
            );
        }

        const buffer = await pdfFile.arrayBuffer();

        const loadingTask = pdfjs.getDocument({
            data: new Uint8Array(buffer)
        });

        const pdf = await loadingTask.promise;

        try {

            // Utilizar sempre a primeira página do livro.
            const page = await pdf.getPage(1);

            const originalViewport = page.getViewport({
                scale: 1
            });

            const scale = Math.min(
                2,
                700 / originalViewport.width,
                1000 / originalViewport.height
            );

            const viewport = page.getViewport({
                scale
            });

            const canvas = document.createElement("canvas");

            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            const context = canvas.getContext("2d");

            if (!context) {
                throw new Error(
                    "Não foi possível preparar a imagem da capa."
                );
            }

            // Fundo branco para páginas transparentes.
            context.fillStyle = "#ffffff";

            context.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            await page.render({
                canvasContext: context,
                viewport
            }).promise;

            const blob = await new Promise(resolve => {
                canvas.toBlob(
                    resolve,
                    "image/jpeg",
                    0.88
                );
            });

            if (!blob) {
                throw new Error(
                    "Não foi possível gerar a capa."
                );
            }

            page.cleanup();

            return new File(
                [blob],
                "cover.jpg",
                {
                    type: "image/jpeg"
                }
            );

        } finally {
            await pdf.destroy();
        }
    }

    // ==========================================
    // ELEMENTOS AUXILIARES
    // ==========================================

    function requiredElement(id) {
        const el = $(id);

        if (!el) {
            throw new Error(
                "Elemento HTML não encontrado: #" + id
            );
        }

        return el;
    }

    // ==========================================
    // MENSAGENS
    // ==========================================

    function showMessage(text, type = "success") {
        if (!message) return;

        message.textContent = text;
        message.className = "admin-message " + type;

        message.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }

    function clearMessage() {
        if (!message) return;

        message.textContent = "";
        message.className = "admin-message";
    }

    function msg(text, type = "success") {
        showMessage(text, type);
    }

    function clearMsg() {
        clearMessage();
    }

    // ==========================================
    // CRIAÇÃO DE ELEMENTOS
    // ==========================================

    function createElement(tag, className = "", text) {
        const el = document.createElement(tag);

        if (className) {
            el.className = className;
        }

        if (text !== undefined && text !== null) {
            el.textContent = String(text);
        }

        return el;
    }

    function element(tag, className = "", text) {
        return createElement(tag, className, text);
    }

    function createButton(text, className, callback) {
        const btn = createElement(
            "button",
            className,
            text
        );

        btn.type = "button";
        btn.addEventListener("click", callback);

        return btn;
    }

    function button(text, className, callback) {
        return createButton(
            text,
            className,
            callback
        );
    }

    function setButtonLoading(
        btn,
        loading,
        loadingText,
        normalText
    ) {
        if (!btn) return;

        btn.disabled = loading;
        btn.textContent = loading
            ? loadingText
            : normalText;
    }

    // ==========================================
    // VALIDAR FICHEIROS
    // ==========================================

    function validatePDF(file) {
        if (!file) {
            return "Selecciona um ficheiro PDF.";
        }

        const isPDF =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        if (!isPDF) {
            return "Só são permitidos ficheiros PDF.";
        }

        if (file.size > MAX_FILE_SIZE) {
            return "O ficheiro não pode ultrapassar 30 MB.";
        }

        return null;
    }

    function validateImage(file) {
        if (!file) {
            return "Selecciona uma imagem.";
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            return "Só são permitidas imagens JPG, PNG ou WEBP.";
        }

        if (file.size > MAX_IMAGE_SIZE) {
            return "A imagem não pode ultrapassar 5 MB.";
        }

        return null;
    }

    function createSafeFileName(file) {
        const safeName = file.name
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9._-]/g, "_");

        return Date.now() + "-" + safeName;
    }

    // ==========================================
    // SUPABASE STORAGE
    // ==========================================

    async function upload(file, folder, contentType) {
        if (!currentUser) {
            throw new Error(
                "Sessão de administrador não encontrada."
            );
        }

        const filePath =
            folder + "/" +
            currentUser.id + "/" +
            createSafeFileName(file);

        const { error } = await supabaseClient
            .storage
            .from(BUCKET)
            .upload(filePath, file, {
                contentType: contentType || file.type,
                upsert: false
            });

        if (error) throw error;

        return filePath;
    }

    async function uploadPDF(file, folder) {
        return upload(
            file,
            folder,
            "application/pdf"
        );
    }

    async function removeStoredFile(filePath) {
        if (!filePath) return;

        const { error } = await supabaseClient
            .storage
            .from(BUCKET)
            .remove([filePath]);

        if (error) throw error;
    }

    async function removeFile(filePath) {
        return removeStoredFile(filePath);
    }

    async function signedUrl(filePath) {
        if (!filePath) {
            throw new Error(
                "Caminho do ficheiro não encontrado."
            );
        }

        const { data, error } = await supabaseClient
            .storage
            .from(BUCKET)
            .createSignedUrl(filePath, 3600);

        if (error) throw error;

        return data.signedUrl;
    }

    async function signedProofUrl(filePath) {
        if (!filePath) {
            throw new Error(
                "Caminho do comprovativo não encontrado."
            );
        }

        const { data, error } = await supabaseClient
            .storage
            .from(PROOFS_BUCKET)
            .createSignedUrl(filePath, 3600);

        if (error) throw error;

        return data.signedUrl;
    }

    // ==========================================
    // VERIFICAR ADMINISTRADOR
    // ==========================================

    async function verifyAdmin() {

        if (!window.supabaseClient) {
            showMessage(
                "Supabase não foi inicializado. Verifica o ficheiro config.js.",
                "error"
            );
            return false;
        }

        const { data, error } =
            await supabaseClient.auth.getUser();

        if (error || !data.user) {

            showMessage(
                "Sessão não encontrada. Entra novamente na UniJ.",
                "error"
            );

            setTimeout(() => {
                window.location.href = "./login.html";
            }, 1800);

            return false;
        }

        currentUser = data.user;

        const {
            data: profile,
            error: profileError
        } = await supabaseClient
            .from("profiles")
            .select("id, full_name, role")
            .eq("id", currentUser.id)
            .maybeSingle();

        if (profileError) {
            showMessage(
                "Erro ao consultar o perfil: " +
                profileError.message,
                "error"
            );
            return false;
        }

        if (!profile || profile.role !== "admin") {

            showMessage(
                "Acesso reservado aos administradores da UniJ.",
                "error"
            );

            setTimeout(() => {
                window.location.href = "./membros.html";
            }, 2000);

            return false;
        }

        adminApp.hidden = false;
        adminApp.style.display = "";

        showMessage(
            "Bem-vindo à administração, " +
            (profile.full_name || currentUser.email) +
            ".",
            "success"
        );

        return true;
    }

    // =====================================================
    // LIVROS
    // =====================================================

    async function loadBooks() {

        bookList.textContent = "A carregar livros...";

        const { data: books, error } =
            await supabaseClient
                .from("books")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

        if (error) {
            bookList.textContent =
                "Não foi possível carregar os livros.";

            msg(
                "Erro nos livros: " + error.message,
                "error"
            );

            return;
        }

        bookList.replaceChildren();

        if (!books?.length) {
            bookList.textContent =
                "Ainda não existem livros registados.";
            return;
        }

        for (const book of books) {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            // ======================================
            // APRESENTAR CAPA DO LIVRO
            // ======================================

            if (book.cover_path) {

                const coverImage = element(
                    "img",
                    "admin-book-cover"
                );

                coverImage.alt =
                    "Capa de " +
                    (book.title || "Livro");

                coverImage.loading = "lazy";

                coverImage.style.cssText = `
                    width: 100px;
                    height: 145px;
                    object-fit: contain;
                    object-position: center;
                    background: #ffffff;
                    border-radius: 6px;
                    margin: 0 12px 12px 0;
                    float: left;
                    border: 1px solid #dddddd;
                `;

                try {

                    coverImage.src =
                        await signedUrl(
                            book.cover_path
                        );

                    coverImage.onerror = () => {
                        coverImage.remove();
                    };

                    info.appendChild(coverImage);

                } catch (error) {
                    console.warn(
                        "Erro ao carregar capa:",
                        error
                    );
                }
            }

            info.append(
                element(
                    "h3",
                    "",
                    book.title || "Livro sem título"
                ),
                element(
                    "p",
                    "",
                    "Autor: " +
                    (book.author || "Não indicado")
                ),
                element(
                    "p",
                    "",
                    "Categoria: " +
                    (book.category || "Sem categoria")
                ),
                element(
                    "p",
                    "admin-status",
                    book.is_published
                        ? "Estado: Publicado"
                        : "Estado: Rascunho"
                )
            );

            actions.append(
                button(
                    book.is_published
                        ? "Retirar publicação"
                        : "Publicar",
                    "admin-button secondary",
                    () => toggleBookPublication(book)
                ),
                button(
                    "Eliminar",
                    "admin-button danger",
                    () => deleteBook(book)
                )
            );

                        item.append(info, actions);
            bookList.appendChild(item);

            // Associar as acções ao livro correcto.
            enhanceBookList(item, book);
        }
    }

    // ==========================================
    // GUARDAR LIVRO COM CAPA AUTOMÁTICA
    // ==========================================

    bookForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();
            clearMessage();

            const title =
                $("bookTitle").value.trim();

            const author =
                $("bookAuthor").value.trim();

            const description =
                $("bookDescription").value.trim();

            const category =
                $("bookCategory").value.trim();

            const file =
                $("bookFile").files[0];

            if (!title) {
                msg(
                    "Indica o título do livro.",
                    "error"
                );
                return;
            }

            const fileError =
                validatePDF(file);

            if (fileError) {
                msg(fileError, "error");
                return;
            }

            setButtonLoading(
                saveBookButton,
                true,
                "A gerar capa do livro...",
                "Guardar livro"
            );

            let uploadedPath = null;
            let uploadedCoverPath = null;
            let savedBook = false;

            try {

                // 1. Gerar automaticamente a imagem
                // da primeira página do PDF.

                const generatedCover =
                    await createBookCover(file);

                // 2. Carregar o PDF para o Storage.

                saveBookButton.textContent =
                    "A carregar livro...";

                uploadedPath =
                    await uploadPDF(
                        file,
                        "books"
                    );

                // 3. Carregar a capa JPG.

                saveBookButton.textContent =
                    "A carregar capa...";

                uploadedCoverPath =
                    await upload(
                        generatedCover,
                        "covers/books",
                        "image/jpeg"
                    );

                // 4. Guardar o livro com o PDF
                // e o caminho da capa.

                const { error } =
                    await supabaseClient
                        .from("books")
                        .insert({
                            title,
                            author: author || null,
                            description:
                                description || null,
                            category:
                                category || null,
                            file_path:
                                uploadedPath,
                            cover_path:
                                uploadedCoverPath,
                            is_published: false,
                            created_by:
                                currentUser.id
                        });

                if (error) throw error;

                savedBook = true;

                bookForm.reset();

                await loadBooks();

                msg(
                    "Livro guardado com sucesso! " +
                    "A capa foi gerada automaticamente. " +
                    "Já podes publicar o livro."
                );

            } catch (error) {

                // Se o registo não foi guardado,
                // eliminar os ficheiros carregados.

                if (!savedBook) {

                    if (uploadedPath) {
                        await removeStoredFile(
                            uploadedPath
                        ).catch(console.error);
                    }

                    if (uploadedCoverPath) {
                        await removeStoredFile(
                            uploadedCoverPath
                        ).catch(console.error);
                    }
                }

                msg(
                    "Erro ao guardar livro ou gerar capa: " +
                    error.message,
                    "error"
                );

            } finally {

                setButtonLoading(
                    saveBookButton,
                    false,
                    "A guardar...",
                    "Guardar livro"
                );
            }
        }
    );

    // ==========================================
    // PUBLICAR LIVRO
    // ==========================================

    async function toggleBookPublication(book) {

        const { error } = await supabaseClient
            .from("books")
            .update({
                is_published: !book.is_published
            })
            .eq("id", book.id);

        if (error) {
            msg(
                "Erro ao alterar publicação: " +
                error.message,
                "error"
            );
            return;
        }

        msg(
            book.is_published
                ? "Publicação do livro retirada."
                : "Livro publicado com sucesso."
        );

        await loadBooks();
    }

    // ==========================================
    // ELIMINAR LIVRO E CAPA
    // ==========================================
async function deleteBook(book) {

    if (!book?.id) {
        msg(
            "Erro: ID do livro não encontrado.",
            "error"
        );
        return;
    }

    if (!confirm(
        'Tens a certeza de que pretendes eliminar "' +
        book.title + '"?\n\n' +
        'Esta acção eliminará apenas este livro, ' +
        'o respectivo PDF e a capa.'
    )) return;

    const { data, error } = await supabaseClient
        .from("books")
        .delete()
        .eq("id", book.id)
        .select("id");

    if (error) {
        msg(
            "Erro ao eliminar livro: " +
            error.message,
            "error"
        );
        return;
    }

    if (!data || data.length === 0) {
        msg(
            "O livro não foi eliminado. " +
            "Verifica as permissões ou actualiza a página.",
            "error"
        );
        return;
    }

    const filesToRemove = [
        ...new Set(
            [book.file_path, book.cover_path]
                .filter(Boolean)
        )
    ];

    const failedFiles = [];

    for (const path of filesToRemove) {
        try {
            await removeStoredFile(path);
        } catch (error) {
            failedFiles.push(path);
            console.error(
                "Erro ao eliminar ficheiro:",
                path,
                error
            );
        }
    }

    if (failedFiles.length > 0) {

        msg(
            "O livro foi eliminado da biblioteca, " +
            "mas alguns ficheiros não foram removidos " +
            "do armazenamento.",
            "error"
        );

    } else {

        msg(
            "Livro, PDF e capa eliminados com sucesso.",
            "success"
        );
    }

    await loadBooks();
}
        // ==========================================
    // UNIJ — GESTÃO AVANÇADA DE LIVROS
    // ==========================================

    let editingBook = null;
    let bookCategories = [];

    // ==========================================
    // CRIAR BOTÕES AVANÇADOS
    // ==========================================

    function advancedBookButton(
        label,
        callback,
        className = "admin-button secondary"
    ) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = className;
        btn.textContent = label;
        btn.addEventListener("click", callback);
        return btn;
    }

    // ==========================================
    // OBTER PDF
    // ==========================================

    async function getBookPDF(book) {

        if (!book.file_path) {
            throw new Error("PDF não encontrado.");
        }

        const { data, error } =
            await supabaseClient.storage
                .from(BUCKET)
                .download(book.file_path);

        if (error) throw error;

        if (!data || !data.size) {
            throw new Error("O PDF está vazio.");
        }

        return new Blob(
            [data],
            { type: "application/pdf" }
        );
    }

    function getBookFileName(book) {

        return (
            (book.title || "Livro")
                .replace(/[\\/:*?"<>|]/g, "-")
                .trim() || "Livro"
        ) + ".pdf";
    }

    // ==========================================
    // ABRIR LIVRO
    // ==========================================

    async function openBookPDF(book) {

        // Abrir imediatamente para evitar
        // bloqueio de pop-ups no Android.

        const viewer = window.open("", "_blank");

        if (!viewer) {
            msg(
                "Permite a abertura de novas janelas.",
                "error"
            );
            return;
        }

        viewer.document.body.textContent =
            "A preparar o livro...";

        try {

            const pdf = await getBookPDF(book);
            const url = URL.createObjectURL(pdf);

            viewer.location.href = url;

            setTimeout(
                () => URL.revokeObjectURL(url),
                300000
            );

        } catch (error) {

            viewer.close();

            msg(
                "Não foi possível abrir o livro: " +
                error.message,
                "error"
            );
        }
    }

    // ==========================================
    // DESCARREGAR LIVRO
    // ==========================================

    async function downloadBookPDF(book, btn) {

        const originalText = btn.textContent;

        try {

            btn.disabled = true;
            btn.textContent = "A descarregar...";

            const pdf = await getBookPDF(book);

            const url = URL.createObjectURL(pdf);

            const link = document.createElement("a");

            link.href = url;
            link.download = getBookFileName(book);

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(
                () => URL.revokeObjectURL(url),
                60000
            );

            msg("Descarregamento solicitado.");

        } catch (error) {

            msg(
                "Erro ao descarregar livro: " +
                error.message,
                "error"
            );

        } finally {

            btn.disabled = false;
            btn.textContent = originalText;
        }
    }

    // ==========================================
    // CARREGAR CATEGORIAS
    // ==========================================

    async function loadBookCategories() {

        const { data, error } =
            await supabaseClient
                .from("book_categories")
                .select("*")
                .order("name");

        if (error) throw error;

        bookCategories = data || [];

        const datalist =
            $("unijBookCategoryList");

        datalist.replaceChildren();

        bookCategories.forEach(category => {

            const option =
                document.createElement("option");

            option.value = category.name;

            datalist.appendChild(option);
        });

        const list = $("unijCategoryManagerList");

        list.replaceChildren();

        if (!bookCategories.length) {

            list.textContent =
                "Ainda não existem filtros.";

            return;
        }

        bookCategories.forEach(category => {

            const row = document.createElement("div");

            row.className = "admin-item";

            const name = document.createElement("span");

            name.textContent = category.name;

            const actions = document.createElement("div");

            actions.className = "admin-actions";

            actions.append(
                advancedBookButton(
                    "Editar",
                    () => renameBookCategory(category)
                ),
                advancedBookButton(
                    "Eliminar",
                    () => deleteBookCategory(category),
                    "admin-button danger"
                )
            );

            row.append(name, actions);

            list.appendChild(row);
        });
    }

    // ==========================================
    // ADICIONAR CATEGORIA
    // ==========================================

    
async function addBookCategory() {

    const input = $("unijNewCategory");
    const name = input.value.trim().replace(/\s+/g, " ");

    if (!name) {
        msg("Escreve o nome da categoria.", "error");
        return;
    }

    try {

        // Confirmar a sessão autenticada.
        const {
            data: { user },
            error: authError
        } = await supabaseClient.auth.getUser();

        if (authError || !user) {
            throw new Error(
                "Sessão expirada. Entra novamente na UniJ."
            );
        }

        // Confirmar o perfil administrativo.
        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("id, role")
                .eq("id", user.id)
                .single();

        if (profileError) throw profileError;

        if (!profile || profile.role !== "admin") {
            throw new Error(
                "A tua conta não tem autorização administrativa."
            );
        }

        // Confirmar autorização através da função SQL.
        const { data: isAdmin, error: adminError } =
            await supabaseClient.rpc("is_unij_admin");

        if (adminError) throw adminError;

        if (!isAdmin) {
            throw new Error(
                "A função de segurança não reconheceu o administrador."
            );
        }

        // Procurar categoria com o mesmo nome,
        // ignorando maiúsculas e minúsculas.
        const { data: categories, error: searchError } =
            await supabaseClient
                .from("book_categories")
                .select("id, name");

        if (searchError) throw searchError;

        const exists = (categories || []).some(category =>
            category.name.trim().replace(/\s+/g, " ").toLowerCase()
            === name.toLowerCase()
        );

        if (exists) {
            msg(
                "Esta categoria já existe. Selecciona a categoria existente.",
                "error"
            );
            return;
        }

        // Criar categoria.
        const { error: insertError } =
            await supabaseClient
                .from("book_categories")
                .insert({ name });

        if (insertError) {

    if (insertError.code === "23505") {
        msg(
            "Esta categoria já existe. Selecciona a categoria existente.",
            "error"
        );
        return;
    }

    throw insertError;
}
        input.value = "";

        await loadBookCategories();

        msg("Categoria criada com sucesso.");

    } catch (error) {

        console.error(
            "Erro detalhado ao criar categoria:",
            error
        );

        msg(
            "Erro ao criar categoria: " +
            error.message,
            "error"
        );
    }
}

    // ==========================================
    // EDITAR CATEGORIA
    // ==========================================

    
async function renameBookCategory(category) {

    const newName = prompt(
        "Novo nome da categoria:",
        category.name
    );

    if (newName === null) return;

    const name = newName.trim().replace(/\s+/g, " ");

    if (!name || name === category.name) {
        return;
    }

    try {

        const { error } = await supabaseClient
            .from("book_categories")
            .update({ name })
            .eq("id", category.id);

        if (error) {

            if (error.code === "23505") {
                msg(
                    "Já existe uma categoria com esse nome.",
                    "error"
                );
                return;
            }

            throw error;
        }

        await Promise.all([
            loadBookCategories(),
            loadBooks()
        ]);

        msg("Categoria actualizada com sucesso.");

    } catch (error) {

        console.error(
            "Erro ao actualizar categoria:",
            error
        );

        msg(
            "Erro ao actualizar categoria: " +
            error.message,
            "error"
        );
    }
}


    // ==========================================
    // ELIMINAR CATEGORIA
    // ==========================================

    async function deleteBookCategory(category) {

    if (!category?.id) {
        msg(
            "Erro: ID da categoria não encontrado.",
            "error"
        );
        return;
    }

    try {

        // Verificar quantos livros utilizam
        // esta categoria.

        const {
            count,
            error: countError
        } = await supabaseClient
            .from("books")
            .select("id", {
                count: "exact",
                head: true
            })
            .eq("category", category.name);

        if (countError) {
            throw countError;
        }

        // Proteger categorias com livros.

        if (count > 0) {

            msg(
                'Não é possível eliminar o filtro "' +
                category.name + '". ' +
                'Existem ' + count +
                ' livro(s) associado(s). ' +
                'Muda primeiro a categoria desses livros.',
                "error"
            );

            return;
        }

        // Confirmar eliminação individual.

        if (!confirm(
            'Tens a certeza de que pretendes ' +
            'eliminar o filtro "' +
            category.name + '"?\n\n' +
            'Nenhum livro será eliminado.'
        )) return;

        const { data, error } =
            await supabaseClient
                .from("book_categories")
                .delete()
                .eq("id", category.id)
                .select("id");

        if (error) {
            throw error;
        }

        if (!data?.length) {

            msg(
                "A categoria não foi eliminada. " +
                "Verifica as permissões.",
                "error"
            );

            return;
        }

        await loadBookCategories();

        msg(
            "Filtro eliminado com sucesso.",
            "success"
        );

    } catch (error) {

        msg(
            "Erro ao eliminar filtro: " +
            error.message,
            "error"
        );
    }
}
    // ==========================================
    // PREPARAR EDIÇÃO DE LIVRO
    // ==========================================

    function editBookAdvanced(book) {

        editingBook = book;

        $("bookTitle").value =
            book.title || "";

        $("bookAuthor").value =
            book.author || "";

        $("bookDescription").value =
            book.description || "";

        $("bookCategory").value =
            book.category || "";

        $("bookFile").value = "";

        $("unijBookPublished").checked =
            Boolean(book.is_published);

        $("unijBookPublishedWrap").hidden = false;

        saveBookButton.textContent =
            "Guardar alterações";

        $("unijCancelBookEdit").hidden = false;

        bookForm.scrollIntoView({
            behavior: "smooth"
        });

        msg(
            "A editar: " + book.title,
            "info"
        );
    }

    function resetAdvancedBookForm() {

        editingBook = null;

        bookForm.reset();

        $("unijBookPublished").checked = false;

        $("unijBookPublishedWrap").hidden = true;

        $("unijCancelBookEdit").hidden = true;

        saveBookButton.textContent =
            "Guardar livro";
    }

    // ==========================================
    // SUBSTITUIR COMPORTAMENTO DO FORMULÁRIO
    // ==========================================

    async function saveBookAdvanced(event) {

        event.preventDefault();

        // Impedir que o antigo submit seja executado.
        event.stopImmediatePropagation();

        clearMessage();

        const title =
            $("bookTitle").value.trim();

        const author =
            $("bookAuthor").value.trim();

        const description =
            $("bookDescription").value.trim();

        const category =
            $("bookCategory").value.trim();

        const file =
            $("bookFile").files[0];

        const oldBook = editingBook;

        if (!title) {

            msg("Indica o título.", "error");
            return;
        }

        if (
            category &&
            !bookCategories.some(
                item => item.name === category
            )
        ) {

            msg(
                "Cria primeiro esta categoria na gestão de filtros.",
                "error"
            );

            return;
        }

        if (!oldBook && !file) {

            msg("Selecciona o PDF.", "error");
            return;
        }

        if (file) {

            const validation = validatePDF(file);

            if (validation) {

                msg(validation, "error");
                return;
            }
        }

        saveBookButton.disabled = true;

        let newPDF = null;
        let newCover = null;
        let databaseSaved = false;

        try {

            let filePath =
                oldBook?.file_path || null;

            let coverPath =
                oldBook?.cover_path || null;

            if (file) {

                saveBookButton.textContent =
                    "A gerar capa...";

                const cover =
                    await createBookCover(file);

                saveBookButton.textContent =
                    "A carregar PDF...";

                newPDF =
                    await uploadPDF(file, "books");

                filePath = newPDF;

                saveBookButton.textContent =
                    "A carregar capa...";

                newCover = await upload(
                    cover,
                    "covers/books",
                    "image/jpeg"
                );

                coverPath = newCover;
            }

            const payload = {
                title,
                author: author || null,
                description: description || null,
                category: category || null,
                file_path: filePath,
                cover_path: coverPath,
                is_published:
                    $("unijBookPublished").checked
            };

            let result;

            if (oldBook) {

                result = await supabaseClient
                    .from("books")
                    .update(payload)
                    .eq("id", oldBook.id);

            } else {

                result = await supabaseClient
                    .from("books")
                    .insert({
                        ...payload,
                        created_by: currentUser.id
                    });
            }

            if (result.error) throw result.error;

            databaseSaved = true;

            // Remover ficheiros antigos apenas
            // depois de guardar os novos dados.

            if (oldBook && file) {

                for (const path of [
                    oldBook.file_path,
                    oldBook.cover_path
                ].filter(Boolean)) {

                    await removeStoredFile(path)
                        .catch(console.warn);
                }
            }

            resetAdvancedBookForm();

            await loadBooks();

            msg(
                "Livro guardado com sucesso."
            );

        } catch (error) {

            if (!databaseSaved) {

                for (const path of [
                    newPDF,
                    newCover
                ].filter(Boolean)) {

                    await removeStoredFile(path)
                        .catch(console.error);
                }
            }

            msg(
                "Erro ao guardar livro: " +
                error.message,
                "error"
            );

        } finally {

            saveBookButton.disabled = false;

            saveBookButton.textContent =
                editingBook
                    ? "Guardar alterações"
                    : "Guardar livro";
        }
    }

    // Captura o evento antes do antigo formulário.

    bookForm.addEventListener(
        "submit",
        saveBookAdvanced,
        true
    );

    // ==========================================
    // ACRESCENTAR ACÇÕES A CADA LIVRO
    // ==========================================

        function enhanceBookList(item, book) {

        if (!item || !book || !book.id) {
            return;
        }

        if (item.dataset.enhanced === "true") {
            return;
        }

        const actions =
            item.querySelector(".admin-actions");

        if (!actions) {
            return;
        }

        // Identificação única pelo ID do Supabase.
        item.dataset.bookId = book.id;
        item.dataset.enhanced = "true";

        const openButton =
            advancedBookButton(
                "Abrir PDF",
                () => openBookPDF(book)
            );

        const downloadButton =
            advancedBookButton(
                "Descarregar PDF",
                () => downloadBookPDF(
                    book,
                    downloadButton
                )
            );

        const editButton =
            advancedBookButton(
                "Editar",
                () => editBookAdvanced(book)
            );

        actions.prepend(
            openButton,
            downloadButton,
            editButton
        );
    }

    
    // ==========================================
    // CRIAR INTERFACE AUTOMATICAMENTE
    // ==========================================

    function createAdvancedBookInterface() {

        // Lista de sugestões para categorias.

        // ==========================================
// UNIJ — SELECÇÃO DE CATEGORIAS EXISTENTES
// ==========================================

const originalBookCategory = $("bookCategory");

const categorySelect =
    document.createElement("select");

categorySelect.id = "unijBookCategorySelect";

categorySelect.className =
    originalBookCategory.className;

categorySelect.required = true;

categorySelect.innerHTML = `
    <option value="">
        Seleccionar categoria
    </option>
`;

// Preservar o campo original utilizado
// pelas funções de gravação existentes.

originalBookCategory.hidden = true;

originalBookCategory.required = false;

originalBookCategory.removeAttribute("list");

originalBookCategory.insertAdjacentElement(
    "afterend",
    categorySelect
);


// Lista utilizada pelo carregamento
// de categorias já existente no painel.

const datalist =
    document.createElement("datalist");

datalist.id = "unijBookCategoryList";

bookForm.appendChild(datalist);


// Actualizar a lista suspensa sempre
// que as categorias forem carregadas.

function refreshBookCategorySelect() {

    const selected =
        originalBookCategory.value ||
        categorySelect.value;

    categorySelect.innerHTML = `
        <option value="">
            Seleccionar categoria
        </option>
    `;

    Array.from(datalist.options)
        .forEach(option => {

            const name =
                (option.value || option.textContent)
                    .trim();

            if (!name) return;

            const exists =
                Array.from(categorySelect.options)
                    .some(item =>
                        item.value.toLowerCase() ===
                        name.toLowerCase()
                    );

            if (exists) return;

            const item =
                document.createElement("option");

            item.value = name;
            item.textContent = name;

            categorySelect.appendChild(item);

        });

    categorySelect.value = selected;

    if (!categorySelect.value) {
        originalBookCategory.value = "";
    }

}


// Sincronizar a selecção com o campo
// utilizado pela gravação do livro.

categorySelect.addEventListener(
    "change",
    () => {

        originalBookCategory.value =
            categorySelect.value;

    }
);

        // ==========================================
// UNIJ — SELECÇÃO DOS FILTROS DOS LIVROS
// ==========================================

const bookFilterLabel =
    document.createElement("label");

bookFilterLabel.htmlFor =
    "unijBookFilterSelect";

bookFilterLabel.textContent = "Filtro";

newBookCategoryBtn.insertAdjacentElement(
    "afterend",
    bookFilterLabel
);


const bookFilterSelect =
    document.createElement("select");

bookFilterSelect.id =
    "unijBookFilterSelect";

bookFilterSelect.className =
    categorySelect.className;

bookFilterSelect.required = true;

bookFilterSelect.innerHTML = `
    <option value="">
        Seleccionar filtro
    </option>
`;

bookFilterLabel.insertAdjacentElement(
    "afterend",
    bookFilterSelect
);


// Carregar filtros registados.

async function loadBookFilters() {

    const selected =
        bookFilterSelect.value;

    const { data, error } =
        await supabaseClient
            .from("book_filters")
            .select("id, name")
            .order("name", {
                ascending: true
            });

    if (error) {

        console.error(
            "Erro ao carregar filtros:",
            error
        );

        return;

    }

    bookFilterSelect.innerHTML = `
        <option value="">
            Seleccionar filtro
        </option>
    `;

    (data || []).forEach(filter => {

        const option =
            document.createElement("option");

        option.value = filter.id;

        option.textContent = filter.name;

        bookFilterSelect.appendChild(option);

    });

    bookFilterSelect.value = selected;

}

loadBookFilters();

// Detectar alterações na lista carregada
// pelo sistema de categorias existente.

const categoryObserver =
    new MutationObserver(
        refreshBookCategorySelect
    );

categoryObserver.observe(
    datalist,
    {
        childList: true,
        subtree: true,
        attributes: true
    }
);

refreshBookCategorySelect();

        // ==========================================
// UNIJ — CRIAR CATEGORIA APENAS SE NECESSÁRIO
// ==========================================

const newBookCategoryBtn =
    document.createElement("button");

newBookCategoryBtn.type = "button";

newBookCategoryBtn.textContent =
    "+ Nova categoria";

newBookCategoryBtn.style.marginTop = "10px";

categorySelect.insertAdjacentElement(
    "afterend",
    newBookCategoryBtn
);


newBookCategoryBtn.addEventListener(
    "click",
    async () => {

        const entered = prompt(
            "Nome da nova categoria:"
        );

        if (entered === null) return;

        const name = entered
            .trim()
            .replace(/\s+/g, " ");

        if (!name) {
            alert("Escreva o nome da categoria.");
            return;
        }

        const existing =
            Array.from(datalist.options)
                .find(option =>
                    option.value
                        .trim()
                        .toLocaleLowerCase() ===
                    name.toLocaleLowerCase()
                );

        // Se já existir, selecciona.
        // Não cria duplicados.

        if (existing) {

            originalBookCategory.value =
                existing.value;

            categorySelect.value =
                existing.value;

            alert(
                "Esta categoria já existe. " +
                "Foi seleccionada automaticamente."
            );

            return;

        }

        newBookCategoryBtn.disabled = true;

        try {

            const { error } =
                await supabaseClient
                    .from("book_categories")
                    .insert({ name });

            if (error) throw error;

            // Recarregar as categorias do painel.

            await loadBookCategories();

            originalBookCategory.value = name;

            refreshBookCategorySelect();

            categorySelect.value = name;

            alert(
                "Categoria criada e seleccionada."
            );

        } catch (error) {

            alert(
    // ==========================================
    // CRIAR INTERFACE AUTOMATICAMENTE
    // ==========================================

    function createAdvancedBookInterface() {

        // ==========================================
        // UNIJ — SELECÇÃO DE CATEGORIAS EXISTENTES
        // ==========================================

        const originalBookCategory = $("bookCategory");

        const categorySelect =
            document.createElement("select");

        categorySelect.id = "unijBookCategorySelect";

        categorySelect.className =
            originalBookCategory.className;

        categorySelect.required = true;

        categorySelect.innerHTML = `
            <option value="">
                Seleccionar categoria
            </option>
        `;

        // Preservar o campo original utilizado
        // pelas funções de gravação existentes.

        originalBookCategory.hidden = true;
        originalBookCategory.required = false;
        originalBookCategory.removeAttribute("list");

        originalBookCategory.insertAdjacentElement(
            "afterend",
            categorySelect
        );

        // Lista utilizada pelo carregamento
        // de categorias já existente no painel.

        const datalist =
            document.createElement("datalist");

        datalist.id = "unijBookCategoryList";

        bookForm.appendChild(datalist);

        // Actualizar a lista suspensa sempre
        // que as categorias forem carregadas.

        function refreshBookCategorySelect() {

            const selected =
                originalBookCategory.value ||
                categorySelect.value;

            categorySelect.innerHTML = `
                <option value="">
                    Seleccionar categoria
                </option>
            `;

            Array.from(datalist.options)
                .forEach(option => {

                    const name =
                        (option.value || option.textContent)
                            .trim();

                    if (!name) return;

                    const exists =
                        Array.from(categorySelect.options)
                            .some(item =>
                                item.value.toLowerCase() ===
                                name.toLowerCase()
                            );

                    if (exists) return;

                    const item =
                        document.createElement("option");

                    item.value = name;
                    item.textContent = name;

                    categorySelect.appendChild(item);
                });

            categorySelect.value = selected;

            if (!categorySelect.value) {
                originalBookCategory.value = "";
            }
        }

        // Sincronizar a selecção com o campo
        // utilizado pela gravação do livro.

        categorySelect.addEventListener(
            "change",
            () => {
                originalBookCategory.value =
                    categorySelect.value;
            }
        );

        // ==========================================
        // UNIJ — CRIAR CATEGORIA APENAS SE NECESSÁRIO
        // ==========================================

        const newBookCategoryBtn =
            document.createElement("button");

        newBookCategoryBtn.type = "button";
        newBookCategoryBtn.textContent = "+ Nova categoria";
        newBookCategoryBtn.style.marginTop = "10px";

        categorySelect.insertAdjacentElement(
            "afterend",
            newBookCategoryBtn
        );

        newBookCategoryBtn.addEventListener(
            "click",
            async () => {

                const entered = prompt(
                    "Nome da nova categoria:"
                );

                if (entered === null) return;

                const name = entered
                    .trim()
                    .replace(/\s+/g, " ");

                if (!name) {
                    alert("Escreva o nome da categoria.");
                    return;
                }

                const existing =
                    Array.from(datalist.options)
                        .find(option =>
                            option.value
                                .trim()
                                .toLocaleLowerCase() ===
                            name.toLocaleLowerCase()
                        );

                if (existing) {

                    originalBookCategory.value =
                        existing.value;

                    categorySelect.value =
                        existing.value;

                    alert(
                        "Esta categoria já existe. " +
                        "Foi seleccionada automaticamente."
                    );

                    return;
                }

                newBookCategoryBtn.disabled = true;

                try {

                    const { error } =
                        await supabaseClient
                            .from("book_categories")
                            .insert({ name });

                    if (error) throw error;

                    await loadBookCategories();

                    originalBookCategory.value = name;

                    refreshBookCategorySelect();

                    categorySelect.value = name;

                    alert(
                        "Categoria criada e seleccionada."
                    );

                } catch (error) {

                    alert(
                        "Erro ao criar categoria: " +
                        error.message
                    );

                } finally {

                    newBookCategoryBtn.disabled = false;
                }
            }
        );

        // ==========================================
        // UNIJ — SELECÇÃO DOS FILTROS DOS LIVROS
        // ==========================================

        const bookFilterLabel =
            document.createElement("label");

        bookFilterLabel.htmlFor = "unijBookFilterSelect";
        bookFilterLabel.textContent = "Filtro";

        newBookCategoryBtn.insertAdjacentElement(
            "afterend",
            bookFilterLabel
        );

        const bookFilterSelect =
            document.createElement("select");

        bookFilterSelect.id = "unijBookFilterSelect";
        bookFilterSelect.className = categorySelect.className;
        bookFilterSelect.required = true;
        bookFilterSelect.innerHTML = `
            <option value="">
                Seleccionar filtro
            </option>
        `;

        bookFilterLabel.insertAdjacentElement(
            "afterend",
            bookFilterSelect
        );

        // Carregar filtros registados.

        async function loadBookFilters() {

            const selected = bookFilterSelect.value;

            const { data, error } =
                await supabaseClient
                    .from("book_filters")
                    .select("id, name")
                    .order("name", {
                        ascending: true
                    });

            if (error) {
                console.error(
                    "Erro ao carregar filtros:",
                    error
                );
                return;
            }

            bookFilterSelect.innerHTML = `
                <option value="">
                    Seleccionar filtro
                </option>
            `;

            (data || []).forEach(filter => {

                const option =
                    document.createElement("option");

                option.value = filter.id;
                option.textContent = filter.name;

                bookFilterSelect.appendChild(option);
            });

            bookFilterSelect.value = selected;
        }

        loadBookFilters();

        // Detectar alterações na lista carregada
        // pelo sistema de categorias existente.

        const categoryObserver =
            new MutationObserver(
                refreshBookCategorySelect
            );

        categoryObserver.observe(
            datalist,
            {
                childList: true,
                subtree: true,
                attributes: true
            }
        );

        refreshBookCategorySelect();

        // ==========================================
        // UNIJ — CRIAR FILTRO APENAS SE NECESSÁRIO
        // ==========================================

        const newBookFilterBtn =
            document.createElement("button");

        newBookFilterBtn.type = "button";
        newBookFilterBtn.textContent = "+ Novo filtro";
        newBookFilterBtn.style.marginTop = "10px";

        bookFilterSelect.insertAdjacentElement(
            "afterend",
            newBookFilterBtn
        );

        newBookFilterBtn.addEventListener(
            "click",
            async () => {

                const entered = prompt(
                    "Nome do novo filtro:"
                );

                if (entered === null) return;

                const name = entered
                    .trim()
                    .replace(/\s+/g, " ");

                if (!name) {
                    alert("Escreva o nome do filtro.");
                    return;
                }

                const existing =
                    Array.from(bookFilterSelect.options)
                        .find(option =>
                            option.textContent
                                .trim()
                                .toLocaleLowerCase() ===
                            name.toLocaleLowerCase()
                        );

                if (existing) {

                    bookFilterSelect.value =
                        existing.value;

                    alert(
                        "Este filtro já existe. " +
                        "Foi seleccionado automaticamente."
                    );

                    return;
                }

                newBookFilterBtn.disabled = true;

                try {

                    const { data, error } =
                        await supabaseClient
                            .from("book_filters")
                            .insert({ name })
                            .select("id, name")
                            .single();

                    if (error) throw error;

                    await loadBookFilters();

                    bookFilterSelect.value = data.id;

                    alert(
                        "Filtro criado e seleccionado."
                    );

                } catch (error) {

                    alert(
                        "Erro ao criar filtro: " +
                        error.message
                    );

                } finally {

                    newBookFilterBtn.disabled = false;
                }
            }
        );

        // Opção de publicação.

        const publishedWrap =
            document.createElement("label");

        publishedWrap.id = "unijBookPublishedWrap";
        publishedWrap.style.cssText =
            "display:flex;align-items:center;" +
            "gap:8px;margin:12px 0;";

        const published =
            document.createElement("input");

        published.type = "checkbox";
        published.id = "unijBookPublished";

        publishedWrap.append(
            published,
            document.createTextNode(" Publicar livro")
        );

        publishedWrap.hidden = true;
        bookForm.appendChild(publishedWrap);
    }

    // ==========================================
    // INICIALIZAR GESTÃO AVANÇADA
    // ==========================================

    createAdvancedBookInterface();

    // Executar depois da verificação inicial
    // do administrador.

    async function initializeAdvancedBooks() {

        try {

            const { data } =
                await supabaseClient.auth.getUser();

            if (!data?.user) return;

            await loadBookCategories();

        } catch (error) {

            console.error(
                "Gestão avançada de livros:",
                error
            );
        }
    }

    initializeAdvancedBooks();

    // =====================================================
    // ARTIGOS
    // =====================================================

    async function loadArticles() {

        articleList.textContent =
            "A carregar artigos...";

        const { data: articles, error } =
            await supabaseClient
                .from("contents")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

        if (error) {
            articleList.textContent =
                "Não foi possível carregar os artigos.";

            msg(
                "Erro nos artigos: " + error.message,
                "error"
            );
            return;
        }

        articleList.replaceChildren();

        if (!articles?.length) {
            articleList.textContent =
                "Ainda não existem artigos registados.";
            return;
        }

        articles.forEach(article => {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            info.append(
                element(
                    "h3",
                    "",
                    article.title || "Artigo sem título"
                ),
                element(
                    "p",
                    "",
                    "Categoria: " +
                    (article.category || "Sem categoria")
                ),
                element(
                    "p",
                    "admin-status",
                    article.is_published
                        ? "Estado: Publicado"
                        : "Estado: Rascunho"
                ),
                element(
                    "p",
                    "admin-status",
                    article.file_path
                        ? "PDF anexado"
                        : "Sem PDF anexado"
                )
            );

            actions.append(
                button(
                    "Editar",
                    "admin-button secondary",
                    () => editArticle(article)
                ),
                button(
                    article.is_published
                        ? "Retirar publicação"
                        : "Publicar",
                    "admin-button",
                    () => toggleArticlePublication(article)
                ),
                button(
                    "Eliminar",
                    "admin-button danger",
                    () => deleteArticle(article)
                )
            );

            item.append(info, actions);
            articleList.appendChild(item);
        });
    }

    function resetArticleForm() {

        articleForm.reset();

        $("articleId").value = "";
        editingArticle = null;

        articleCurrentFile.textContent = "";
        articleCurrentFile.hidden = true;

        $("articlePreviewImage").hidden = true;
        $("articlePreviewImage")
            .removeAttribute("src");

        saveArticleButton.textContent =
            "Guardar artigo como rascunho";

        cancelArticleEdit.hidden = true;
    }

    function editArticle(article) {

        editingArticle = article;

        $("articleId").value = article.id;

        $("articleTitle").value =
            article.title || "";

        $("articleDescription").value =
            article.description || "";

        $("articleCategory").value =
            article.category || "";

        $("articleContent").value =
            article.content || "";

        $("articleImage").value = "";
        $("articleFile").value = "";

        if (article.file_path) {

            articleCurrentFile.textContent =
                "Este artigo já tem um PDF anexado. " +
                "Se seleccionares outro PDF, " +
                "o anexo anterior será substituído.";

            articleCurrentFile.hidden = false;

        } else {

            articleCurrentFile.textContent = "";
            articleCurrentFile.hidden = true;
        }

        saveArticleButton.textContent =
            "Guardar alterações";

        cancelArticleEdit.hidden = false;

        $("artigos").scrollIntoView({
            behavior: "smooth"
        });

        msg(
            "A editar: " + article.title,
            "info"
        );
    }

    cancelArticleEdit.addEventListener(
        "click",
        () => {
            resetArticleForm();
            clearMessage();
        }
    );

    articleForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();
            clearMessage();

            const title =
                $("articleTitle").value.trim();

            const description =
                $("articleDescription").value.trim();

            const category =
                $("articleCategory").value.trim();

            const content =
                $("articleContent").value.trim();

            const pdfFile =
                $("articleFile").files[0];

            const imageFile =
                $("articleImage").files[0];

            if (!title || !category || !content) {
                msg(
                    "Preenche o título, a categoria e o texto integral do artigo.",
                    "error"
                );
                return;
            }

            if (pdfFile) {
                const error = validatePDF(pdfFile);

                if (error) {
                    msg(error, "error");
                    return;
                }
            }

            if (imageFile) {
                const error =
                    validateImage(imageFile);

                if (error) {
                    msg(error, "error");
                    return;
                }
            }

            const wasEditing =
                Boolean(editingArticle);

            const oldArticle = editingArticle;

            saveArticleButton.disabled = true;
            saveArticleButton.textContent =
                "A guardar artigo...";

            let uploadedPDF = null;
            let uploadedImage = null;

            try {

                let filePath =
                    oldArticle?.file_path || null;

                let imagePath =
                    oldArticle?.image_path || null;

                if (pdfFile) {
                    uploadedPDF =
                        await uploadPDF(
                            pdfFile,
                            "articles"
                        );

                    filePath = uploadedPDF;
                }

                if (imageFile) {

                    uploadedImage = await upload(
                        imageFile,
                        "articles/images",
                        imageFile.type
                    );

                    imagePath = uploadedImage;
                }

                const articleData = {
                    title,
                    description: description || null,
                    category,
                    content,
                    file_path: filePath,
                    image_path: imagePath
                };

                let result;

                if (wasEditing) {

                    result = await supabaseClient
                        .from("contents")
                        .update(articleData)
                        .eq("id", oldArticle.id);

                } else {

                    result = await supabaseClient
                        .from("contents")
                        .insert({
                            ...articleData,
                            is_published: false,
                            created_by: currentUser.id
                        });
                }

                if (result.error) {
                    throw result.error;
                }

                if (
                    wasEditing &&
                    uploadedPDF &&
                    oldArticle.file_path
                ) {
                    await removeStoredFile(
                        oldArticle.file_path
                    ).catch(console.warn);
                }

                if (
                    wasEditing &&
                    uploadedImage &&
                    oldArticle.image_path
                ) {
                    await removeStoredFile(
                        oldArticle.image_path
                    ).catch(console.warn);
                }

                resetArticleForm();

                msg(
                    wasEditing
                        ? "Artigo actualizado com sucesso."
                        : "Artigo guardado como rascunho com sucesso."
                );

                await loadArticles();

            } catch (error) {

                if (uploadedPDF) {
                    await removeStoredFile(
                        uploadedPDF
                    ).catch(console.error);
                }

                if (uploadedImage) {
                    await removeStoredFile(
                        uploadedImage
                    ).catch(console.error);
                }

                msg(
                    "Erro ao guardar artigo: " +
                    error.message,
                    "error"
                );

            } finally {

                saveArticleButton.disabled = false;

                saveArticleButton.textContent =
                    editingArticle
                        ? "Guardar alterações"
                        : "Guardar artigo como rascunho";
            }
        }
    );

    async function toggleArticlePublication(article) {

        const { error } = await supabaseClient
            .from("contents")
            .update({
                is_published: !article.is_published
            })
            .eq("id", article.id);

        if (error) {
            msg(
                "Erro ao alterar artigo: " +
                error.message,
                "error"
            );
            return;
        }

        msg(
            article.is_published
                ? "Publicação do artigo retirada."
                : "Artigo publicado com sucesso."
        );

        await loadArticles();
    }

    async function deleteArticle(article) {

        if (!confirm(
            'Tens a certeza de que pretendes eliminar o artigo "' +
            article.title + '"?'
        )) return;

        const { error } = await supabaseClient
            .from("contents")
            .delete()
            .eq("id", article.id);

        if (error) {
            msg(
                "Erro ao eliminar artigo: " +
                error.message,
                "error"
            );
            return;
        }

        const filesToRemove = [
            article.file_path,
            article.image_path
        ].filter(Boolean);

        for (const path of filesToRemove) {
            await removeStoredFile(path)
                .catch(console.error);
        }

        msg("Artigo eliminado.");

        await loadArticles();
    }

    // Pré-visualização da imagem do artigo.

    $("articleImage").addEventListener(
        "change",
        event => {

            const file = event.target.files[0];
            const preview =
                $("articlePreviewImage");

            if (!file) {
                preview.hidden = true;
                preview.removeAttribute("src");
                return;
            }

            const error = validateImage(file);

            if (error) {
                msg(error, "error");
                event.target.value = "";
                preview.hidden = true;
                return;
            }

            preview.src =
                URL.createObjectURL(file);

            preview.hidden = false;
        }
    );

    // =====================================================
    // CURSOS
    // =====================================================

    async function loadCourses() {

        courseList.textContent =
            "A carregar cursos...";

        const { data, error } =
            await supabaseClient
                .from("courses")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

        if (error) {
            courseList.textContent = error.message;

            msg(
                "Erro ao carregar cursos: " +
                error.message,
                "error"
            );
            return;
        }

        courseList.replaceChildren();

        if (!data?.length) {
            courseList.textContent =
                "Ainda não existem cursos registados.";
            return;
        }

        for (const course of data) {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            if (course.cover_path) {

                try {

                    const img = element("img");

                    img.src =
                        await signedUrl(
                            course.cover_path
                        );

                    img.alt =
                        "Capa de " + course.title;

                    img.style.cssText =
                        "width:90px;height:110px;" +
                        "object-fit:cover;" +
                        "float:left;margin:0 12px 8px 0";

                    info.appendChild(img);

                } catch (error) {
                    console.warn(
                        "Erro ao carregar capa:",
                        error
                    );
                }
            }

            info.append(
                element("h3", "", course.title),
                element(
                    "p",
                    "",
                    course.description || "Sem descrição"
                ),
                element(
                    "p",
                    "",
                    "Preço: " +
                    (course.price ?? 0) +
                    " " +
                    (course.currency || "AOA")
                ),
                element(
                    "p",
                    "",
                    "Duração: " +
                    (course.duration || "Não definida")
                ),
                element(
                    "p",
                    "admin-status",
                    course.is_published
                        ? "Publicado"
                        : "Rascunho"
                )
            );

            actions.append(
                button(
                    "Editar",
                    "admin-button secondary",
                    () => editCourse(course)
                ),
                button(
                    course.is_published
                        ? "Retirar publicação"
                        : "Publicar",
                    "admin-button",
                    () => toggleCourse(course)
                ),
                button(
                    "Eliminar",
                    "admin-button danger",
                    () => deleteCourse(course)
                )
            );

            item.append(info, actions);
            courseList.appendChild(item);
        }
    }

    function editCourse(course) {

        editingCourse = course;

        $("courseId").value = course.id;

        $("courseTitle").value =
            course.title || "";

        $("courseDescription").value =
            course.description || "";

        $("courseSyllabus").value =
            course.syllabus || "";

        $("courseDuration").value =
            course.duration || "";

        $("coursePrice").value =
            course.price ?? "";

        $("courseCover").value = "";

        saveCourseButton.textContent =
            "Guardar alterações";

        cancelCourseEdit.hidden = false;

        $("cursos").scrollIntoView({
            behavior: "smooth"
        });
    }

    function resetCourseForm() {

        courseForm.reset();

        $("courseId").value = "";
        editingCourse = null;

        saveCourseButton.textContent =
            "Guardar curso";

        cancelCourseEdit.hidden = true;
    }

    cancelCourseEdit.addEventListener(
        "click",
        () => {
            resetCourseForm();
            clearMessage();
        }
    );

    courseForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();
            clearMessage();

            const title =
                $("courseTitle").value.trim();

            const description =
                $("courseDescription").value.trim();

            const syllabus =
                $("courseSyllabus").value.trim();

            const duration =
                $("courseDuration").value.trim();

            const price = Number(
                $("coursePrice").value
            );

            const cover =
                $("courseCover").files[0];

            if (
                !title ||
                !Number.isFinite(price) ||
                price < 0
            ) {
                msg(
                    "Verifica o título e o preço do curso.",
                    "error"
                );
                return;
            }

            if (cover) {
                const imageError =
                    validateImage(cover);

                if (imageError) {
                    msg(imageError, "error");
                    return;
                }
            }

            const wasEditing =
                Boolean(editingCourse);

            const oldCourse = editingCourse;

            saveCourseButton.disabled = true;
            saveCourseButton.textContent =
                "A guardar curso...";

            let newCoverPath = null;

            try {

                let coverPath =
                    oldCourse?.cover_path || null;

                if (cover) {

                    newCoverPath = await upload(
                        cover,
                        "covers/courses",
                        cover.type
                    );

                    coverPath = newCoverPath;
                }

                const payload = {
                    title,
                    description: description || null,
                    syllabus: syllabus || null,
                    duration: duration || null,
                    price,
                    currency: "AOA",
                    cover_path: coverPath
                };

                let result;

                if (wasEditing) {

                    result = await supabaseClient
                        .from("courses")
                        .update(payload)
                        .eq("id", oldCourse.id);

                } else {

                    result = await supabaseClient
                        .from("courses")
                        .insert({
                            ...payload,
                            is_published: false,
                            created_by: currentUser.id
                        });
                }

                if (result.error) {
                    throw result.error;
                }

                if (
                    newCoverPath &&
                    oldCourse?.cover_path
                ) {
                    await removeStoredFile(
                        oldCourse.cover_path
                    ).catch(console.warn);
                }

                resetCourseForm();

                msg("Curso guardado com sucesso.");

                await loadCourses();

            } catch (error) {

                if (newCoverPath) {
                    await removeStoredFile(
                        newCoverPath
                    ).catch(console.error);
                }

                msg(
                    "Erro ao guardar curso: " +
                    error.message,
                    "error"
                );

            } finally {

                saveCourseButton.disabled = false;

                saveCourseButton.textContent =
                    editingCourse
                        ? "Guardar alterações"
                        : "Guardar curso";
            }
        }
    );

    async function toggleCourse(course) {

        const { error } = await supabaseClient
            .from("courses")
            .update({
                is_published: !course.is_published
            })
            .eq("id", course.id);

        if (error) {
            msg(
                "Erro ao publicar curso: " +
                error.message,
                "error"
            );
            return;
        }

        msg(
            course.is_published
                ? "Publicação do curso retirada."
                : "Curso publicado."
        );

        await loadCourses();
    }

    async function deleteCourse(course) {

        if (!confirm(
            'Eliminar "' + course.title +
            '"? Esta operação poderá ser impedida se existirem inscrições associadas.'
        )) return;

        const { error } = await supabaseClient
            .from("courses")
            .delete()
            .eq("id", course.id);

        if (error) {
            msg(
                "Erro ao eliminar curso: " +
                error.message,
                "error"
            );
            return;
        }

        if (course.cover_path) {
            await removeStoredFile(
                course.cover_path
            ).catch(console.warn);
        }

        msg("Curso eliminado.");

        await loadCourses();
    }

    // =====================================================
    // MÉTODOS DE PAGAMENTO
    // =====================================================

    async function loadPaymentSettings() {

        paymentSettingsList.textContent =
            "A carregar métodos...";

        const { data, error } =
            await supabaseClient
                .from("payment_settings")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

        if (error) {
            paymentSettingsList.textContent =
                error.message;

            msg(
                "Erro nos métodos de pagamento: " +
                error.message,
                "error"
            );
            return;
        }

        paymentSettingsList.replaceChildren();

        if (!data?.length) {
            paymentSettingsList.textContent =
                "Nenhum método configurado.";
            return;
        }

        data.forEach(payment => {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            info.append(
                element(
                    "h3",
                    "",
                    payment.provider || payment.method
                ),
                element(
                    "p",
                    "",
                    "Método: " + payment.method
                ),
                element(
                    "p",
                    "",
                    "Titular: " +
                    (payment.account_holder || "Não indicado")
                ),
                element(
                    "p",
                    "",
                    "IBAN: " +
                    (payment.iban || "Não indicado")
                ),
                element(
                    "p",
                    "",
                    "Conta: " +
                    (payment.account_number || "Não indicado")
                ),
                element(
                    "p",
                    "",
                    "Telefone: " +
                    (payment.phone_number || "Não indicado")
                ),
                element(
                    "p",
                    "admin-status",
                    payment.is_active
                        ? "Método activo"
                        : "Método desactivado"
                )
            );

            actions.append(
                button(
                    "Editar",
                    "admin-button secondary",
                    () => editPaymentSetting(payment)
                ),
                button(
                    payment.is_active
                        ? "Desactivar"
                        : "Activar",
                    "admin-button",
                    () => togglePaymentSetting(payment)
                )
            );

            item.append(info, actions);
            paymentSettingsList.appendChild(item);
        });
    }

    function editPaymentSetting(payment) {

        $("paymentMethod").value =
            payment.method || "";

        $("paymentProvider").value =
            payment.provider || "";

        $("paymentHolder").value =
            payment.account_holder || "";

        $("paymentIBAN").value =
            payment.iban || "";

        $("paymentAccount").value =
            payment.account_number || "";

        $("paymentPhone").value =
            payment.phone_number || "";

        $("paymentInstructions").value =
            payment.instructions || "";

        $("paymentActive").checked =
            Boolean(payment.is_active);

        paymentSettingsForm.dataset.editing =
            payment.id;

        $("savePaymentButton").textContent =
            "Guardar alterações";

        $("pagamentos").scrollIntoView({
            behavior: "smooth"
        });
    }

    paymentSettingsForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();
            clearMessage();

            const id =
                paymentSettingsForm.dataset.editing;

            const payload = {
                method:
                    $("paymentMethod").value.trim(),
                provider:
                    $("paymentProvider").value.trim(),
                account_holder:
                    $("paymentHolder").value.trim() || null,
                iban:
                    $("paymentIBAN").value.trim() || null,
                account_number:
                    $("paymentAccount").value.trim() || null,
                phone_number:
                    $("paymentPhone").value.trim() || null,
                instructions:
                    $("paymentInstructions").value.trim() || null,
                is_active:
                    $("paymentActive").checked
            };

            if (!payload.method || !payload.provider) {
                msg(
                    "Indica o método e o provedor de pagamento.",
                    "error"
                );
                return;
            }

            $("savePaymentButton").disabled = true;

            try {

                const result = id
                    ? await supabaseClient
                        .from("payment_settings")
                        .update(payload)
                        .eq("id", id)
                    : await supabaseClient
                        .from("payment_settings")
                        .insert(payload);

                if (result.error) {
                    throw result.error;
                }

                paymentSettingsForm.reset();

                delete paymentSettingsForm.dataset.editing;

                $("savePaymentButton").textContent =
                    "Guardar método";

                msg(
                    "Método de pagamento guardado."
                );

                await loadPaymentSettings();

            } catch (error) {

                msg(
                    "Erro ao guardar método: " +
                    error.message,
                    "error"
                );

            } finally {
                $("savePaymentButton").disabled = false;
            }
        }
    );

    async function togglePaymentSetting(payment) {

        const { error } = await supabaseClient
            .from("payment_settings")
            .update({
                is_active: !payment.is_active
            })
            .eq("id", payment.id);

        if (error) {
            msg(
                "Erro ao alterar método: " +
                error.message,
                "error"
            );
            return;
        }

        msg("Estado do método actualizado.");

        await loadPaymentSettings();
    }

    // =====================================================
    // INSCRIÇÕES E PAGAMENTOS
    // =====================================================

    async function loadEnrollments() {

        enrollmentList.textContent =
            "A carregar inscrições...";

        const [
            enrollmentResult,
            courseResult,
            paymentResult,
            profileResult,
            settingsResult
        ] = await Promise.all([

            supabaseClient
                .from("enrollments")
                .select("*")
                .order("created_at", {
                    ascending: false
                }),

            supabaseClient
                .from("courses")
                .select("id,title"),

            supabaseClient
                .from("payments")
                .select("*")
                .order("created_at", {
                    ascending: false
                }),

            supabaseClient
                .from("profiles")
                .select("id,full_name"),

            supabaseClient
                .from("payment_settings")
                .select("id,provider,method")
        ]);

        const results = [
            enrollmentResult,
            courseResult,
            paymentResult,
            profileResult,
            settingsResult
        ];

        const failed = results.find(
            result => result.error
        );

        if (failed) {

            enrollmentList.textContent =
                failed.error.message;

            msg(
                "Erro ao carregar inscrições e pagamentos: " +
                failed.error.message,
                "error"
            );

            return;
        }

        const courses = new Map(
            (courseResult.data || []).map(
                course => [
                    course.id,
                    course.title
                ]
            )
        );

        const profiles = new Map(
            (profileResult.data || []).map(
                profile => [
                    profile.id,
                    profile.full_name
                ]
            )
        );

        const settings = new Map(
            (settingsResult.data || []).map(
                setting => [
                    setting.id,
                    setting.provider || setting.method
                ]
            )
        );

        const payments =
            paymentResult.data || [];

        enrollmentList.replaceChildren();

        if (!enrollmentResult.data?.length) {
            enrollmentList.textContent =
                "Ainda não existem inscrições.";
            return;
        }

        for (
            const enrollment of enrollmentResult.data
        ) {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            const enrollmentPayments =
                payments.filter(
                    payment =>
                        payment.enrollment_id ===
                        enrollment.id
                );

            const memberName =
                profiles.get(enrollment.user_id) ||
                enrollment.user_id;

            info.append(
                element(
                    "h3",
                    "",
                    courses.get(enrollment.course_id) ||
                    "Curso"
                ),
                element(
                    "p",
                    "",
                    "Estudante: " + memberName
                ),
                element(
                    "p",
                    "",
                    "Estado da inscrição: " +
                    enrollment.status
                )
            );

            if (!enrollmentPayments.length) {
                info.append(
                    element(
                        "p",
                        "",
                        "Sem pagamento registado."
                    )
                );
            }

            for (
                const payment of enrollmentPayments
            ) {

                const paymentInfo = element(
                    "div",
                    "admin-payment-history"
                );

                const provider =
                    settings.get(
                        payment.payment_setting_id
                    ) ||
                    payment.method ||
                    "Não indicado";

                paymentInfo.append(
                    element(
                        "h4",
                        "",
                        "Pagamento: " + payment.status
                    ),
                    element(
                        "p",
                        "",
                        "Valor: " +
                        (payment.amount ?? "Não indicado") +
                        " Kz"
                    ),
                    element(
                        "p",
                        "",
                        "Método: " + provider
                    ),
                    element(
                        "p",
                        "",
                        "Data: " +
                        new Date(
                            payment.created_at
                        ).toLocaleString("pt-PT")
                    )
                );

                if (payment.admin_note) {
                    paymentInfo.append(
                        element(
                            "p",
                            "",
                            "Observação do administrador: " +
                            payment.admin_note
                        )
                    );
                }

                if (payment.proof_path) {

                    const proofButton = button(
                        "Ver comprovativo",
                        "admin-button secondary",
                        async () => {

                            try {

                                const url =
                                    await signedProofUrl(
                                        payment.proof_path
                                    );

                                window.open(
                                    url,
                                    "_blank",
                                    "noopener,noreferrer"
                                );

                            } catch (error) {

                                msg(
                                    "Erro ao abrir comprovativo: " +
                                    error.message,
                                    "error"
                                );
                            }
                        }
                    );

                    paymentInfo.appendChild(
                        proofButton
                    );
                }

                if (payment.status === "pending") {

                    paymentInfo.append(
                        button(
                            "Aprovar pagamento",
                            "admin-button",
                            () => approvePayment(
                                payment,
                                enrollment
                            )
                        ),
                        button(
                            "Rejeitar pagamento",
                            "admin-button danger",
                            () => rejectPayment(payment)
                        )
                    );
                }

                info.appendChild(paymentInfo);
            }

            item.append(info, actions);
            enrollmentList.appendChild(item);
        }
    }

    // ==========================================
    // APROVAR PAGAMENTO
    // ==========================================

    async function approvePayment(
        payment,
        enrollment
    ) {

        if (!confirm(
            "Confirmas que recebeste este pagamento?"
        )) return;

        try {

            const { error } =
                await supabaseClient.rpc(
                    "approve_unij_payment",
                    {
                        p_payment_id: payment.id
                    }
                );

            if (error) throw error;

            msg(
                "Pagamento aprovado e acesso ao curso concedido."
            );

            await Promise.all([
                loadEnrollments(),
                loadMembers()
            ]);

        } catch (error) {

            msg(
                "Não foi possível aprovar o pagamento: " +
                error.message,
                "error"
            );
        }
    }

    // ==========================================
    // REJEITAR PAGAMENTO
    // ==========================================

    async function rejectPayment(payment) {

        const note = prompt(
            "Indica o motivo da rejeição:"
        );

        if (note === null) return;

        try {

            const { error } =
                await supabaseClient.rpc(
                    "reject_unij_payment",
                    {
                        p_payment_id: payment.id,
                        p_admin_note:
                            note.trim() ||
                            "Comprovativo rejeitado."
                    }
                );

            if (error) throw error;

            msg(
                "Pagamento rejeitado. A inscrição foi actualizada."
            );

            await Promise.all([
                loadEnrollments(),
                loadMembers()
            ]);

        } catch (error) {

            msg(
                "Erro ao rejeitar pagamento: " +
                error.message,
                "error"
            );
        }
    }

    // =====================================================
    // MEMBROS E ACESSOS
    // =====================================================

    async function loadMembers() {

        memberList.textContent =
            "A carregar membros...";

        const [
            membersResult,
            accessResult,
            coursesResult
        ] = await Promise.all([

            supabaseClient
                .from("profiles")
                .select("id,full_name,role")
                .order("full_name"),

            supabaseClient
                .from("course_access")
                .select("*"),

            supabaseClient
                .from("courses")
                .select("id,title")
        ]);

        if (membersResult.error) {

            memberList.textContent =
                membersResult.error.message;

            msg(
                "Erro ao carregar membros: " +
                membersResult.error.message,
                "error"
            );

            return;
        }

        if (
            accessResult.error ||
            coursesResult.error
        ) {

            const error =
                accessResult.error ||
                coursesResult.error;

            memberList.textContent = error.message;

            msg(
                "Erro ao consultar acessos: " +
                error.message,
                "error"
            );

            return;
        }

        const courseMap = new Map(
            (coursesResult.data || []).map(
                course => [
                    course.id,
                    course.title
                ]
            )
        );

        memberList.replaceChildren();

        const members =
            (membersResult.data || []).filter(
                member => member.role !== "admin"
            );

        if (!members.length) {
            memberList.textContent =
                "Ainda não existem membros registados.";
            return;
        }

        for (const member of members) {

            const item = element(
                "article",
                "admin-item"
            );

            const info = element("div");

            const actions = element(
                "div",
                "admin-actions"
            );

            const memberAccess =
                (accessResult.data || []).filter(
                    access =>
                        access.user_id === member.id
                );

            info.append(
                element(
                    "h3",
                    "",
                    member.full_name || "Membro"
                ),
                element(
                    "p",
                    "",
                    "ID: " + member.id
                ),
                element(
                    "p",
                    "",
                    "Cursos com acesso: " +
                    memberAccess.length
                )
            );

            for (const access of memberAccess) {

                info.append(
                    element(
                        "p",
                        "admin-status",
                        courseMap.get(access.course_id) ||
                        "Curso"
                    )
                );

                actions.append(
                    button(
                        "Revogar acesso",
                        "admin-button danger",
                        async () => {

                            if (!confirm(
                                "Revogar o acesso deste membro ao curso?"
                            )) return;

                            const { error } =
                                await supabaseClient
                                    .from("course_access")
                                    .delete()
                                    .eq("id", access.id);

                            if (error) {
                                msg(
                                    "Erro ao revogar acesso: " +
                                    error.message,
                                    "error"
                                );
                                return;
                            }

                            msg("Acesso revogado.");

                            await loadMembers();
                        }
                    )
                );
            }

            item.append(info, actions);
            memberList.appendChild(item);
        }
    }

    // =====================================================
    // TERMINAR SESSÃO
    // =====================================================

    logoutButton.addEventListener(
        "click",
        async () => {

            logoutButton.disabled = true;

            const { error } =
                await supabaseClient.auth.signOut();

            if (error) {

                showMessage(
                    "Não foi possível terminar a sessão: " +
                    error.message,
                    "error"
                );

                logoutButton.disabled = false;
                return;
            }

            window.location.href = "./login.html";
        }
    );

    // =====================================================
    // INICIALIZAR PAINEL
    // =====================================================

    async function startAdminPanel() {

        try {

            const authorized =
                await verifyAdmin();

            if (!authorized) return;

            await Promise.all([
                loadBooks(),
                loadArticles(),
                loadCourses(),
                loadPaymentSettings(),
                loadEnrollments(),
                loadMembers()
            ]);

        } catch (error) {

            console.error(
                "Erro ao iniciar painel:",
                error
            );

            showMessage(
                "Ocorreu um erro ao iniciar o painel: " +
                error.message,
                "error"
            );
        }
    }

    startAdminPanel();

});
