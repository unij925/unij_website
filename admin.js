
// ==========================================
// UNIJ - PAINEL DE ADMINISTRAÇÃO
// LIVROS E ARTIGOS
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

  const message = document.getElementById("adminMessage");
  const adminApp = document.getElementById("adminApp");
  const logoutButton = document.getElementById("logoutButton");

  const bookForm = document.getElementById("bookForm");
  const bookList = document.getElementById("bookList");
  const saveBookButton = document.getElementById("saveBookButton");

  const articleForm = document.getElementById("articleForm");
  const articleList = document.getElementById("articleList");
  const saveArticleButton = document.getElementById("saveArticleButton");
  const cancelArticleEdit = document.getElementById("cancelArticleEdit");
  const articleCurrentFile = document.getElementById("articleCurrentFile");

  let currentUser = null;
  let editingArticle = null;

  const BUCKET = "unij-private";
  const MAX_FILE_SIZE = 30 * 1024 * 1024;

  // ==========================================
  // MENSAGENS
  // ==========================================

  function showMessage(text, type = "success") {
    message.textContent = text;
    message.className = "admin-message " + type;
    message.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clearMessage() {
    message.textContent = "";
    message.className = "admin-message";
  }

  // ==========================================
  // VERIFICAR ADMINISTRADOR
  // ==========================================

  async function verifyAdmin() {

    const { data, error } = await supabaseClient.auth.getUser();

    if (error || !data.user) {
      showMessage("Sessão não encontrada. Entra novamente na UniJ.", "error");
      setTimeout(() => {
        window.location.href = "./login.html";
      }, 1800);
      return false;
    }

    currentUser = data.user;

    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (profileError) {
      showMessage(
        "Erro ao consultar o perfil: " + profileError.message,
        "error"
      );
      return false;
    }

    if (!profile || profile.role !== "admin") {
      showMessage("Acesso reservado aos administradores da UniJ.", "error");

      setTimeout(() => {
        window.location.href = "./membros.html";
      }, 2000);

      return false;
    }

    adminApp.hidden = false;

    showMessage(
      "Bem-vindo à administração, " +
      (profile.full_name || currentUser.email) + ".",
      "success"
    );

    return true;
  }

  // ==========================================
  // FUNÇÕES AUXILIARES
  // ==========================================

  function validatePDF(file) {

    if (!file) return "Selecciona um ficheiro PDF.";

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

  function createSafeFileName(file) {

    const safeName = file.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");

    return Date.now() + "-" + safeName;
  }

  async function uploadPDF(file, folder) {

    const filePath =
      folder + "/" + currentUser.id + "/" + createSafeFileName(file);

    const { error } = await supabaseClient
      .storage
      .from(BUCKET)
      .upload(filePath, file, {
        contentType: "application/pdf",
        upsert: false
      });

    if (error) throw error;

    return filePath;
  }

  async function removeStoredFile(filePath) {

    if (!filePath) return;

    const { error } = await supabaseClient
      .storage
      .from(BUCKET)
      .remove([filePath]);

    if (error) throw error;
  }

  function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function createButton(text, className, callback) {

    const button = createElement("button", className, text);
    button.type = "button";
    button.addEventListener("click", callback);

    return button;
  }

  // ==========================================
  // LIVROS: CARREGAR
  // ==========================================

  async function loadBooks() {

    bookList.textContent = "A carregar livros...";

    const { data: books, error } = await supabaseClient
      .from("books")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      bookList.textContent = "Não foi possível carregar os livros.";
      showMessage("Erro nos livros: " + error.message, "error");
      return;
    }

    bookList.replaceChildren();

    if (!books || books.length === 0) {
      bookList.textContent = "Ainda não existem livros registados.";
      return;
    }

    books.forEach((book) => {

      const item = createElement("article", "admin-item");
      const information = document.createElement("div");

      const title = createElement("h3", "", book.title);
      const category = createElement("p", "", "Categoria: " + book.category);

      const status = createElement(
        "p",
        "admin-status",
        book.is_published ? "Estado: Publicado" : "Estado: Rascunho"
      );

      const actions = createElement("div", "admin-actions");

      const publishButton = createButton(
        book.is_published ? "Retirar publicação" : "Publicar",
        "admin-button secondary",
        () => toggleBookPublication(book)
      );

      const deleteButton = createButton(
        "Eliminar",
        "admin-button danger",
        () => deleteBook(book)
      );

      information.append(title, category, status);
      actions.append(publishButton, deleteButton);
      item.append(information, actions);

      bookList.appendChild(item);
    });
  }

  // ==========================================
  // LIVROS: ADICIONAR
  // ==========================================

  bookForm.addEventListener("submit", async (event) => {

    event.preventDefault();
    clearMessage();

    const title = document.getElementById("bookTitle").value.trim();
    const author = document.getElementById("bookAuthor").value.trim();
    const description = document.getElementById("bookDescription").value.trim();
    const category = document.getElementById("bookCategory").value;
    const file = document.getElementById("bookFile").files[0];

    const fileError = validatePDF(file);

    if (fileError) {
      showMessage(fileError, "error");
      return;
    }

    saveBookButton.disabled = true;
    saveBookButton.textContent = "A carregar livro...";

    let uploadedPath = null;

    try {

      uploadedPath = await uploadPDF(file, "books");

      const { error } = await supabaseClient
        .from("books")
        .insert({
          title,
          author,
          description,
          category,
          file_path: uploadedPath,
          is_published: false,
          created_by: currentUser.id
        });

      if (error) throw error;

      showMessage(
        "Livro guardado com sucesso. Já podes publicá-lo na lista."
      );

      bookForm.reset();
      await loadBooks();

    } catch (error) {

      if (uploadedPath) {
        try {
          await removeStoredFile(uploadedPath);
        } catch (cleanupError) {
          console.error("Erro ao limpar ficheiro:", cleanupError);
        }
      }

      showMessage("Erro ao guardar livro: " + error.message, "error");

    } finally {

      saveBookButton.disabled = false;
      saveBookButton.textContent = "Carregar e guardar livro";
    }
  });

  // ==========================================
  // LIVROS: PUBLICAR
  // ==========================================

  async function toggleBookPublication(book) {

    const newStatus = !book.is_published;

    const { error } = await supabaseClient
      .from("books")
      .update({ is_published: newStatus })
      .eq("id", book.id);

    if (error) {
      showMessage("Erro ao alterar publicação: " + error.message, "error");
      return;
    }

    showMessage(
      newStatus
        ? "Livro publicado com sucesso."
        : "Publicação do livro retirada."
    );

    await loadBooks();
  }

  // ==========================================
  // LIVROS: ELIMINAR
  // ==========================================

  async function deleteBook(book) {

    const confirmation = confirm(
      'Tens a certeza de que pretendes eliminar "' + book.title + '"?'
    );

    if (!confirmation) return;

    const { error: deleteError } = await supabaseClient
      .from("books")
      .delete()
      .eq("id", book.id);

    if (deleteError) {
      showMessage("Erro ao eliminar livro: " + deleteError.message, "error");
      return;
    }

    try {

      await removeStoredFile(book.file_path);

      showMessage("Livro e ficheiro eliminados com sucesso.");

    } catch (error) {

      showMessage(
        "O registo foi eliminado, mas o PDF permaneceu no armazenamento: " +
        error.message,
        "error"
      );
    }

    await loadBooks();
  }

  // ==========================================
  // ARTIGOS: CARREGAR
  // ==========================================

  async function loadArticles() {

    articleList.textContent = "A carregar artigos...";

    const { data: articles, error } = await supabaseClient
      .from("contents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      articleList.textContent = "Não foi possível carregar os artigos.";
      showMessage("Erro nos artigos: " + error.message, "error");
      return;
    }

    articleList.replaceChildren();

    if (!articles || articles.length === 0) {
      articleList.textContent = "Ainda não existem artigos registados.";
      return;
    }

    articles.forEach((article) => {

      const item = createElement("article", "admin-item");
      const information = document.createElement("div");

      const title = createElement("h3", "", article.title);

      const category = createElement(
        "p",
        "",
        "Categoria: " + (article.category || "Sem categoria")
      );

      const status = createElement(
        "p",
        "admin-status",
        article.is_published ? "Estado: Publicado" : "Estado: Rascunho"
      );

      const attachment = createElement(
        "p",
        "admin-status",
        article.file_path ? "PDF anexado" : "Sem PDF anexado"
      );

      const actions = createElement("div", "admin-actions");

      const editButton = createButton(
        "Editar",
        "admin-button secondary",
        () => editArticle(article)
      );

      const publishButton = createButton(
        article.is_published ? "Retirar publicação" : "Publicar",
        "admin-button",
        () => toggleArticlePublication(article)
      );

      const deleteButton = createButton(
        "Eliminar",
        "admin-button danger",
        () => deleteArticle(article)
      );

      information.append(title, category, status, attachment);
      actions.append(editButton, publishButton, deleteButton);
      item.append(information, actions);

      articleList.appendChild(item);
    });
  }

  // ==========================================
  // ARTIGOS: LIMPAR FORMULÁRIO
  // ==========================================

  function resetArticleForm() {

    articleForm.reset();
    document.getElementById("articleId").value = "";

    editingArticle = null;

    articleCurrentFile.textContent = "";
    articleCurrentFile.hidden = true;

    saveArticleButton.textContent = "Guardar artigo como rascunho";
    cancelArticleEdit.hidden = true;
  }

  // ==========================================
  // ARTIGOS: EDITAR
  // ==========================================

  function editArticle(article) {

    editingArticle = article;

    document.getElementById("articleId").value = article.id;
    document.getElementById("articleTitle").value = article.title || "";
    document.getElementById("articleDescription").value =
      article.description || "";
    document.getElementById("articleCategory").value =
      article.category || "";
    document.getElementById("articleContent").value =
      article.content || "";

    if (article.file_path) {

      articleCurrentFile.textContent =
        "Este artigo já tem um PDF anexado. Se seleccionares outro PDF, o anexo anterior será substituído.";

      articleCurrentFile.hidden = false;

    } else {

      articleCurrentFile.textContent = "";
      articleCurrentFile.hidden = true;
    }

    saveArticleButton.textContent = "Guardar alterações";
    cancelArticleEdit.hidden = false;

    document.getElementById("artigos").scrollIntoView({
      behavior: "smooth"
    });

    showMessage("A editar: " + article.title, "info");
  }

  cancelArticleEdit.addEventListener("click", () => {

    resetArticleForm();
    clearMessage();

  });

  // ==========================================
  // ARTIGOS: CRIAR E ACTUALIZAR
  // ==========================================

  articleForm.addEventListener("submit", async (event) => {

    event.preventDefault();
    clearMessage();

    const title = document.getElementById("articleTitle").value.trim();
    const description = document.getElementById("articleDescription").value.trim();
    const category = document.getElementById("articleCategory").value;
    const content = document.getElementById("articleContent").value.trim();
    const file = document.getElementById("articleFile").files[0];

    if (!title || !category || !content) {
      showMessage(
        "Preenche o título, a categoria e o texto integral do artigo.",
        "error"
      );
      return;
    }

    if (file) {

      const fileError = validatePDF(file);

      if (fileError) {
        showMessage(fileError, "error");
        return;
      }
    }

    saveArticleButton.disabled = true;
    saveArticleButton.textContent = "A guardar artigo...";

    let uploadedPath = null;

    try {

      let filePath = editingArticle
        ? editingArticle.file_path
        : null;

      // ENVIAR NOVO PDF, SE EXISTIR

      if (file) {

        uploadedPath = await uploadPDF(file, "articles");
        filePath = uploadedPath;
      }

      const articleData = {
        title,
        description: description || null,
        category,
        content,
        file_path: filePath,
        created_by: currentUser.id
      };

      let result;

      if (editingArticle) {

        result = await supabaseClient
          .from("contents")
          .update(articleData)
          .eq("id", editingArticle.id);

      } else {

        result = await supabaseClient
          .from("contents")
          .insert({
            ...articleData,
            is_published: false
          });
      }

      if (result.error) throw result.error;

      // REMOVER PDF ANTIGO APENAS DEPOIS DA ACTUALIZAÇÃO

      if (
        editingArticle &&
        uploadedPath &&
        editingArticle.file_path
      ) {

        try {
          await removeStoredFile(editingArticle.file_path);
        } catch (cleanupError) {
          console.error("Não foi possível remover o PDF anterior:", cleanupError);
        }
      }

      showMessage(
        editingArticle
          ? "Artigo actualizado com sucesso."
          : "Artigo guardado como rascunho com sucesso."
      );

      resetArticleForm();
      await loadArticles();

    } catch (error) {

      if (uploadedPath) {

        try {
          await removeStoredFile(uploadedPath);
        } catch (cleanupError) {
          console.error("Erro ao limpar PDF:", cleanupError);
        }
      }

      showMessage("Erro ao guardar artigo: " + error.message, "error");

    } finally {

      saveArticleButton.disabled = false;

      if (editingArticle) {
        saveArticleButton.textContent = "Guardar alterações";
      } else {
        saveArticleButton.textContent = "Guardar artigo como rascunho";
      }
    }
  });

  // ==========================================
  // ARTIGOS: PUBLICAR
  // ==========================================

  async function toggleArticlePublication(article) {

    const newStatus = !article.is_published;

    const { error } = await supabaseClient
      .from("contents")
      .update({ is_published: newStatus })
      .eq("id", article.id);

    if (error) {
      showMessage("Erro ao alterar artigo: " + error.message, "error");
      return;
    }

    showMessage(
      newStatus
        ? "Artigo publicado com sucesso."
        : "Publicação do artigo retirada."
    );

    await loadArticles();
  }

  // ==========================================
  // ARTIGOS: ELIMINAR
  // ==========================================

  async function deleteArticle(article) {

    const confirmation = confirm(
      'Tens a certeza de que pretendes eliminar o artigo "' +
      article.title + '"?'
    );

    if (!confirmation) return;

    const { error } = await supabaseClient
      .from("contents")
      .delete()
      .eq("id", article.id);

    if (error) {
      showMessage("Erro ao eliminar artigo: " + error.message, "error");
      return;
    }

    if (article.file_path) {

      try {

        await removeStoredFile(article.file_path);

        showMessage("Artigo e respectivo PDF eliminados.");

      } catch (storageError) {

        showMessage(
          "O artigo foi eliminado, mas o PDF permaneceu no armazenamento: " +
          storageError.message,
          "error"
        );
      }

    } else {

      showMessage("Artigo eliminado com sucesso.");
    }

    await loadArticles();
  }

  // ==========================================
  // TERMINAR SESSÃO
  // ==========================================

  logoutButton.addEventListener("click", async () => {

    logoutButton.disabled = true;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {

      showMessage(
        "Não foi possível terminar a sessão: " + error.message,
        "error"
      );

      logoutButton.disabled = false;
      return;
    }

    window.location.href = "./login.html";
  });

  // ==========================================
  // INICIAR PAINEL
  // ==========================================

  async function startAdminPanel() {

    const authorized = await verifyAdmin();

    if (!authorized) return;

    await Promise.all([
      loadBooks(),
      loadArticles()
    ]);
  }

  startAdminPanel();

});
