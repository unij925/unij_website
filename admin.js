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
                const url = await signedUrl(course.cover_path);
                if (url) {
                    const img = element("img");
                    img.src = url;
                    img.alt = "Capa de " + course.title;
                    img.style.cssText =
                        "width:90px;height:110px;object-fit:cover;float:left;margin:0 12px 8px 0";
                    info.appendChild(img);
                }
            } catch (e) {
                console.warn("Falha ao obter capa do curso:", e);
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
            button("Editar", "admin-button secondary", () => editCourse(course)),
            button(
                course.is_published ? "Retirar publicação" : "Publicar",
                "admin-button",
                () => toggleCourse(course)
            ),
            button("Eliminar", "admin-button danger", () => deleteCourse(course))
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

    const previousCoverPath = editingCourse?.cover_path || null;
    const isEditing = Boolean(editingCourse);

    saveCourseButton.disabled = true;
    saveCourseButton.textContent = "A guardar curso...";

    let newCoverPath = null;

    try {
        let coverPath = previousCoverPath;

        if (cover) {
            const imageError = validateImage(cover);
            if (imageError) throw new Error(imageError);

            newCoverPath = await upload(cover, "covers/courses", cover.type);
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

        const result = isEditing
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

        if (newCoverPath && previousCoverPath && previousCoverPath !== newCoverPath) {
            await removeFile(previousCoverPath).catch(console.warn);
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
        saveCourseButton.textContent = editingCourse
            ? "Guardar alterações"
            : "Guardar curso";
    }
});

async function toggleCourse(course) {
    const { error } = await supabaseClient
        .from("courses")
        .update({ is_published: !course.is_published })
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

    if (editingCourse?.id === course.id) {
        resetCourseForm();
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
            button("Editar", "admin-button secondary", () => editPaymentSetting(p)),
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
    $("paymentActive").checked = Boolean(p.is_active);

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
        msg("Indique o IBAN ou o número da conta.", "error");
        return;
    }

    if (
        payload.method === "multicaixa_express" &&
        !payload.phone_number
    ) {
        msg("Indique o número do Multicaixa Express.", "error");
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
        $("savePaymentButton").textContent = "Guardar método de pagamento";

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

function pickEnrollmentPayment(payments, enrollmentId) {
    const matches = (payments || []).filter(p => p.enrollment_id === enrollmentId);
    if (!matches.length) return null;
    return matches.find(p => p.status === "pending") || matches[0];
}

async function loadEnrollments() {
    enrollmentList.textContent = "A carregar inscrições...";

    const [
        { data: enrollments, error },
        { data: courses, error: courseError },
        { data: payments, error: paymentError }
    ] = await Promise.all([
        supabaseClient.from("enrollments").select("*").order("created_at", { ascending: false }),
        supabaseClient.from("courses").select("id,title"),
        supabaseClient.from("payments").select("*").order("created_at", { ascending: false })
    ]);

    if (error) {
        enrollmentList.textContent = error.message;
        msg("Erro nas inscrições: " + error.message, "error");
        return;
    }

    if (courseError) {
        msg("Erro ao consultar cursos: " + courseError.message, "error");
        return;
    }

    if (paymentError) {
        msg("Erro ao consultar pagamentos: " + paymentError.message, "error");
        return;
    }

    const courseMap = new Map((courses || []).map(c => [c.id, c.title]));

    enrollmentList.replaceChildren();

    if (!enrollments?.length) {
        enrollmentList.textContent = "Ainda não existem inscrições.";
        return;
    }

    for (const enrollment of enrollments) {
        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        const payment = pickEnrollmentPayment(payments, enrollment.id);

        info.append(
            element("h3", "", courseMap.get(enrollment.course_id) || "Curso"),
            element("p", "", "Membro: " + enrollment.user_id),
            element("p", "", "Estado da inscrição: " + enrollment.status),
            element(
                "p", "",
                payment
                    ? "Pagamento: " + payment.status + " | " + payment.amount + " Kz"
                    : "Sem pagamento registado"
            )
        );

        if (payment) {
            info.append(element("p", "", "Método: " + payment.method));
        }

        if (payment?.admin_note) {
            info.append(element("p", "", "Observação: " + payment.admin_note));
        }

        if (payment?.proof_path) {
            actions.append(
                button("Ver comprovativo", "admin-button secondary", async () => {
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
                button("Aprovar pagamento", "admin-button", () => approvePayment(payment, enrollment)),
                button("Rejeitar pagamento", "admin-button danger", () => rejectPayment(payment))
            );
        }

        item.append(info, actions);
        enrollmentList.appendChild(item);
    }
}

async function approvePayment(payment, enrollment) {
    if (!confirm("Confirma que recebeu este pagamento?")) return;

    try {
        const { data: updatedPayment, error: paymentError } = await supabaseClient
            .from("payments")
            .update({
                status: "approved",
                validated_by: user.id,
                validated_at: new Date().toISOString()
            })
            .eq("id", payment.id)
            .eq("status", "pending")
            .select("id")
            .maybeSingle();

        if (paymentError) throw paymentError;
        if (!updatedPayment) {
            msg("Este pagamento já não está pendente.", "info");
            await loadEnrollments();
            return;
        }

        const { error: enrollmentError } = await supabaseClient
            .from("enrollments")
            .update({ status: "approved" })
            .eq("id", enrollment.id);

        if (enrollmentError) throw enrollmentError;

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
        await Promise.all([loadEnrollments(), loadMembers()]);
    } catch (e) {
        msg(
            "Erro ao concluir aprovação: " + e.message +
            ". Confirme o estado do pagamento e do acesso antes de repetir.",
            "error"
        );
    }
}

async function rejectPayment(payment) {
    const note = prompt("Indique o motivo da rejeição:");
    if (note === null) return;

    const trimmedNote = note.trim();
    if (!trimmedNote) {
        msg("Indique um motivo válido para rejeitar o pagamento.", "error");
        return;
    }

    const { data: updated, error } = await supabaseClient
        .from("payments")
        .update({
            status: "rejected",
            admin_note: trimmedNote,
            validated_by: user.id,
            validated_at: new Date().toISOString()
        })
        .eq("id", payment.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

    if (error) {
        msg("Erro ao rejeitar pagamento: " + error.message, "error");
        return;
    }

    if (!updated) {
        msg("Este pagamento já não está pendente.", "info");
        await loadEnrollments();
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

    const [
        { data: members, error },
        { data: accesses, error: accessError },
        { data: courses, error: coursesError }
    ] = await Promise.all([
        supabaseClient.from("profiles").select("id,full_name,role").order("full_name"),
        supabaseClient.from("course_access").select("*"),
        supabaseClient.from("courses").select("id,title")
    ]);

    if (error) {
        memberList.textContent = error.message;
        msg("Erro ao carregar membros: " + error.message, "error");
        return;
    }

    if (accessError) {
        memberList.textContent = accessError.message;
        return;
    }

    if (coursesError) {
        msg("Erro ao consultar cursos: " + coursesError.message, "error");
        return;
    }

    const courseMap = new Map((courses || []).map(c => [c.id, c.title]));
    memberList.replaceChildren();

    for (const member of members || []) {
        if (member.role === "admin") continue;

        const item = element("article", "admin-item");
        const info = element("div");
        const actions = element("div", "admin-actions");

        const memberAccess = (accesses || []).filter(a => a.user_id === member.id);

        info.append(
            element("h3", "", member.full_name || "Membro"),
            element("p", "", "ID: " + member.id),
            element("p", "", "Cursos com acesso: " + memberAccess.length)
        );

        for (const access of memberAccess) {
            info.append(
                element("p", "admin-status", courseMap.get(access.course_id) || "Curso")
            );

            actions.append(
                button("Revogar acesso", "admin-button danger", async () => {
                    if (!confirm("Revogar o acesso deste membro ao curso?")) return;

                    const { error: revokeError } = await supabaseClient
                        .from("course_access")
                        .delete()
                        .eq("id", access.id);

                    if (revokeError) {
                        msg("Erro ao revogar acesso: " + revokeError.message, "error");
                        return;
                    }

                    msg("Acesso revogado. Verifique a inscrição se precisar de alterar o estado.");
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
