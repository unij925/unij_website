document.addEventListener("DOMContentLoaded", () => {
const $ = id => document.getElementById(id);
const message=$("adminMessage"), app=$("adminApp"), logout=$("logoutButton");
const bookForm=$("bookForm"), bookList=$("bookList"), saveBook=$("saveBookButton");
const articleForm=$("articleForm"), articleList=$("articleList"), saveArticle=$("saveArticleButton");
const cancelEdit=$("cancelArticleEdit"), currentFile=$("articleCurrentFile");
const BUCKET="unij-private", MAX_PDF=30*1024*1024, MAX_IMAGE=5*1024*1024;
let user=null, editing=null, existingArticleImage=null, articleImagePreviewUrl=null, bookPreviewUrl=null;

function msg(text,type="success"){message.textContent=text;message.className="admin-message "+type;message.scrollIntoView({behavior:"smooth",block:"center"});}
function clearMsg(){message.textContent="";message.className="admin-message";}
function safeName(name){return name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9._-]/g,"_");}
function validatePDF(file){if(!file)return "Selecciona um ficheiro PDF.";if(!(file.type==="application/pdf"||file.name.toLowerCase().endsWith(".pdf")))return "Só são permitidos ficheiros PDF.";if(file.size>MAX_PDF)return "O PDF não pode ultrapassar 30 MB.";return null;}
function validateImage(file){if(!file)return null;if(!["image/jpeg","image/png","image/webp"].includes(file.type))return "A imagem deve estar em formato JPG, PNG ou WebP.";if(file.size>MAX_IMAGE)return "A imagem não pode ultrapassar 5 MB.";return null;}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function button(text,cls,fn){const b=element("button",cls,text);b.type="button";b.addEventListener("click",fn);return b;}
async function verifyAdmin(){
 const {data,error}=await supabaseClient.auth.getUser();
 if(error||!data.user){msg("Sessão não encontrada. Entra novamente na UniJ.","error");setTimeout(()=>location.href="./login.html",1600);return false;}
 user=data.user;
 const {data:profile,error:pe}=await supabaseClient.from("profiles").select("id,full_name,role").eq("id",user.id).maybeSingle();
 if(pe){msg("Erro ao consultar perfil: "+pe.message,"error");return false;}
 if(!profile||profile.role!=="admin"){msg("Acesso reservado aos administradores da UniJ.","error");setTimeout(()=>location.href="./membros.html",1800);return false;}
 app.hidden=false;msg("Bem-vindo à administração, "+(profile.full_name||user.email)+".");return true;
}
async function upload(file,path,contentType){
    const filePath = path + "/" + user.id + "/" +
        Date.now() + "-" + safeName(file.name || "imagem.jpg");

    const { data, error } = await supabaseClient.storage
        .from(BUCKET)
        .upload(filePath, file, {
            contentType: contentType || file.type,
            upsert: false
        });

    if (error) {
        console.error("ERRO DETALHADO NO STORAGE:", error);
        throw new Error(
            "Falha no carregamento para " + path +
            ": " + (error.message || JSON.stringify(error))
        );
    }

    return data.path;
}const filePath=path+"/"+user.id+"/"+Date.now()+"-"+safeName(file.name||"imagem.jpg");const {error}=await supabaseClient.storage.from(BUCKET).upload(filePath,file,{contentType:contentType||file.type,upsert:false});if(error)throw error;return filePath;}
async function removeFile(path){if(!path)return;const {error}=await supabaseClient.storage.from(BUCKET).remove([path]);if(error)throw error;}
async function signedUrl(path){if(!path)return null;const {data,error}=await supabaseClient.storage.from(BUCKET).createSignedUrl(path,3600);if(error)throw error;return data.signedUrl;}
async function makeBookCover(file){
 if(!window.pdfjsLib)throw new Error("Não foi possível carregar o leitor de PDF. Actualiza a página e tenta novamente.");
 pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
 const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
 const page=await pdf.getPage(1), viewport=page.getViewport({scale:1.5});
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
 canvas.width=viewport.width;canvas.height=viewport.height;
 await page.render({canvasContext:ctx,viewport}).promise;
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Não foi possível criar a capa do PDF.")),"image/jpeg",0.88));
}
$("bookFile").addEventListener("change",async()=>{
 const file=$("bookFile").files[0];$("bookPreview").hidden=true;
 if(!file)return;const err=validatePDF(file);if(err){msg(err,"error");return;}
 try{const blob=await makeBookCover(file);if(bookPreviewUrl)URL.revokeObjectURL(bookPreviewUrl);bookPreviewUrl=URL.createObjectURL(blob);$("bookPreviewImage").src=bookPreviewUrl;$("bookPreview").hidden=false;}
 catch(e){msg("Erro ao preparar a capa: "+e.message,"error");}
});
$("articleImage").addEventListener("change",()=>{
 const file=$("articleImage").files[0];if(!file){$("articleImagePreview").hidden=true;return;}
 const err=validateImage(file);if(err){msg(err,"error");$("articleImage").value="";return;}
 if(articleImagePreviewUrl)URL.revokeObjectURL(articleImagePreviewUrl);
 articleImagePreviewUrl=URL.createObjectURL(file);$("articlePreviewImage").src=articleImagePreviewUrl;$("articleImagePreview").hidden=false;
});
async function loadBooks(){
 bookList.textContent="A carregar livros...";
 const {data,error}=await supabaseClient.from("books").select("*").order("created_at",{ascending:false});
 if(error){bookList.textContent="Não foi possível carregar os livros.";msg("Erro nos livros: "+error.message,"error");return;}
 bookList.replaceChildren();if(!data?.length){bookList.textContent="Ainda não existem livros registados.";return;}
 for(const book of data){
  const item=element("article","admin-item"),info=element("div"),actions=element("div","admin-actions");
  if(book.cover_path){try{const im=element("img");im.src=await signedUrl(book.cover_path);im.alt="Capa de "+book.title;im.style.cssText="width:70px;height:95px;object-fit:cover;float:left;margin:0 12px 8px 0";info.appendChild(im);}catch(e){console.warn(e);}}
  info.append(element("h3","",book.title),element("p","","Categoria: "+book.category),element("p","admin-status",book.is_published?"Estado: Publicado":"Estado: Rascunho"));
  actions.append(button(book.is_published?"Retirar publicação":"Publicar","admin-button secondary",()=>toggleBook(book)),button("Eliminar","admin-button danger",()=>deleteBook(book)));
  item.append(info,actions);bookList.appendChild(item);
 }
}
bookForm.addEventListener("submit",async ev=>{
 ev.preventDefault();clearMsg();
 const title=$("bookTitle").value.trim(),author=$("bookAuthor").value.trim(),description=$("bookDescription").value.trim(),category=$("bookCategory").value,file=$("bookFile").files[0];
 const validation=validatePDF(file);if(validation){msg(validation,"error");return;}
 saveBook.disabled=true;saveBook.textContent="A carregar e criar capa...";
 let pdfPath=null,coverPath=null;
 try{
  const coverBlob=await makeBookCover(file);
  pdfPath=await upload(file,"books","application/pdf");
  const coverFile=new File([coverBlob],safeName(file.name.replace(/\.pdf$/i,""))+".jpg",{type:"image/jpeg"});
  coverPath=await upload(coverFile,"covers/books","image/jpeg");
  const {error}=await supabaseClient.from("books").insert({title,author:author||null,description:description||null,category,file_path:pdfPath,cover_path:coverPath,is_published:false,created_by:user.id});
  if(error)throw error;
  bookForm.reset();$("bookPreview").hidden=true;msg("Livro guardado com a capa automática. Já podes publicá-lo.");await loadBooks();
 }catch(e){if(pdfPath)try{await removeFile(pdfPath);}catch(_){}if(coverPath)try{await removeFile(coverPath);}catch(_){}msg("Erro ao guardar livro: "+e.message,"error");}
 finally{saveBook.disabled=false;saveBook.textContent="Carregar e guardar livro";}
});
async function toggleBook(book){const {error}=await supabaseClient.from("books").update({is_published:!book.is_published}).eq("id",book.id);if(error){msg("Erro ao alterar publicação: "+error.message,"error");return;}msg(book.is_published?"Publicação retirada.":"Livro publicado.");await loadBooks();}
async function deleteBook(book){if(!confirm('Eliminar "'+book.title+'" e os respectivos ficheiros?'))return;const {error}=await supabaseClient.from("books").delete().eq("id",book.id);if(error){msg("Erro ao eliminar livro: "+error.message,"error");return;}for(const p of [book.file_path,book.cover_path])if(p)try{await removeFile(p);}catch(e){console.warn(e);}msg("Registo do livro eliminado.");await loadBooks();}
async function loadArticles(){
 articleList.textContent="A carregar artigos...";
 const {data,error}=await supabaseClient.from("contents").select("*").order("created_at",{ascending:false});
 if(error){articleList.textContent="Não foi possível carregar os artigos.";msg("Erro nos artigos: "+error.message,"error");return;}
 articleList.replaceChildren();if(!data?.length){articleList.textContent="Ainda não existem artigos registados.";return;}
 for(const a of data){
  const item=element("article","admin-item"),info=element("div"),actions=element("div","admin-actions");
  if(a.image_path){try{const im=element("img");im.src=await signedUrl(a.image_path);im.alt="Fotografia de "+a.title;im.style.cssText="width:90px;height:65px;object-fit:cover;float:left;margin:0 12px 8px 0";info.appendChild(im);}catch(e){console.warn(e);}}
  info.append(element("h3","",a.title),element("p","","Categoria: "+(a.category||"Sem categoria")),element("p","admin-status",a.is_published?"Estado: Publicado":"Estado: Rascunho"),element("p","admin-status",a.file_path?"PDF anexado":"Sem PDF anexado"));
  actions.append(button("Editar","admin-button secondary",()=>editArticle(a)),button(a.is_published?"Retirar publicação":"Publicar","admin-button",()=>toggleArticle(a)),button("Eliminar","admin-button danger",()=>deleteArticle(a)));
  item.append(info,actions);articleList.appendChild(item);
 }
}
function resetArticle(){articleForm.reset();$("articleId").value="";editing=null;existingArticleImage=null;currentFile.hidden=true;currentFile.textContent="";$("articleImagePreview").hidden=true;saveArticle.textContent="Guardar artigo como rascunho";cancelEdit.hidden=true;if(articleImagePreviewUrl){URL.revokeObjectURL(articleImagePreviewUrl);articleImagePreviewUrl=null;}}
function editArticle(a){
 editing=a;existingArticleImage=a.image_path||null;$("articleId").value=a.id;$("articleTitle").value=a.title||"";$("articleDescription").value=a.description||"";$("articleCategory").value=a.category||"";$("articleContent").value=a.content||"";
 currentFile.textContent=a.file_path?"Este artigo já tem PDF. Se seleccionares outro, será substituído.":"Este artigo não tem PDF anexado.";currentFile.hidden=false;
 if(a.image_path){signedUrl(a.image_path).then(url=>{$("articlePreviewImage").src=url;$("articleImagePreview").hidden=false;}).catch(()=>{});}
 saveArticle.textContent="Guardar alterações";cancelEdit.hidden=false;$("artigos").scrollIntoView({behavior:"smooth"});msg("A editar: "+a.title,"info");
}
cancelEdit.addEventListener("click",()=>{resetArticle();clearMsg();});
articleForm.addEventListener("submit",async ev=>{
 ev.preventDefault();clearMsg();
 const title=$("articleTitle").value.trim(),description=$("articleDescription").value.trim(),category=$("articleCategory").value,content=$("articleContent").value.trim(),pdf=$("articleFile").files[0],image=$("articleImage").files[0];
 if(!title||!category||!content){msg("Preenche o título, a categoria e o texto integral.","error");return;}
 const pe=pdf?validatePDF(pdf):null,ie=image?validateImage(image):null;if(pe||ie){msg(pe||ie,"error");return;}
 saveArticle.disabled=true;saveArticle.textContent="A guardar artigo...";
 let newPdf=null,newImage=null;
 try{
  let filePath=editing?editing.file_path:null,imagePath=editing?editing.image_path:null;
  if(pdf){newPdf=await upload(pdf,"articles","application/pdf");filePath=newPdf;}
  if(image){newImage=await upload(image,"covers/articles",image.type);imagePath=newImage;}
  const payload={title,description:description||null,category,content,file_path:filePath,image_path:imagePath,created_by:user.id};
  const result=editing?await supabaseClient.from("contents").update(payload).eq("id",editing.id):await supabaseClient.from("contents").insert({...payload,is_published:false});
  if(result.error)throw result.error;
  if(editing&&pdf&&editing.file_path)try{await removeFile(editing.file_path);}catch(e){console.warn(e);}
  if(editing&&image&&editing.image_path)try{await removeFile(editing.image_path);}catch(e){console.warn(e);}
  msg(editing?"Artigo actualizado com sucesso.":"Artigo guardado como rascunho.");
  resetArticle();await loadArticles();
 }catch(e){if(newPdf)try{await removeFile(newPdf);}catch(_){}if(newImage)try{await removeFile(newImage);}catch(_){}msg("Erro ao guardar artigo: "+e.message,"error");}
 finally{saveArticle.disabled=false;saveArticle.textContent=editing?"Guardar alterações":"Guardar artigo como rascunho";}
});
async function toggleArticle(a){const {error}=await supabaseClient.from("contents").update({is_published:!a.is_published}).eq("id",a.id);if(error){msg("Erro ao alterar publicação: "+error.message,"error");return;}msg(a.is_published?"Publicação retirada.":"Artigo publicado.");await loadArticles();}
async function deleteArticle(a){if(!confirm('Eliminar o artigo "'+a.title+'" e os ficheiros associados?'))return;const {error}=await supabaseClient.from("contents").delete().eq("id",a.id);if(error){msg("Erro ao eliminar artigo: "+error.message,"error");return;}for(const p of [a.file_path,a.image_path])if(p)try{await removeFile(p);}catch(e){console.warn(e);}msg("Artigo eliminado.");await loadArticles();}
logout.addEventListener("click",async()=>{logout.disabled=true;const {error}=await supabaseClient.auth.signOut();if(error){msg("Não foi possível terminar sessão: "+error.message,"error");logout.disabled=false;return;}location.href="./login.html";});
(async()=>{if(await verifyAdmin())await Promise.all([loadBooks(),loadArticles()]);})();
});
