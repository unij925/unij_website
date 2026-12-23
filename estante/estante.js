document.addEventListener("DOMContentLoaded",async()=>{
const search=document.getElementById("shelfSearch"),container=document.getElementById("shelfBooks");
const sections=()=>Array.from(container.querySelectorAll(".shelf-category"));
const buttons=Array.from(document.querySelectorAll(".shelf-filter"));
const empty=document.getElementById("shelfEmpty"),count=document.getElementById("shelfCount");
let selected="todos";
function norm(s){return String(s||"").toLocaleLowerCase("pt-PT").normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
function slug(s){const v=norm(s).trim();if(v.includes("penal"))return"penal";if(v.includes("civil"))return"civil";if(v.includes("constitucional"))return"constitucional";if(v.includes("academ"))return"academico";if(v.includes("econom"))return"economia";if(v.includes("introducao"))return"introducao ao estudo do direito";return v;}
async function signed(path){const {data,error}=await supabaseClient.storage.from("unij-private").createSignedUrl(path,3600);if(error)throw error;return data.signedUrl;}
function filter(){
 const term=norm(search.value.trim());let visible=0;
 container.querySelectorAll(".shelf-book").forEach(book=>{
  const category=slug(book.dataset.category||"");
  const catOk=selected==="todos"||category===selected;
  const textOk=norm((book.dataset.search||"")+" "+book.textContent).includes(term);
  book.hidden=!(catOk&&textOk);if(!book.hidden)visible++;
 });
 sections().forEach(section=>{section.hidden=!Array.from(section.querySelectorAll(".shelf-book")).some(b=>!b.hidden);});
 empty.hidden=visible!==0;count.textContent=visible===1?"1 livro encontrado":visible+" livros encontrados";
}
function categoryName(c){return c||"Outros";}
async function loadBooks(){
 try{
  if(typeof supabaseClient==="undefined")throw new Error("Ligação ao Supabase indisponível.");
  const {data,error}=await supabaseClient.from("books").select("id,title,author,description,category,file_path,cover_path,created_at").eq("is_published",true).order("created_at",{ascending:false});
  if(error)throw error;
  (data||[]).forEach(book=>{
   const slugCat=slug(book.category);let section=container.querySelector('[data-section-category="'+CSS.escape(slugCat)+'"]');
   if(!section){section=document.createElement("section");section.className="shelf-category";section.dataset.sectionCategory=slugCat;const h=document.createElement("h2");h.textContent=categoryName(book.category).toUpperCase();const grid=document.createElement("div");grid.className="shelf-grid";section.append(h,grid);container.appendChild(section);}
   const card=document.createElement("article");card.className="shelf-book dynamic-book";card.dataset.category=slugCat;card.dataset.search=[book.title,book.author,book.description,book.category].join(" ");
   const cover=document.createElement("div");cover.className="book-cover";
   if(book.cover_path){const img=document.createElement("img");img.alt="Capa de "+book.title;img.loading="lazy";cover.appendChild(img);signed(book.cover_path).then(url=>img.src=url).catch(e=>console.warn("Capa indisponível",e));}
   else{cover.textContent="UNIJ · BIBLIOTECA JURÍDICA";}
   const info=document.createElement("div");info.className="book-info";const label=document.createElement("span");label.className="book-category";label.textContent=categoryName(book.category).toUpperCase();
   const title=document.createElement("h3");title.textContent=book.title;const desc=document.createElement("p");desc.textContent=book.description||("Obra de "+(book.author||"autor não indicado")+".");
   const link=document.createElement("a");link.className="book-download";link.href="#";link.textContent="Preparar PDF ↓";link.addEventListener("click",async ev=>{ev.preventDefault();link.textContent="A preparar...";try{link.href=await signed(book.file_path);link.target="_blank";link.rel="noopener";link.textContent="Abrir / descarregar PDF ↓";}catch(e){link.textContent="PDF indisponível";console.error(e);}});
   info.append(label,title,desc,link);card.append(cover,info);section.querySelector(".shelf-grid").appendChild(card);
  });
 }catch(e){console.error("Erro ao carregar livros publicados:",e);count.textContent="Não foi possível carregar os livros publicados do portal.";}
 filter();
}
buttons.forEach(b=>b.addEventListener("click",()=>{selected=slug(b.dataset.category||"todos");if(b.dataset.category==="todos")selected="todos";buttons.forEach(x=>{const active=x===b;x.classList.toggle("active",active);x.setAttribute("aria-pressed",String(active));});filter();}));
search.addEventListener("input",filter);const year=document.getElementById("year");if(year)year.textContent=new Date().getFullYear();
filter();await loadBooks();
});
