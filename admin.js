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

// =====================================================
// 1. GESTÃO DE CURSOS
// =====================================================

const courseForm = $("courseForm");
const courseList = $("courseList");
const saveCourseButton = $("saveCourseButton");
const cancelCourseEdit = $("cancelCourseEdit");

let editingCourse = null;

async function loadCourses() {
    courseList.textContent = "A carregar cursos...";

    const { data, error } = await supabaseClient
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        courseList.textContent = error.message;
        msg("Erro ao carregar cursos: " + error.message, "error");
        return;
    }

    courseList.replaceChildren();

    if (!data?.length) {
        courseList.textContent = "Ainda não existem cursos registados.";
        return;
    }

    for (const course of data) {
        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        if (course.cover_path) {
            try {
                const img = element("img");
                img.src = await signedUrl(course.cover_path);
                img.alt = "Capa de " + course.title;
                img.style.cssText =
                    "width:90px;height:110px;object-fit:cover;float:left;margin:0 12px 8px 0";
                info.appendChild(img);
            } catch (e) {
                console.warn(e);
            }
        }

        info.append(
            element("h3", "", course.title),
            element("p", "", course.description || "Sem descrição"),
            element("p", "", "Preço: " + course.price + " Kz"),
            element("p", "", "Duração: " + (course.duration || "Não definida")),
            element(
                "p",
                "admin-status",
                course.is_published ? "Publicado" : "Rascunho"
            )
        );

        actions.append(
            button("Editar", "admin-button secondary",
                () => editCourse(course)),

            button(
                course.is_published ? "Retirar publicação" : "Publicar",
                "admin-button",
                () => toggleCourse(course)
            ),

            button("Eliminar", "admin-button danger",
                () => deleteCourse(course))
        );

        item.append(info, actions);
        courseList.appendChild(item);
    }
}

function editCourse(course) {
    editingCourse = course;

    $("courseId").value = course.id;
    $("courseTitle").value = course.title || "";
    $("courseDescription").value = course.description || "";
    $("courseSyllabus").value = course.syllabus || "";
    $("courseDuration").value = course.duration || "";
    $("coursePrice").value = course.price ?? "";

    $("courseCover").value = "";

    saveCourseButton.textContent = "Guardar alterações";
    cancelCourseEdit.hidden = false;

    $("cursos").scrollIntoView({ behavior: "smooth" });
}

function resetCourseForm() {
    courseForm.reset();
    $("courseId").value = "";
    editingCourse = null;

    saveCourseButton.textContent = "Guardar curso";
    cancelCourseEdit.hidden = true;
}

cancelCourseEdit.addEventListener("click", resetCourseForm);

courseForm.addEventListener("submit", async ev => {
    ev.preventDefault();
    clearMsg();

    const title = $("courseTitle").value.trim();
    const description = $("courseDescription").value.trim();
    const syllabus = $("courseSyllabus").value.trim();
    const duration = $("courseDuration").value.trim();
    const price = Number($("coursePrice").value);
    const cover = $("courseCover").files[0];

    if (!title || !Number.isFinite(price) || price < 0) {
        msg("Verifica o título e o preço do curso.", "error");
        return;
    }

    saveCourseButton.disabled = true;
    saveCourseButton.textContent = "A guardar curso...";

    let newCoverPath = null;

    try {
        let coverPath = editingCourse?.cover_path || null;

        if (cover) {
            const imageError = validateImage(cover);
            if (imageError) throw new Error(imageError);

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
            cover_path: coverPath,
            created_by: user.id
        };

        const result = editingCourse
            ? await supabaseClient
                .from("courses")
                .update(payload)
                .eq("id", editingCourse.id)
            : await supabaseClient
                .from("courses")
                .insert({
                    ...payload,
                    is_published: false
                });

        if (result.error) throw result.error;

        if (cover && editingCourse?.cover_path) {
            await removeFile(editingCourse.cover_path)
                .catch(console.warn);
        }

        resetCourseForm();

        msg("Curso guardado com sucesso.");
        await loadCourses();

    } catch (e) {
        if (newCoverPath) {
            await removeFile(newCoverPath).catch(() => {});
        }

        msg("Erro ao guardar curso: " + e.message, "error");

    } finally {
        saveCourseButton.disabled = false;

        if (!editingCourse) {
            saveCourseButton.textContent = "Guardar curso";
        } else {
            saveCourseButton.textContent = "Guardar alterações";
        }
    }
});

async function toggleCourse(course) {
    const { error } = await supabaseClient
        .from("courses")
        .update({
            is_published: !course.is_published
        })
        .eq("id", course.id);

    if (error) {
        msg("Erro ao publicar curso: " + error.message, "error");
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
        '"? As inscrições e os registos associados também poderão ser eliminados.'
    )) return;

    const { error } = await supabaseClient
        .from("courses")
        .delete()
        .eq("id", course.id);

    if (error) {
        msg("Erro ao eliminar curso: " + error.message, "error");
        return;
    }

    if (course.cover_path) {
        await removeFile(course.cover_path).catch(console.warn);
    }

    msg("Curso eliminado.");
    await loadCourses();
}


// =====================================================
// 2. MÉTODOS DE PAGAMENTO
// =====================================================

const paymentSettingsForm = $("paymentSettingsForm");
const paymentSettingsList = $("paymentSettingsList");

async function loadPaymentSettings() {
    paymentSettingsList.textContent = "A carregar métodos...";

    const { data, error } = await supabaseClient
        .from("payment_settings")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        paymentSettingsList.textContent = error.message;
        msg("Erro nos métodos de pagamento: " + error.message, "error");
        return;
    }

    paymentSettingsList.replaceChildren();

    if (!data?.length) {
        paymentSettingsList.textContent = "Nenhum método configurado.";
        return;
    }

    for (const p of data) {
        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        info.append(
            element("h3", "", p.provider),
            element(
                "p", "",
                p.method === "bank_transfer"
                    ? "Transferência bancária"
                    : "Multicaixa Express"
            ),
            element("p", "", "Titular: " + (p.account_holder || "Não indicado")),
            element("p", "", "IBAN: " + (p.iban || "Não indicado")),
            element("p", "", "Conta: " + (p.account_number || "Não indicado")),
            element("p", "", "Telefone: " + (p.phone_number || "Não indicado")),
            element(
                "p",
                "admin-status",
                p.is_active ? "Método activo" : "Método desactivado"
            )
        );

        actions.append(
            button("Editar", "admin-button secondary",
                () => editPaymentSetting(p)),

            button(
                p.is_active ? "Desactivar" : "Activar",
                "admin-button",
                () => togglePaymentSetting(p)
            )
        );

        item.append(info, actions);
        paymentSettingsList.appendChild(item);
    }
}

function editPaymentSetting(p) {
    $("paymentMethod").value = p.method;
    $("paymentProvider").value = p.provider;
    $("paymentHolder").value = p.account_holder || "";
    $("paymentIBAN").value = p.iban || "";
    $("paymentAccount").value = p.account_number || "";
    $("paymentPhone").value = p.phone_number || "";
    $("paymentInstructions").value = p.instructions || "";
    $("paymentActive").checked = p.is_active;

    paymentSettingsForm.dataset.editing = p.id;

    $("savePaymentButton").textContent = "Guardar alterações";

    $("pagamentos").scrollIntoView({ behavior: "smooth" });
}

paymentSettingsForm.addEventListener("submit", async ev => {
    ev.preventDefault();
    clearMsg();

    const id = paymentSettingsForm.dataset.editing;

    const payload = {
        method: $("paymentMethod").value,
        provider: $("paymentProvider").value,
        account_holder: $("paymentHolder").value.trim() || null,
        iban: $("paymentIBAN").value.trim() || null,
        account_number: $("paymentAccount").value.trim() || null,
        phone_number: $("paymentPhone").value.trim() || null,
        instructions: $("paymentInstructions").value.trim() || null,
        is_active: $("paymentActive").checked
    };

    if (
        payload.method === "bank_transfer" &&
        !payload.iban &&
        !payload.account_number
    ) {
        msg("Indica o IBAN ou o número da conta.", "error");
        return;
    }

    if (
        payload.method === "multicaixa_express" &&
        !payload.phone_number
    ) {
        msg("Indica o número do Multicaixa Express.", "error");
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

        if (result.error) throw result.error;

        paymentSettingsForm.reset();
        delete paymentSettingsForm.dataset.editing;

        $("savePaymentButton").textContent =
            "Guardar método de pagamento";

        msg("Método de pagamento guardado.");
        await loadPaymentSettings();

    } catch (e) {
        msg("Erro ao guardar método: " + e.message, "error");

    } finally {
        $("savePaymentButton").disabled = false;
    }
});

async function togglePaymentSetting(p) {
    const { error } = await supabaseClient
        .from("payment_settings")
        .update({ is_active: !p.is_active })
        .eq("id", p.id);

    if (error) {
        msg("Erro ao alterar método: " + error.message, "error");
        return;
    }

    msg("Estado do método actualizado.");
    await loadPaymentSettings();
}


// =====================================================
// 3. INSCRIÇÕES E PAGAMENTOS
// =====================================================

const enrollmentList = $("enrollmentList");

async function loadEnrollments() {
    enrollmentList.textContent = "A carregar inscrições...";

    const { data: enrollments, error } = await supabaseClient
        .from("enrollments")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        enrollmentList.textContent = error.message;
        msg("Erro nas inscrições: " + error.message, "error");
        return;
    }

    const { data: courses, error: courseError } = await supabaseClient
        .from("courses")
        .select("id,title");

    if (courseError) {
        msg("Erro ao consultar cursos: " + courseError.message, "error");
        return;
    }

    const { data: payments, error: paymentError } = await supabaseClient
        .from("payments")
        .select("*")
        .order("created_at", { ascending: false });

    if (paymentError) {
        msg("Erro ao consultar pagamentos: " + paymentError.message, "error");
        return;
    }

    const courseMap = new Map(
        (courses || []).map(c => [c.id, c.title])
    );

    enrollmentList.replaceChildren();

    if (!enrollments?.length) {
        enrollmentList.textContent = "Ainda não existem inscrições.";
        return;
    }

    for (const enrollment of enrollments) {
        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        const payment = (payments || []).find(
            p => p.enrollment_id === enrollment.id
        );

        info.append(
            element(
                "h3", "",
                courseMap.get(enrollment.course_id) || "Curso"
            ),
            element("p", "", "Membro: " + enrollment.user_id),
            element("p", "", "Estado da inscrição: " + enrollment.status),
            element(
                "p", "",
                payment
                    ? "Pagamento: " + payment.status +
                      " | " + payment.amount + " Kz"
                    : "Sem pagamento registado"
            )
        );

        if (payment) {
            info.append(
                element("p", "", "Método: " + payment.method)
            );
        }

        if (payment?.admin_note) {
            info.append(
                element("p", "", "Observação: " + payment.admin_note)
            );
        }

        if (payment?.proof_path) {
            actions.append(
                button("Ver comprovativo", "admin-button secondary",
                    async () => {
                        try {
                            const url = await signedUrl(payment.proof_path);
                            window.open(url, "_blank", "noopener");
                        } catch (e) {
                            msg("Erro ao abrir comprovativo: " + e.message, "error");
                        }
                    })
            );
        }

        if (payment?.status === "pending") {
            actions.append(
                button("Aprovar pagamento", "admin-button",
                    () => approvePayment(payment, enrollment)),

                button("Rejeitar pagamento", "admin-button danger",
                    () => rejectPayment(payment))
            );
        }

        item.append(info, actions);
        enrollmentList.appendChild(item);
    }
}

async function approvePayment(payment, enrollment) {
    if (!confirm("Confirmas que recebeste este pagamento?")) return;

    try {
        // Registar aprovação do pagamento.
        const { error: paymentError } = await supabaseClient
            .from("payments")
            .update({
                status: "approved",
                validated_by: user.id,
                validated_at: new Date().toISOString()
            })
            .eq("id", payment.id)
            .eq("status", "pending");

        if (paymentError) throw paymentError;

        // Actualizar o estado da inscrição.
        const { error: enrollmentError } = await supabaseClient
            .from("enrollments")
            .update({ status: "approved" })
            .eq("id", enrollment.id);

        if (enrollmentError) throw enrollmentError;

        // Conceder acesso ao curso.
        const { error: accessError } = await supabaseClient
            .from("course_access")
            .upsert({
                enrollment_id: enrollment.id,
                user_id: enrollment.user_id,
                course_id: enrollment.course_id,
                granted_by: user.id
            }, {
                onConflict: "enrollment_id"
            });

        if (accessError) throw accessError;

        msg("Pagamento aprovado e acesso ao curso concedido.");

        await Promise.all([
            loadEnrollments(),
            loadMembers()
        ]);

    } catch (e) {
        msg(
            "Erro ao concluir aprovação: " + e.message +
            ". Verifica os registos antes de repetir a operação.",
            "error"
        );
    }
}

async function rejectPayment(payment) {
    const note = prompt("Indica o motivo da rejeição:");

    if (note === null) return;

    const { error } = await supabaseClient
        .from("payments")
        .update({
            status: "rejected",
            admin_note: note,
            validated_by: user.id,
            validated_at: new Date().toISOString()
        })
        .eq("id", payment.id)
        .eq("status", "pending");

    if (error) {
        msg("Erro ao rejeitar pagamento: " + error.message, "error");
        return;
    }

    msg("Pagamento rejeitado.");
    await loadEnrollments();
}


// =====================================================
// 4. GESTÃO DE MEMBROS E ACESSOS
// =====================================================

const memberList = $("memberList");

async function loadMembers() {
    memberList.textContent = "A carregar membros...";

    const { data: members, error } = await supabaseClient
        .from("profiles")
        .select("id,full_name,role")
        .order("full_name");

    if (error) {
        memberList.textContent = error.message;
        msg("Erro ao carregar membros: " + error.message, "error");
        return;
    }

    const { data: accesses, error: accessError } = await supabaseClient
        .from("course_access")
        .select("*");

    if (accessError) {
        memberList.textContent = accessError.message;
        return;
    }

    const { data: courses, error: coursesError } = await supabaseClient
        .from("courses")
        .select("id,title");

    if (coursesError) {
        msg("Erro ao consultar cursos: " + coursesError.message, "error");
        return;
    }

    const courseMap = new Map(
        (courses || []).map(c => [c.id, c.title])
    );

    memberList.replaceChildren();

    for (const member of members || []) {
        if (member.role === "admin") continue;

        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        const memberAccess = (accesses || []).filter(
            a => a.user_id === member.id
        );

        info.append(
            element("h3", "", member.full_name || "Membro"),
            element("p", "", "ID: " + member.id),
            element("p", "", "Cursos com acesso: " + memberAccess.length)
        );

        for (const access of memberAccess) {
            info.append(
                element(
                    "p",
                    "admin-status",
                    courseMap.get(access.course_id) || "Curso"
                )
            );

            actions.append(
                button("Revogar acesso", "admin-button danger", async () => {
                    if (!confirm("Revogar o acesso deste membro ao curso?")) {
                        return;
                    }

                    const { error } = await supabaseClient
                        .from("course_access")
                        .delete()
                        .eq("id", access.id);

                    if (error) {
                        msg("Erro ao revogar acesso: " + error.message, "error");
                        return;
                    }

                    msg("Acesso revogado.");
                    await loadMembers();
                })
            );
        }

        item.append(info, actions);
        memberList.appendChild(item);
    }

    if (!memberList.children.length) {
        memberList.textContent = "Ainda não existem membros registados.";
    }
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
