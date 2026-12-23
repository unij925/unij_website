document.addEventListener("DOMContentLoaded",async()=>{
const $=id=>document.getElementById(id),search=$("articleSearch"),grid=$("articleGrid"),filters=document.querySelectorAll(".filter-chip"),noResults=$("noResults");
const dialog=$("articleDialog"),dialogTitle=$("dialogTitle"),dialogContent=$("dialogContent"),dialogPdf=$("dialogPdf"),dialogImage=$("dialogImage");
let currentFilter="todos";
const old={
direitos:{title:"Os direitos fundamentais na Constituição Angolana",paragraphs:["Os direitos fundamentais ocupam um lugar central na Constituição da República de Angola. Expressam posições jurídicas essenciais da pessoa e funcionam como referência para a actuação dos poderes públicos.","A sua compreensão exige distinguir direitos, liberdades e garantias de direitos económicos, sociais e culturais, sem esquecer os deveres fundamentais e os mecanismos de protecção previstos no ordenamento jurídico.","Para um estudo completo, consulte a Constituição da República de Angola, a legislação complementar aplicável e a jurisprudência relevante."]},
ilicitude:{title:"O erro sobre a ilicitude no Direito Penal",paragraphs:["O erro sobre a ilicitude relaciona-se com a consciência de que um comportamento é contrário ao Direito. Não deve ser confundido automaticamente com o erro sobre os elementos de facto que integram o tipo legal de crime.","A análise jurídica deve considerar as regras do Código Penal Angolano sobre o erro, art. 14.º do CP, a censurabilidade e as circunstâncias concretas em que o agente actuou. A consequência depende do regime legal aplicável e dos factos provados.","Este resumo é apenas introdutório. Para trabalhos académicos ou casos concretos, verifique a redacção vigente do Código Penal e a doutrina pertinente."]},
factos:{title:"Factos jurídicos com eficácia real",paragraphs:["Os factos jurídicos são acontecimentos a que o Direito associa efeitos jurídicos. Quando produzem efeitos no domínio dos direitos reais, podem ser estudados segundo o tipo de alteração que provocam na situação jurídica.","Em termos gerais, fala-se em factos constitutivos quando dão origem a um direito, translativos quando transferem um direito, modificativos quando alteram o seu conteúdo e extintivos quando determinam o seu fim.","A classificação deve ser aplicada com atenção ao instituto jurídico concreto, às regras de aquisição e transmissão de direitos e aos requisitos de forma e publicidade previstos na lei."]},
investigacao:{title:"Como estruturar um trabalho de investigação jurídica",paragraphs:["Uma investigação jurídica consistente começa com a delimitação do tema. Um tema demasiado amplo dificulta a formulação de uma pergunta clara e a selecção de fontes relevantes.","Depois, formule o problema de investigação, os objectivos e, quando adequado, as hipóteses. Organize a pesquisa entre legislação, jurisprudência, doutrina e outras fontes pertinentes, registando as referências desde o início.","A estrutura deve manter coerência entre problema, metodologia, desenvolvimento e conclusões. As regras de citação exigidas pela instituição devem ser aplicadas de forma uniforme."]},
legalidade:{title:"O princípio da legalidade criminal",paragraphs:["O princípio da legalidade criminal, previsto no art. 1.º do Código Penal, protege as pessoas contra a criação arbitrária de crimes e penas. Em termos gerais, exige que a responsabilidade criminal tenha fundamento numa lei anterior ao facto.","O princípio está ligado à segurança jurídica, à previsibilidade e à limitação do poder punitivo do Estado. A sua aplicação concreta depende das normas constitucionais e penais em vigor.","Num estudo académico, é importante distinguir as suas dimensões, analisar as disposições legais aplicáveis e consultar doutrina e jurisprudência actualizadas."]},
contratos:{title:"O contrato e a força vinculativa das obrigações",paragraphs:["O contrato é uma figura central do Direito das Obrigações. Através do acordo de vontades, as partes podem constituir, modificar ou extinguir relações jurídicas, dentro dos limites impostos pela lei.","A validade e os efeitos de um contrato dependem, entre outros aspectos, da capacidade das partes, da declaração negocial, do objecto e da observância da forma legalmente exigida quando aplicável.","A interpretação de uma cláusula ou a solução de um conflito contratual exige a análise do texto, das circunstâncias relevantes e das normas do ordenamento jurídico aplicável."]}
};
function norm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
function slug(s){const v=norm(s);const map={constitucional:"constitucional",penal:"penal",civil:"civil",academico:"academia",comercial:"comercial",economia:"economia",financas:"financas",administracao:"administracao",trabalho:"trabalho",outros:"outros"};return map[v]||"outros";}
async function signed(path){if(!path)return null;const {data,error}=await supabaseClient.storage.from("unij-private").createSignedUrl(path,3600);if(error)throw error;return data.signedUrl;}
async function openArticle(a){
dialogTitle.textContent=a.title||"Artigo UniJ";dialogContent.replaceChildren();dialogPdf.hidden=true;dialogPdf.removeAttribute("href");dialogImage.hidden=true;dialogImage.removeAttribute("src");
if(a.image_path){try{dialogImage.src=await signed(a.image_path);dialogImage.alt="Imagem de "+a.title;dialogImage.hidden=false;}catch(e){console.warn("Imagem do artigo:",e);}}
const paras=String(a.content||"").split(/\n+/).map(x=>x.trim()).filter(Boolean);
(paras.length?paras:[a.description||"Este artigo ainda não possui conteúdo disponível."]).forEach(t=>{const p=document.createElement("p");p.textContent=t;dialogContent.appendChild(p);});
if(a.file_path){try{dialogPdf.href=await signed(a.file_path);dialogPdf.hidden=false;}catch(e){console.warn("PDF do artigo indisponível para este visitante:",e);}}
if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
}
document.querySelectorAll("[data-article]").forEach(b=>b.addEventListener("click",()=>{const a=old[b.dataset.article];if(a)openArticle({title:a.title,content:a.paragraphs.join("\n\n")});}));
$("dialogClose").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
function makeCard(a){
const card=document.createElement("article");card.className="article-card dynamic-article";card.dataset.category=slug(a.category);card.dataset.search=[a.title,a.description,a.category,a.content].join(" ");
const art=document.createElement("div");art.className="article-art art-red";
const label=document.createElement("span");label.className="art-label";label.textContent=(a.category||"Outros").toUpperCase();
if(a.image_path){const image=document.createElement("img");image.className="article-cover-photo";image.alt="Fotografia de "+a.title;image.loading="lazy";signed(a.image_path).then(url=>image.src=url).catch(err=>console.warn("Capa indisponível:",err));art.classList.add("has-photo");art.append(image,label);}
else{const placeholder=document.createElement("div");placeholder.className="article-placeholder";placeholder.textContent="UNIJ";art.append(label,placeholder);}
const body=document.createElement("div");body.className="article-body";const meta=document.createElement("div");meta.className="article-meta";meta.textContent="ARTIGO PUBLICADO";
const h=document.createElement("h3");h.textContent=a.title;const p=document.createElement("p");p.textContent=a.description||"Consulte este artigo e aprofunde os seus conhecimentos.";
const btn=document.createElement("button");btn.type="button";btn.className="read-more";btn.textContent="Ler artigo →";btn.addEventListener("click",()=>openArticle(a));
body.append(meta,h,p,btn);card.append(art,body);return card;
}
function filter(){
const term=norm(search.value);let count=0;
grid.querySelectorAll(".article-card").forEach(card=>{const ok=(currentFilter==="todos"||card.dataset.category===currentFilter)&&norm(card.dataset.search+" "+card.innerText).includes(term);card.hidden=!ok;if(ok)count++;});
noResults.hidden=count!==0;if(!count)noResults.textContent="Não encontrámos artigos com esses termos. Experimente outra pesquisa.";
}
search.addEventListener("input",filter);filters.forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter==="todos"?"todos":slug(b.dataset.filter);filters.forEach(x=>x.classList.toggle("selected",x===b));filter();}));
async function load(){
try{if(typeof supabaseClient==="undefined")throw new Error("A ligação ao Supabase não foi inicializada.");
const {data,error}=await supabaseClient.from("contents").select("id,title,description,category,content,file_path,image_path,created_at").eq("is_published",true).order("created_at",{ascending:false});
if(error)throw error;(data||[]).forEach(a=>grid.appendChild(makeCard(a)));filter();
}catch(e){console.error(e);noResults.hidden=false;noResults.textContent="Não foi possível carregar os artigos publicados. Verifique a ligação e tente novamente.";}}
$("year").textContent=new Date().getFullYear();await load();
});
