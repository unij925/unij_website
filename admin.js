async function startAdmin() {
  const notice = document.getElementById("adminMessage"), area = document.getElementById("adminArea");
  if (!window.unijSupabase) { notice.textContent = "Configure primeiro o Supabase. Consulte o ficheiro LEIA-ME."; return; }
  const { data: { user } } = await unijSupabase.auth.getUser();
  if (!user) { location.href = "./login.html"; return; }
  const { data: profile } = await unijSupabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") { notice.textContent = "Acesso reservado à administração da UniJ."; return; }
  notice.textContent = "Sessão administrativa validada."; area.classList.remove("portal-hidden");
  await loadAdminContents();
}
async function loadAdminContents() {
  const box = document.getElementById("adminContentList");
  const { data, error } = await unijSupabase.from("contents").select("id,title,category,is_published").order("created_at",{ascending:false});
  if(error){box.textContent=error.message;return;}
  box.replaceChildren();
  data.forEach(item=>{
    const row=document.createElement("div"); row.className="portal-item"; row.style.marginTop="10px";
    const title=document.createElement("strong"); title.textContent=item.title+" · "+(item.category||"Sem categoria");
    const status=document.createElement("p"); status.textContent=item.is_published?"Publicado":"Não publicado";
    const toggle=document.createElement("button"); toggle.className="portal-btn"; toggle.type="button"; toggle.textContent=item.is_published?"Retirar publicação":"Publicar";
    toggle.addEventListener("click",async()=>{const {error}=await unijSupabase.from("contents").update({is_published:!item.is_published}).eq("id",item.id);if(error)alert(error.message);else loadAdminContents();});
    const del=document.createElement("button"); del.className="portal-btn"; del.type="button"; del.style.background="#242428"; del.textContent="Eliminar";
    del.addEventListener("click",async()=>{if(!confirm("Eliminar este conteúdo?"))return;const {error}=await unijSupabase.from("contents").delete().eq("id",item.id);if(error)alert(error.message);else loadAdminContents();});
    row.append(title,status,toggle,del);box.append(row);
  });
}
document.getElementById("contentForm").addEventListener("submit",async(e)=>{
  e.preventDefault();
  const button=e.currentTarget.querySelector("button[type=submit]");button.disabled=true;
  try{
    const file=document.getElementById("contentFile").files[0];
    if(!file||file.type!=="application/pdf")throw new Error("Seleccione um ficheiro PDF válido.");
    if(file.size>25*1024*1024)throw new Error("O ficheiro não pode ultrapassar 25 MB.");
    const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"-");
    const path=`${crypto.randomUUID()}-${safeName}`;
    const {error:uploadError}=await unijSupabase.storage.from("unij-private").upload(path,file,{contentType:"application/pdf",upsert:false});
    if(uploadError)throw uploadError;
    const {error}=await unijSupabase.from("contents").insert({title:contentTitle.value.trim(),description:contentDescription.value.trim(),category:contentCategory.value,file_path:path,is_published:true});
    if(error){await unijSupabase.storage.from("unij-private").remove([path]);throw error;}
    e.currentTarget.reset();alert("Conteúdo publicado com sucesso.");await loadAdminContents();
  }catch(err){alert(err.message||"Ocorreu um erro ao publicar.");}
  finally{button.disabled=false;}
});
document.getElementById("logoutBtn").addEventListener("click",async()=>{if(window.unijSupabase)await unijSupabase.auth.signOut();location.href="./index.html";});
startAdmin();
