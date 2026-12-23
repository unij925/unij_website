
// ==========================================
// UNIJ - PAINEL DE ADMINISTRAÇÃO
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  const message = document.getElementById("adminMessage");
  const bookForm = document.getElementById("bookForm");
  const bookList = document.getElementById("bookList");
  const saveButton = document.getElementById("saveBookButton");
  const logoutButton = document.getElementById("logoutButton");

  let currentUser = null;

  function showMessage(text, type = "success") {
    message.textContent = text;
    message.className = type;
  }

  // VERIFICAR SE O UTILIZADOR É ADMINISTRADOR

  
async function verifyAdmin() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error || !data.user) {
    showMessage(
      "Sessão não encontrada: " + (error?.message || "Utilizador não autenticado."),
      "error"
    );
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

  if (!profile) {
    showMessage(
      "Perfil não encontrado para: " + currentUser.email,
      "error"
    );
    return false;
  }

  if (profile.role !== "admin") {
    showMessage(
      "Conta: " + currentUser.email +
      " | Função encontrada: " + profile.role,
      "error"
    );
    return false;
  }

  showMessage("Administrador reconhecido: " + currentUser.email);

  return true;
}


  // CARREGAR LIVROS

  async function loadBooks() {
    bookList.textContent = "A carregar livros...";

    const { data: books, error } = await supabaseClient
      .from("books")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      bookList.textContent = "Não foi possível carregar os livros.";
      showMessage(error.message, "error");
      return;
    }

    bookList.replaceChildren();

    if (!books || books.length === 0) {
      bookList.textContent = "Ainda não existem livros registados.";
      return;
    }

    books.forEach((book) => {
      const item = document.createElement("article");
      item.className = "book-admin-item";

      const information = document.createElement("div");

      const title = document.createElement("h3");
      title.textContent = book.title;

      const category = document.createElement("p");
      category.textContent = "Categoria: " + book.category;

      const status = document.createElement("p");
      status.className = "admin-status";
      status.textContent = book.is_published
        ? "Estado: Publicado"
        : "Estado: Não publicado";

      information.append(title, category, status);

      const actions = document.createElement("div");
      actions.className = "book-admin-actions";

      const publishButton = document.createElement("button");
      publishButton.className = "admin-button secondary";
      publishButton.textContent = book.is_published
        ? "Retirar publicação"
        : "Publicar";

      publishButton.addEventListener("click", () => {
        togglePublication(book);
      });

      const deleteButton = document.createElement("button");
      deleteButton.className = "admin-button danger";
      deleteButton.textContent = "Eliminar";

      deleteButton.addEventListener("click", () => {
        deleteBook(book);
      });

      actions.append(publishButton, deleteButton);
      item.append(information, actions);
      bookList.appendChild(item);
    });
  }

  // ADICIONAR LIVRO

  bookForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = document.getElementById("bookTitle").value.trim();
    const author = document.getElementById("bookAuthor").value.trim();
    const description = document.getElementById("bookDescription").value.trim();
    const category = document.getElementById("bookCategory").value;
    const file = document.getElementById("bookFile").files[0];

    if (!file) {
      showMessage("Selecciona um ficheiro PDF.", "error");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showMessage("Só são permitidos ficheiros PDF.", "error");
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      showMessage("O ficheiro não pode ultrapassar 30 MB.", "error");
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "A carregar...";

    const safeFileName = file.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");

    const uniqueName = Date.now() + "-" + safeFileName;
    const filePath = "books/" + currentUser.id + "/" + uniqueName;

    try {
      // ENVIAR PDF PARA O STORAGE PRIVADO

      const { error: uploadError } = await supabaseClient
        .storage
        .from("unij-private")
        .upload(filePath, file, {
          contentType: "application/pdf",
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      // REGISTAR INFORMAÇÕES NA TABELA BOOKS

      const { error: insertError } = await supabaseClient
        .from("books")
        .insert({
          title,
          author,
          description,
          category,
          file_path: filePath,
          is_published: false,
          created_by: currentUser.id
        });

      if (insertError) {
        await supabaseClient.storage
          .from("unij-private")
          .remove([filePath]);

        throw insertError;
      }

      showMessage("Livro carregado e guardado com sucesso.");
      bookForm.reset();
      await loadBooks();

    } catch (error) {
      showMessage("Erro ao guardar o livro: " + error.message, "error");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Carregar e guardar livro";
    }
  });

  // PUBLICAR OU RETIRAR PUBLICAÇÃO

  async function togglePublication(book) {
    const newStatus = !book.is_published;

    const { error } = await supabaseClient
      .from("books")
      .update({ is_published: newStatus })
      .eq("id", book.id);

    if (error) {
      showMessage("Não foi possível alterar a publicação: " + error.message, "error");
      return;
    }

    showMessage(
      newStatus
        ? "Livro publicado com sucesso."
        : "Publicação do livro retirada."
    );

    await loadBooks();
  }

  // ELIMINAR LIVRO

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
      showMessage("Não foi possível eliminar o registo: " + deleteError.message, "error");
      return;
    }

    const { error: storageError } = await supabaseClient
      .storage
      .from("unij-private")
      .remove([book.file_path]);

    if (storageError) {
      showMessage(
        "O registo foi eliminado, mas o ficheiro não foi removido do armazenamento: " + storageError.message,
        "error"
      );
      await loadBooks();
      return;
    }

    showMessage("Livro eliminado com sucesso.");
    await loadBooks();
  }

  // TERMINAR SESSÃO

  logoutButton.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      showMessage("Não foi possível terminar a sessão: " + error.message, "error");
      return;
    }

    window.location.href = "./login.html";
  });

  // INICIAR PAINEL

  async function startAdminPanel() {
    const authorized = await verifyAdmin();

    if (authorized) {
      await loadBooks();
    }
  }

  startAdminPanel();
});
