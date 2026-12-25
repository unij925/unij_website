
document.addEventListener("DOMContentLoaded", async () => {

    const $ = id => document.getElementById(id);
    const memberTabs = document.querySelectorAll("[data-member-tab]");

    const memberName = $("memberName");
    const memberPersonalContent = $("memberPersonalContent");
    const memberNotificationCount = $("memberNotificationCount");
    const logoutButton = $("logoutButton");

    const articleSearch = $("memberArticleSearch");
    const articleGrid = $("memberArticleGrid");
    const articleEmpty = $("memberArticleEmpty");
    const articleFilters = document.querySelectorAll(
        "[data-member-article-filter]"
    );

    const shelfSearch = $("memberShelfSearch");
    const shelfBooks = $("memberShelfBooks");
    const shelfEmpty = $("memberShelfEmpty");
    const shelfCount = $("memberShelfCount");
    const bookFilters = document.querySelectorAll(
        "[data-member-book-category]"
    );

    const dialog = $("memberArticleDialog");
    const dialogTitle = $("memberDialogTitle");
    const dialogImage = $("memberDialogImage");
    const dialogContent = $("memberDialogContent");
    const dialogPdf = $("memberDialogPdf");
// ====================================
// CURSOS DO MEMBRO
// ====================================

const courseFeedback = $("memberCourseFeedback");
const courseGrid = $("memberCourseGrid");

const requestedCourseId =
    new URLSearchParams(window.location.search).get("curso");

let memberEnrollments = [];
let memberCourses = [];
let paymentMethods = [];
let memberPayments = [];
    
    const BUCKET = "unij-private";
    const PROOFS_BUCKET = "unij-proofs";
    const PER_PAGE = 8;

    let currentArticleFilter = "todos";
    let currentBookFilter = "todos";

    let currentArticlePage = 1;
    let currentBookPage = 1;

    let articles = [];
    let books = [];


    // ======================================
    // PAGINAÇÃO
    // ======================================

    const articlePagination = document.createElement("div");
    articlePagination.className = "member-pagination";

    articleGrid.insertAdjacentElement(
        "afterend",
        articlePagination
    );

    const bookPagination = document.createElement("div");
    bookPagination.className = "member-pagination";

    shelfBooks.insertAdjacentElement(
        "afterend",
        bookPagination
    );

    const paginationStyle = document.createElement("style");

    paginationStyle.textContent = `
        .member-pagination {
            display:flex;
            justify-content:center;
            align-items:center;
            flex-wrap:wrap;
            gap:8px;
            margin:25px 0 35px;
        }

        .member-pagination button {
            min-width:38px;
            height:38px;
            padding:0 12px;
            border:1px solid #ddd;
            border-radius:6px;
            background:#fff;
            color:#333;
            cursor:pointer;
            font-size:13px;
        }

        .member-pagination button.active {
            background:#b5122b;
            border-color:#b5122b;
            color:#fff;
        }

        .member-pagination button:disabled {
            opacity:.4;
            cursor:not-allowed;
        }

        .member-pagination button:hover:not(:disabled) {
            border-color:#b5122b;
        }
    `;

    document.head.appendChild(paginationStyle);


    function renderPagination(container, currentPage, totalPages, onPageChange) {

        container.replaceChildren();

        if (totalPages <= 1) return;

        const previous = document.createElement("button");

        previous.textContent = "← Anterior";
        previous.disabled = currentPage === 1;

        previous.addEventListener("click", () => {
            onPageChange(currentPage - 1);
        });

        container.appendChild(previous);

        for (let i = 1; i <= totalPages; i++) {

            const button = document.createElement("button");

            button.textContent = i;

            if (i === currentPage) {
                button.classList.add("active");
                button.setAttribute("aria-current", "page");
            }

            button.addEventListener("click", () => {
                onPageChange(i);
            });

            container.appendChild(button);

        }

        const next = document.createElement("button");

        next.textContent = "Seguinte →";
        next.disabled = currentPage === totalPages;

        next.addEventListener("click", () => {
            onPageChange(currentPage + 1);
        });

        container.appendChild(next);

    }


    // ======================================
    // NORMALIZAÇÃO
    // ======================================

    function norm(value) {

        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();

    }


    // ======================================
    // CATEGORIAS DOS ARTIGOS
    // ======================================

    function articleSlug(category) {

        const value = norm(category);

        const map = {
            constitucional: "constitucional",
            penal: "penal",
            civil: "civil",
            academia: "academia",
            academico: "academia",
            comercial: "comercial",
            economia: "economia",
            economico: "economia",
            financas: "financas",
            administracao: "administracao",
            administrativo: "administracao",
            trabalho: "trabalho",
            outros: "outros"
        };

        return map[value] || "outros";

    }


    function articleCategoryLabel(category) {

        const labels = {
            constitucional: "DIREITO CONSTITUCIONAL",
            penal: "DIREITO PENAL",
            civil: "DIREITO CIVIL",
            academia: "VIDA ACADÉMICA",
            comercial: "DIREITO COMERCIAL",
            economia: "ECONOMIA",
            financas: "FINANÇAS",
            administracao: "DIREITO ADMINISTRATIVO",
            trabalho: "DIREITO DO TRABALHO",
            outros: "OUTROS TEMAS"
        };

        return labels[articleSlug(category)];

    }


    // ======================================
    // CATEGORIAS DOS LIVROS
    // ======================================

    function bookSlug(category) {

        const value = norm(category);

        if (value.includes("penal")) return "penal";
        if (value.includes("civil")) return "civil";

        if (value.includes("constitucional")) {
            return "constitucional";
        }

        if (value.includes("academ")) return "academico";
        if (value.includes("econom")) return "economia";

        if (value.includes("introducao")) {
            return "introducao ao estudo do direito";
        }

        return value || "outros";

    }


    function bookCategoryName(category) {

        return category || "Outros";

    }


    // ======================================
    // URL TEMPORÁRIA DO SUPABASE
    // ======================================

    async function signed(path) {

        if (!path) return null;

        const { data, error } = await supabaseClient
            .storage
            .from(BUCKET)
            .createSignedUrl(path, 3600);

        if (error) throw error;

        return data.signedUrl;

    }
// ====================================
// COPIAR DADOS DE PAGAMENTO
// ====================================

async function copyPaymentData(value, button) {
    if (!value) return;

    try {
        await navigator.clipboard.writeText(value);

        const original = button.textContent;

        button.textContent = "Copiado!";

        setTimeout(() => {
            button.textContent = original;
        }, 2000);

    } catch (error) {
        window.prompt(
            "Copie o dado abaixo:",
            value
        );
    }
}
    
    // ====================================
// MÉTODOS DE PAGAMENTO
// ====================================

async function loadPaymentMethods() {
    const { data, error } = await supabaseClient
        .from("payment_settings")
        .select(
            "id, method, provider, account_holder, " +
            "iban, account_number, phone_number, " +
            "instructions, is_active"
        )
        .eq("is_active", true)
        .order("created_at", {
            ascending: false
        });

    if (error) {
        throw error;
    }

    paymentMethods = data || [];
}
    function createPaymentSection(course, enrollment, user) {
    const section = document.createElement("div");
    section.className = "member-payment-section";

    const heading = document.createElement("h4");
    heading.textContent = "Informações de pagamento";

    const intro = document.createElement("p");
    intro.className = "member-payment-intro";
    intro.textContent =
        "Escolha um dos métodos disponíveis " +
        "para efectuar o pagamento.";

    section.append(heading, intro);
const enrollmentPayments =
    getEnrollmentPayments(enrollment.id);

const pendingPayment = enrollmentPayments.find(
    payment => payment.status === "pending"
);

if (pendingPayment) {
    const pendingMessage = document.createElement("p");

    pendingMessage.className = "member-payment-note";

    pendingMessage.textContent =
        "O seu comprovativo já foi enviado e " +
        "encontra-se em análise pela administração.";

    section.append(pendingMessage);

    return section;
}
    if (!paymentMethods.length) {
        const empty = document.createElement("p");

        empty.textContent =
            "Ainda não existem métodos de pagamento " +
            "disponíveis. Contacte a administração.";

        section.append(empty);

        return section;
    }
const methodLabel = document.createElement("label");
methodLabel.textContent = "Método utilizado no pagamento";

const methodSelect = document.createElement("select");
methodSelect.className = "member-payment-select";
methodSelect.required = true;

const defaultOption = document.createElement("option");
defaultOption.value = "";
defaultOption.textContent = "Seleccione o método de pagamento";

methodSelect.append(defaultOption);

paymentMethods.forEach(payment => {
    const option = document.createElement("option");

    option.value = payment.id;
    option.textContent = payment.provider || payment.method;

    methodSelect.append(option);
});

section.append(methodLabel, methodSelect);
    paymentMethods.forEach(payment => {
        const details = document.createElement("details");
        details.className = "member-payment-method";

        const summary = document.createElement("summary");

        summary.textContent =
            payment.provider || payment.method;

        details.append(summary);

        function addField(label, value, copyable = false) {
            if (!value) return;

            const field = document.createElement("div");
            field.className = "member-payment-field";

            const fieldLabel = document.createElement("small");
            fieldLabel.textContent = label;

            const fieldValue = document.createElement("span");
            fieldValue.textContent = value;

            field.append(fieldLabel, fieldValue);

            if (copyable) {
                const copyButton =
                    document.createElement("button");

                copyButton.type = "button";
                copyButton.className =
                    "member-payment-copy";
                copyButton.textContent = "Copiar";

                copyButton.addEventListener(
                    "click",
                    () => copyPaymentData(
                        value,
                        copyButton
                    )
                );

                field.append(copyButton);
            }

            details.append(field);
        }

        addField(
            "Titular",
            payment.account_holder
        );

        addField(
            "IBAN",
            payment.iban,
            true
        );

        addField(
            "Número de conta",
            payment.account_number,
            true
        );

        addField(
            "Número de telefone",
            payment.phone_number,
            true
        );

        addField(
            "Instruções",
            payment.instructions
        );

        section.append(details);
    });

    const note = document.createElement("p");
    note.className = "member-payment-note";
    note.textContent =
        "Após efectuar o pagamento, conserve o " +
        "comprovativo. O acesso ao curso será " +
        "concedido após a confirmação " +
        "do pagamento pela administração.";

    section.append(note);
const proofLabel = document.createElement("label");
proofLabel.textContent = "Comprovativo de pagamento";

const proofInput = document.createElement("input");

proofInput.type = "file";
proofInput.className = "member-payment-proof";
proofInput.accept = ".pdf,.jpg,.jpeg,.png";
proofInput.required = true;

const proofHelp = document.createElement("small");

proofHelp.textContent =
    "Formatos aceites: PDF, JPG ou PNG. " +
    "Tamanho máximo: 5 MB.";

section.append(
    proofLabel,
    proofInput,
    proofHelp
);
        const submitButton = document.createElement("button");

submitButton.type = "button";
submitButton.className = "member-payment-submit";
submitButton.textContent = "Enviar comprovativo";

const paymentFeedback = document.createElement("p");
paymentFeedback.className = "member-payment-feedback";

section.append(submitButton, paymentFeedback);
        submitButton.addEventListener("click", async () => {
    const file = proofInput.files[0];
    const paymentSettingId = methodSelect.value;

    paymentFeedback.textContent = "";

    if (!paymentSettingId) {
        paymentFeedback.textContent =
            "Seleccione o método de pagamento.";
        return;
    }

    if (!file) {
        paymentFeedback.textContent =
            "Seleccione o comprovativo de pagamento.";
        return;
    }

    const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png"
    ];

    if (!allowedTypes.includes(file.type)) {
        paymentFeedback.textContent =
            "Seleccione um ficheiro PDF, JPG ou PNG.";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        paymentFeedback.textContent =
            "O comprovativo não pode ultrapassar 5 MB.";
        return;
    }

    submitButton.disabled = true;

paymentFeedback.textContent =
    "A enviar o comprovativo...";

try {
    const extension = {
        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png"
    }[file.type];

    const proofPath =
        `${user.id}/${enrollment.id}/` +
        `${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } =
        await supabaseClient.storage
            .from(PROOFS_BUCKET)
            .upload(proofPath, file, {
                cacheControl: "3600",
                upsert: false,
                contentType: file.type
            });

    if (uploadError) throw uploadError;

    paymentFeedback.textContent =
        "Comprovativo carregado. A concluir o registo...";
    const { error: paymentError } =
    await supabaseClient.rpc("submit_unij_payment", {
        p_enrollment_id: enrollment.id,
        p_payment_setting_id: paymentSettingId,
        p_proof_path: proofPath
    });

if (paymentError) throw paymentError;

paymentFeedback.textContent =
    "Comprovativo enviado com sucesso. " +
    "O pagamento aguarda confirmação da administração.";

proofInput.value = "";
submitButton.disabled = true;
methodSelect.disabled = true;
proofInput.disabled = true;

try {
    await loadMemberCourses(user);
} catch (refreshError) {
    console.error(
        "Pagamento registado, mas a actualização visual falhou:",
        refreshError
    );

    paymentFeedback.textContent =
        "Comprovativo enviado com sucesso. " +
        "O pagamento aguarda confirmação da administração. " +
        "Actualize a página para consultar o estado.";
}
} catch (error) {
    console.error("Erro no pagamento:", error);

    paymentFeedback.textContent =
        "Não foi possível carregar o comprovativo: " +
        error.message;

} finally {
    submitButton.disabled = proofInput.disabled;
}
});
    return section;
}
// ====================================
// INSCRIÇÕES E CURSOS
// ====================================

function getCourseStatus(status) {
    const statuses = {
        pending_payment: "Pagamento pendente",
        awaiting_validation: "A aguardar validação",
        approved: "Inscrição aprovada",
        rejected: "Inscrição rejeitada",
        cancelled: "Inscrição cancelada"
    };

    return statuses[status] || "Estado desconhecido";
}


function formatCoursePrice(course) {
    const price = Number(course.price || 0);

    return new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: course.currency || "AOA"
    }).format(price);
}


function clearRequestedCourse() {
    const url = new URL(window.location.href);

    url.searchParams.delete("curso");

    window.history.replaceState(
        {},
        "",
        url.toString()
    );
}

    function getEnrollmentPayments(enrollmentId) {
    return memberPayments.filter(
        payment => payment.enrollment_id === enrollmentId
    );
    }

function createCourseCard(course, enrollment, user) {
    const card = document.createElement("article");
    card.className = "member-course-card";

    const title = document.createElement("h3");
    title.textContent = course.title;

    const description = document.createElement("p");
    description.className = "member-course-description";
    description.textContent =
        course.description || "Sem descrição disponível.";

    const details = document.createElement("div");
    details.className = "member-course-details";

    const duration = document.createElement("span");
    duration.textContent =
        "Duração: " + (course.duration || "A definir");

    const price = document.createElement("strong");
    price.textContent = formatCoursePrice(course);

    details.append(duration, price);

    const status = document.createElement("div");
    status.className = "member-course-status";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "member-course-button";

    if (enrollment) {
        status.textContent =
            getCourseStatus(enrollment.status);

        status.dataset.status = enrollment.status;

        if (enrollment.status === "approved") {
            button.textContent = "Curso aprovado";
        } else {
            button.textContent = "Inscrição registada";
        }

        button.disabled = true;

    } else {
        status.textContent = "Inscrição não concluída";
        status.dataset.status = "new";

        button.textContent = "Completar inscrição";

        button.addEventListener("click", () => {
            completeCourseEnrollment(
                course,
                user,
                button
            );
        });
    }

   card.append(
    title,
    message,
    date,
    status
);

// Botão para marcar como lida
if (!notification.is_read) {

    const readButton = document.createElement("button");

    readButton.type = "button";
    readButton.className = "notification-read-btn";
    readButton.textContent = "Marcar como lida";

    readButton.addEventListener("click", async () => {

        readButton.disabled = true;
        readButton.textContent = "A actualizar...";

        try {

            const { error } = await supabaseClient
                .from("member_notifications")
                .update({
                    is_read: true
                })
                .eq("id", notification.id)
                .eq("member_id", user.id);

            if (error) throw error;

            notification.is_read = true;

            card.classList.remove("unread");
            status.textContent = "Lida";
            readButton.remove();

        } catch (error) {

            console.error("Erro ao actualizar notificação:", error);

            readButton.disabled = false;
            readButton.textContent = "Marcar como lida";

            alert("Não foi possível marcar a notificação como lida.");

        }

    });

    card.appendChild(readButton);

}

    if (
    enrollment &&
    (
        enrollment.status === "pending_payment" ||
        enrollment.status === "rejected"
    )
) {
    const paymentSection = createPaymentSection(
        course,
        enrollment,
        user
    );

    card.append(paymentSection);
    }



return card;
}


function renderMemberCourses(user) {
    courseGrid.replaceChildren();

    if (!memberCourses.length) {
        courseFeedback.textContent =
            "Ainda não possui inscrições em cursos.";

        return;
    }

    memberCourses.forEach(course => {
        const enrollment = memberEnrollments.find(
            item => item.course_id === course.id
        );

        const card = createCourseCard(
            course,
            enrollment,
            user
        );

        courseGrid.append(card);
    });
}


async function completeCourseEnrollment(
    course,
    user,
    button
) {
    button.disabled = true;
    button.textContent = "A processar inscrição...";

    try {
        // Confirmar se a inscrição já existe
        const { data: existing, error: checkError } =
            await supabaseClient
                .from("enrollments")
                .select("id")
                .eq("course_id", course.id)
                .eq("user_id", user.id)
                .maybeSingle();

        if (checkError) throw checkError;

        if (!existing) {
            const { error: insertError } =
                await supabaseClient
                    .from("enrollments")
                    .insert({
                        course_id: course.id,
                        user_id: user.id,
                        status: "pending_payment"
                    });

            if (
                insertError &&
                insertError.code !== "23505"
            ) {
                throw insertError;
            }
        }

        clearRequestedCourse();

        await loadMemberCourses(user);

        courseFeedback.textContent =
            "Inscrição registada com sucesso. " +
            "O pagamento encontra-se pendente.";

    } catch (error) {
        console.error(
            "Erro ao concluir inscrição:",
            error
        );

        courseFeedback.textContent =
            "Não foi possível concluir a inscrição: " +
            error.message;

        button.disabled = false;
        button.textContent = "Tentar novamente";
    }
}


async function loadMemberCourses(user) {
    if (!courseFeedback || !courseGrid) {
        console.warn(
            "A secção dos cursos não foi encontrada."
        );
        return;
    }

    courseFeedback.textContent =
        "A carregar os seus cursos...";

    courseGrid.replaceChildren();

    try {
        // 1. Obter inscrições do membro
        const {
            data: enrollments,
            error: enrollmentError
        } = await supabaseClient
            .from("enrollments")
            .select("id, course_id, status, created_at")
            .eq("user_id", user.id)
            .order("created_at", {
                ascending: false
            });

        if (enrollmentError) throw enrollmentError;

        memberEnrollments = enrollments || [];

        const { data: payments, error: paymentError } =
    await supabaseClient
        .from("payments")
        .select(`
            id,
            enrollment_id,
            method,
            payment_setting_id,
            amount,
            status,
            proof_path,
            admin_note,
            created_at
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

if (paymentError) throw paymentError;

memberPayments = payments || [];

        // 2. Reunir os cursos das inscrições
        const courseIds = memberEnrollments.map(
            item => item.course_id
        );

        // Validar o identificador recebido no endereço
        const validRequestedCourse =
            requestedCourseId &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                .test(requestedCourseId);

        if (validRequestedCourse) {
            courseIds.push(requestedCourseId);
        }

        const uniqueIds = [...new Set(courseIds)];

        if (!uniqueIds.length) {
            memberCourses = [];

            renderMemberCourses(user);

            if (requestedCourseId) {
                courseFeedback.textContent =
                    "O curso seleccionado não é válido.";
            }

            return;
        }

        // 3. Obter os dados dos cursos
        const {
            data: courses,
            error: courseError
        } = await supabaseClient
            .from("courses")
            .select(
                "id, title, description, duration, price, currency"
            )
            .in("id", uniqueIds)
            .eq("is_published", true);

        if (courseError) throw courseError;

        memberCourses = courses || [];

        // Colocar o curso seleccionado no início
        if (validRequestedCourse) {
            memberCourses.sort((a, b) => {
                if (a.id === requestedCourseId) return -1;
                if (b.id === requestedCourseId) return 1;
                return 0;
            });
        }

        // 4. Apresentar os cursos
        renderMemberCourses(user);

        const selectedCourse = memberCourses.find(
            course => course.id === requestedCourseId
        );

        if (requestedCourseId && !validRequestedCourse) {
            courseFeedback.textContent =
                "O identificador do curso não é válido.";

        } else if (
            validRequestedCourse &&
            !selectedCourse
        ) {
            courseFeedback.textContent =
                "O curso seleccionado não está disponível.";

        } else if (selectedCourse) {
            const alreadyEnrolled =
                memberEnrollments.some(
                    item =>
                        item.course_id ===
                        selectedCourse.id
                );

            courseFeedback.textContent =
                alreadyEnrolled
                    ? "Já possui uma inscrição neste curso."
                    : "Conclua a sua inscrição no curso seleccionado.";

        } else if (memberCourses.length) {
            courseFeedback.textContent =
                "Consulte abaixo as suas inscrições.";
        }

    } catch (error) {
        console.error(
            "Erro ao carregar cursos:",
            error
        );

        courseFeedback.textContent =
            "Não foi possível carregar os cursos: " +
            error.message;
    }
}

    // ======================================
    // PROTECÇÃO DA PÁGINA
    // ======================================

    async function verifyMember() {

        if (typeof supabaseClient === "undefined") {
            throw new Error("A ligação ao Supabase não foi inicializada.");
        }

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
    const destino = new URL(
        "./login.html",
        window.location.href
    );

    const curso = new URLSearchParams(
        window.location.search
    ).get("curso");

    if (curso) {
        destino.searchParams.set("curso", curso);
    }

    window.location.replace(destino.toString());
    return null;
}

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("full_name, role, avatar_url")
                .eq("id", user.id)
                .single();

        if (profileError) {

            console.error("Erro ao carregar perfil:", profileError);

            memberName.textContent = user.email;
        } else {

            memberName.textContent =
    profile.full_name || user.email;

      const memberHeaderAvatar = $("memberHeaderAvatar");

if (memberHeaderAvatar) {
    memberHeaderAvatar.src =
        profile.avatar_url ||
        "https://ui-avatars.com/api/?name=UniJ&background=f3eeee&color=b5122b&size=100";
}
        }

        return user;

    }


async function showMemberProfile(user) {

    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("full_name, phone, avatar_url")
        .eq("id", user.id)
        .single();

    if (error) {
        console.error("Erro ao carregar perfil:", error);
        memberPersonalContent.textContent =
            "Não foi possível carregar o perfil.";
        return;
    }

    // ESTILOS DO PERFIL

    if (!$("memberProfileStyles")) {
        const style = document.createElement("style");
        style.id = "memberProfileStyles";

        style.textContent = `
            .member-profile-section {
                max-width: 850px;
                margin: 0 auto 30px;
                padding: 28px;
                background: #fff;
                border: 1px solid #e9e9e9;
                border-radius: 14px;
                box-shadow: 0 5px 20px rgba(0,0,0,.04);
            }

            .member-profile-section h3 {
                margin: 0 0 22px;
                color: #171717;
                font-size: 22px;
            }

            .member-profile-photo-area {
                display: flex;
                align-items: center;
                gap: 20px;
                margin-bottom: 28px;
                padding-bottom: 24px;
                border-bottom: 1px solid #eee;
            }

            .member-profile-avatar {
                width: 105px;
                height: 105px;
                flex-shrink: 0;
                border-radius: 50%;
                object-fit: cover;
                background: #f3eeee;
                border: 3px solid #f0dfe2;
            }

            .member-profile-photo-info p {
                color: #666;
                font-size: 13px;
                line-height: 1.6;
            }

            .member-profile-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 20px;
            }

            .member-profile-field {
                display: flex;
                flex-direction: column;
                gap: 8px;
                min-width: 0;
            }

            .member-profile-field label {
                color: #333;
                font-size: 13px;
                font-weight: 700;
            }

            .member-profile-field input {
                width: 100%;
                min-height: 44px;
                padding: 11px 13px;
                border: 1px solid #ddd;
                border-radius: 7px;
                font: inherit;
                box-sizing: border-box;
                outline: none;
            }

            .member-profile-field input:focus {
                border-color: #b5122b;
            }

            .member-profile-button {
                margin-top: 18px;
                padding: 11px 18px;
                border: 0;
                border-radius: 6px;
                background: #b5122b;
                color: #fff;
                font-weight: 700;
                cursor: pointer;
            }

            .member-profile-button:hover {
                background: #800d20;
            }

            .member-profile-button:disabled {
                opacity: .6;
                cursor: wait;
            }

            .member-profile-subsection {
                margin-top: 30px;
                padding-top: 25px;
                border-top: 1px solid #eee;
            }

            .member-profile-subsection h4 {
                margin: 0 0 16px;
                font-size: 17px;
            }

            .member-profile-feedback {
                margin-top: 14px;
                font-size: 13px;
                line-height: 1.6;
                color: #555;
            }

            .member-profile-help {
                color: #777;
                font-size: 12px;
                line-height: 1.5;
            }

            @media (max-width: 600px) {
                .member-profile-section {
                    padding: 19px 15px;
                }

                .member-profile-grid {
                    grid-template-columns: 1fr;
                    gap: 15px;
                }

                .member-profile-photo-area {
                    align-items: flex-start;
                    gap: 14px;
                }

                .member-profile-avatar {
                    width: 82px;
                    height: 82px;
                }

                .member-profile-section h3 {
                    font-size: 19px;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // PROTEGER OS VALORES APRESENTADOS NO HTML

    const escapeHTML = value => String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const avatarPlaceholder =
        "https://ui-avatars.com/api/?name=UniJ&background=f3eeee&color=b5122b&size=200";

    memberPersonalContent.innerHTML = `
        <section class="member-profile-section">

            <h3>Meu perfil</h3>

            <div class="member-profile-photo-area">

                <img
                    id="memberProfileAvatar"
                    class="member-profile-avatar"
                    src="${escapeHTML(profile.avatar_url || avatarPlaceholder)}"
                    alt="Fotografia do membro"
                >

                <div class="member-profile-photo-info">

                    <strong>Fotografia de perfil</strong>

                    <p>
                        Escolha uma fotografia para personalizar
                        a sua conta. Formatos JPG, PNG ou WebP.
                        Máximo de 2 MB.
                    </p>

                    <input
                        type="file"
                        id="memberProfilePhoto"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                    >

                    <button
                        type="button"
                        class="member-profile-button"
                        id="memberProfilePhotoButton"
                    >
                        Alterar fotografia
                    </button>

                </div>

            </div>

            <form id="memberProfileForm">

                <div class="member-profile-grid">

                    <div class="member-profile-field">

                        <label for="memberProfileName">
                            Nome completo
                        </label>

                        <input
                            type="text"
                            id="memberProfileName"
                            value="${escapeHTML(profile.full_name)}"
                            maxlength="150"
                            required
                        >

                    </div>

                    <div class="member-profile-field">

                        <label for="memberProfilePhone">
                            Número de telefone
                        </label>

                        <input
                            type="tel"
                            id="memberProfilePhone"
                            value="${escapeHTML(profile.phone)}"
                            placeholder="Ex.: 923 000 000"
                            maxlength="30"
                        >

                    </div>

                </div>

                <button
                    type="submit"
                    class="member-profile-button"
                    id="memberProfileSave"
                >
                    Guardar dados pessoais
                </button>

                <p
                    id="memberProfileFeedback"
                    class="member-profile-feedback"
                ></p>

            </form>

            <div class="member-profile-subsection">

                <h4>Segurança e acesso</h4>

                <form id="memberEmailForm">

                    <div class="member-profile-field">

                        <label for="memberProfileEmail">
                            Endereço de e-mail
                        </label>

                        <input
                            type="email"
                            id="memberProfileEmail"
                            value="${escapeHTML(user.email)}"
                            required
                        >

                        <small class="member-profile-help">
                            A alteração do e-mail poderá exigir
                            confirmação através de uma mensagem
                            enviada para o novo endereço.
                        </small>

                    </div>

                    <button
                        type="submit"
                        class="member-profile-button"
                        id="memberEmailSave"
                    >
                        Actualizar e-mail
                    </button>

                    <p
                        id="memberEmailFeedback"
                        class="member-profile-feedback"
                    ></p>

                </form>

            </div>

        </section>
    `;

    // GUARDAR NOME E TELEFONE

    const profileForm = $("memberProfileForm");
    const profileFeedback = $("memberProfileFeedback");
    const profileSave = $("memberProfileSave");

    profileForm.addEventListener("submit", async event => {

        event.preventDefault();

        const newName = $("memberProfileName").value.trim();
        const newPhone = $("memberProfilePhone").value.trim();

        if (!newName) {
            profileFeedback.textContent =
                "Introduza o seu nome completo.";
            return;
        }

        profileSave.disabled = true;
        profileSave.textContent = "A guardar...";

        const { error: updateError } = await supabaseClient
            .from("profiles")
            .update({
                full_name: newName,
                phone: newPhone || null
            })
            .eq("id", user.id);

        profileSave.disabled = false;
        profileSave.textContent = "Guardar dados pessoais";

        if (updateError) {
            console.error("Erro ao actualizar perfil:", updateError);

            profileFeedback.textContent =
                "Não foi possível actualizar os dados.";
            return;
        }

        memberName.textContent = newName;

        profileFeedback.textContent =
            "Dados pessoais actualizados com sucesso.";

    });

    // ALTERAR E-MAIL

    const emailForm = $("memberEmailForm");
    const emailFeedback = $("memberEmailFeedback");
    const emailSave = $("memberEmailSave");

    emailForm.addEventListener("submit", async event => {

        event.preventDefault();

        const newEmail = $("memberProfileEmail").value.trim();

        if (!newEmail) {
            emailFeedback.textContent =
                "Introduza um endereço de e-mail válido.";
            return;
        }

        if (newEmail.toLowerCase() === user.email.toLowerCase()) {
            emailFeedback.textContent =
                "Este já é o endereço de e-mail actual.";
            return;
        }

        emailSave.disabled = true;
        emailSave.textContent = "A processar...";

        const { error: emailError } =
            await supabaseClient.auth.updateUser({
                email: newEmail
            });

        emailSave.disabled = false;
        emailSave.textContent = "Actualizar e-mail";

        if (emailError) {
            console.error("Erro ao alterar e-mail:", emailError);

            emailFeedback.textContent =
                "Não foi possível solicitar a alteração: " +
                emailError.message;
            return;
        }

        emailFeedback.textContent =
            "Pedido enviado. Verifique o novo endereço " +
            "de e-mail para concluir a confirmação, " +
            "conforme as definições de autenticação da UniJ.";

    });

    // PRÉ-VISUALIZAR E CARREGAR FOTOGRAFIA

    const photoInput = $("memberProfilePhoto");
    const photoButton = $("memberProfilePhotoButton");
    const avatar = $("memberProfileAvatar");

    photoButton.addEventListener("click", () => {
        photoInput.click();
    });

    photoInput.addEventListener("change", async () => {

        const file = photoInput.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Seleccione uma imagem JPG, PNG ou WebP.");
            photoInput.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert("A fotografia não pode ultrapassar 2 MB.");
            photoInput.value = "";
            return;
        }

        const previousPhoto = avatar.src;
        const previewURL = URL.createObjectURL(file);

        avatar.src = previewURL;

        photoButton.disabled = true;
        photoButton.textContent = "A carregar...";

        try {

            const { error: uploadError } =
                await supabaseClient.storage
                    .from("unij-avatars")
                    .upload(
    `${user.id}/avatar.${file.name.split(".").pop().toLowerCase()}`,
    file,
                        {
                            upsert: true,
                            contentType: file.type,
                            cacheControl: "3600"
                        }
                    );

            if (uploadError) throw uploadError;

            const { data: publicData } =
                supabaseClient.storage
                    .from("unij-avatars")
.getPublicUrl(
    `${user.id}/avatar.${file.name.split(".").pop().toLowerCase()}`
);
            const avatarURL = publicData.publicUrl +
                "?v=" + Date.now();

            const { error: avatarError } =
                await supabaseClient
                    .from("profiles")
                    .update({
                        avatar_url: publicData.publicUrl
                    })
                    .eq("id", user.id);

            if (avatarError) throw avatarError;

            avatar.src = avatarURL;
            const headerAvatar = $("memberHeaderAvatar");

if (headerAvatar) {
    headerAvatar.src = avatarURL;
}

            alert("Fotografia actualizada com sucesso.");

        } catch (error) {

            console.error("Erro ao carregar fotografia:", error);

            avatar.src = previousPhoto;

            alert(
                "Não foi possível actualizar a fotografia: " +
                error.message
            );

        } finally {

            URL.revokeObjectURL(previewURL);

            photoButton.disabled = false;
            photoButton.textContent = "Alterar fotografia";
            photoInput.value = "";

        }

    });

}// NOTIFICAÇÕES DO MEMBRO
async function showMemberNotifications(user) {

    memberPersonalContent.innerHTML = `
        <div class="member-notifications">
            <h3>As minhas notificações</h3>
            <p>A carregar notificações...</p>
        </div>
    `;

    const container = memberPersonalContent.querySelector(
        ".member-notifications"
    );

    try {

        const { data, error } = await supabaseClient
            .from("member_notifications")
            .select("id, title, message, type, is_read, created_at")
            .eq("member_id", user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        // Evita alterar o conteúdo se o membro
        // já tiver aberto outro separador.
        if (!container.isConnected) return;

        container.innerHTML = `
            <h3>As minhas notificações</h3>
        `;

        if (!data || data.length === 0) {

            const empty = document.createElement("p");
            empty.textContent = "Ainda não tens notificações.";
            container.appendChild(empty);

            return;
        }

        data.forEach(notification => {

            const card = document.createElement("article");

            card.className = notification.is_read
                ? "notification-card"
                : "notification-card unread";

            const title = document.createElement("h4");
            title.textContent = notification.title;

            const message = document.createElement("p");
            message.textContent = notification.message;

            const date = document.createElement("small");

            date.textContent = new Date(
                notification.created_at
            ).toLocaleString("pt-PT", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });

            const status = document.createElement("span");

            status.className = "notification-status";

            status.textContent = notification.is_read
                ? "Lida"
                : "Nova";

            card.append(
                title,
                message,
                date,
                status
            );

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Erro ao carregar notificações:", error);

        if (container.isConnected) {
            container.innerHTML = `
                <h3>As minhas notificações</h3>
                <p>Não foi possível carregar as notificações.</p>
            `;
        }

    }

}
    // CONTADOR DE NOTIFICAÇÕES NÃO LIDAS
async function updateNotificationCount(user) {

    if (!memberNotificationCount) return;

    try {

        const { count, error } = await supabaseClient
            .from("member_notifications")
            .select("id", {
                count: "exact",
                head: true
            })
            .eq("member_id", user.id)
            .eq("is_read", false);

        if (error) throw error;

        memberNotificationCount.textContent = count;
        memberNotificationCount.hidden = !count;

    } catch (error) {

        console.error("Erro no contador de notificações:", error);

    }

}

    // ======================================
    // JANELA DOS ARTIGOS
    // ======================================

    async function openArticle(article) {

        dialogTitle.textContent = article.title || "Artigo UniJ";

        dialogContent.replaceChildren();

        dialogPdf.hidden = true;
        dialogPdf.removeAttribute("href");

        dialogImage.hidden = true;
        dialogImage.removeAttribute("src");

        if (article.image_path) {

            try {

                dialogImage.src = await signed(article.image_path);
                dialogImage.alt = "Imagem de " + article.title;
                dialogImage.hidden = false;

            } catch (error) {

                console.warn("Imagem indisponível:", error);

            }

        }

        const paragraphs = String(article.content || "")
            .split(/\n+/)
            .map(text => text.trim())
            .filter(Boolean);

        const content = paragraphs.length
            ? paragraphs
            : [
                article.description ||
                "Este artigo ainda não possui conteúdo disponível."
            ];

        content.forEach(text => {

            const p = document.createElement("p");
            p.textContent = text;

            dialogContent.appendChild(p);

        });

        if (article.file_path) {

            try {

                dialogPdf.href = await signed(article.file_path);
                dialogPdf.hidden = false;

            } catch (error) {

                console.warn("PDF indisponível:", error);

            }

        }

        if (dialog.showModal) {
            dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }

    }


    $("memberDialogClose").addEventListener("click", () => {

        if (dialog.close) {
            dialog.close();
        } else {
            dialog.removeAttribute("open");
        }

    });


    dialog.addEventListener("click", event => {

        if (event.target === dialog && dialog.close) {
            dialog.close();
        }

    });


    // ======================================
    // CARTÕES DOS ARTIGOS
    // ======================================

    function makeArticleCard(article) {

        const card = document.createElement("article");

        card.className = "member-article-card";
        card.dataset.category = articleSlug(article.category);

        card.dataset.search = [
            article.title,
            article.description,
            article.category,
            article.content
        ].join(" ");

        const art = document.createElement("div");
        art.className = "member-article-art";

        const label = document.createElement("span");
        label.className = "member-article-label";
        label.textContent = articleCategoryLabel(article.category);

        const placeholder = document.createElement("div");
        placeholder.className = "member-article-placeholder";
        placeholder.textContent = "UNIJ";

        art.appendChild(placeholder);
        art.appendChild(label);

        if (article.image_path) {

            art.classList.add("has-photo");

            const image = document.createElement("img");

            image.alt = "Fotografia de " + article.title;
            image.loading = "lazy";

            art.insertBefore(image, label);

            signed(article.image_path)
                .then(url => {
                    image.src = url;
                })
                .catch(error => {

                    console.warn("Capa indisponível:", error);

                    image.remove();
                    art.classList.remove("has-photo");

                });

        }

        const body = document.createElement("div");
        body.className = "member-article-body";

        const meta = document.createElement("div");
        meta.className = "member-article-meta";
        meta.textContent = "ARTIGO PUBLICADO";

        const title = document.createElement("h3");
        title.textContent = article.title;

        const description = document.createElement("p");

        description.textContent =
            article.description ||
            "Consulte este artigo e aprofunde os seus conhecimentos.";

        const button = document.createElement("button");

        button.type = "button";
        button.className = "member-read-more";
        button.textContent = "Ler artigo →";

        button.addEventListener("click", () => {
            openArticle(article);
        });

        body.append(meta, title, description, button);

        card.append(art, body);

        return card;

    }


    // ======================================
    // FILTRAR E PAGINAR ARTIGOS
    // ======================================

    function filterArticles() {

        const term = norm(articleSearch.value);

        const allCards = Array.from(
            articleGrid.querySelectorAll(".member-article-card")
        );

        const matchingCards = allCards.filter(card => {

            const matchesCategory =
                currentArticleFilter === "todos" ||
                card.dataset.category === currentArticleFilter;

            const matchesSearch = norm(
                card.dataset.search + " " + card.textContent
            ).includes(term);

            return matchesCategory && matchesSearch;

        });

        const total = matchingCards.length;

        const totalPages = Math.ceil(total / PER_PAGE);

        currentArticlePage = Math.min(
            currentArticlePage,
            Math.max(1, totalPages)
        );

        const start = (currentArticlePage - 1) * PER_PAGE;

        const visibleCards = new Set(
            matchingCards.slice(start, start + PER_PAGE)
        );

        allCards.forEach(card => {
            card.hidden = !visibleCards.has(card);
        });

        articleEmpty.hidden = total !== 0;

        if (total === 0) {

            articleEmpty.textContent = articles.length
                ? "Não encontrámos artigos com esses termos. Experimente outra pesquisa."
                : "Ainda não existem artigos publicados.";

        }

        renderPagination(
            articlePagination,
            currentArticlePage,
            totalPages,
            page => {
                currentArticlePage = page;
                filterArticles();
            }
        );

    }


    articleSearch.addEventListener("input", () => {

        currentArticlePage = 1;
        filterArticles();

    });


    articleFilters.forEach(button => {

        button.addEventListener("click", () => {

            currentArticleFilter =
                button.dataset.memberArticleFilter === "todos"
                    ? "todos"
                    : articleSlug(button.dataset.memberArticleFilter);

            currentArticlePage = 1;

            articleFilters.forEach(item => {

                const active = item === button;

                item.classList.toggle("selected", active);
                item.setAttribute("aria-pressed", String(active));

            });

            filterArticles();

        });

    });


    // ======================================
    // CARREGAR ARTIGOS
    // ======================================

    async function loadArticles() {

        const { data, error } = await supabaseClient
            .from("contents")
            .select(`
                id,
                title,
                description,
                category,
                content,
                file_path,
                image_path,
                created_at
            `)
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        articles = data || [];

        articleGrid.replaceChildren();

        articles.forEach(article => {

            articleGrid.appendChild(makeArticleCard(article));

        });

        currentArticlePage = 1;
        filterArticles();

    }


    // ======================================
    // CRIAR CARTÃO DOS LIVROS
    // ======================================

    function makeBookCard(book) {

        const card = document.createElement("article");

        card.className = "member-book";
        card.dataset.category = bookSlug(book.category);

        card.dataset.search = [
            book.title,
            book.author,
            book.description,
            book.category
        ].join(" ");

        const cover = document.createElement("div");
        cover.className = "member-book-cover";

        if (book.cover_path) {

            const image = document.createElement("img");

            image.alt = "Capa de " + book.title;
            image.loading = "lazy";

            cover.appendChild(image);

            signed(book.cover_path)
                .then(url => {
                    image.src = url;
                })
                .catch(error => {

                    console.warn("Capa indisponível:", error);

                    cover.textContent = "UNIJ · BIBLIOTECA JURÍDICA";

                });

        } else {

            cover.textContent = "UNIJ · BIBLIOTECA JURÍDICA";

        }

        const info = document.createElement("div");
        info.className = "member-book-info";

        const category = document.createElement("span");
        category.className = "member-book-category";

        category.textContent =
            bookCategoryName(book.category).toUpperCase();

        const title = document.createElement("h4");
        title.textContent = book.title;

        const description = document.createElement("p");

        description.textContent =
            book.description ||
            "Obra de " + (book.author || "autor não indicado") + ".";

        const link = document.createElement("a");

        link.className = "member-book-download";
        link.href = "#";
        link.textContent = "Preparar PDF ↓";

        link.addEventListener("click", async event => {

            event.preventDefault();

            if (!book.file_path) {
                link.textContent = "PDF indisponível";
                return;
            }

            link.textContent = "A preparar...";

            try {

                const url = await signed(book.file_path);

                link.href = url;
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Abrir / descarregar PDF ↓";

            } catch (error) {

                console.error("Erro ao preparar PDF:", error);

                link.textContent = "PDF indisponível";

            }

        });

        info.append(category, title, description, link);

        card.append(cover, info);

        return card;

    }


    // ======================================
    // FILTRAR E PAGINAR LIVROS
    // ======================================

    function filterBooks() {

        const term = norm(shelfSearch.value);

        const allCards = Array.from(
            shelfBooks.querySelectorAll(".member-book")
        );

        const matchingCards = allCards.filter(card => {

            const category = card.dataset.category;

            const categoryOK =
                currentBookFilter === "todos" ||
                category === currentBookFilter;

            const searchOK = norm(
                card.dataset.search + " " + card.textContent
            ).includes(term);

            return categoryOK && searchOK;

        });

        const total = matchingCards.length;

        const totalPages = Math.ceil(total / PER_PAGE);

        currentBookPage = Math.min(
            currentBookPage,
            Math.max(1, totalPages)
        );

        const start = (currentBookPage - 1) * PER_PAGE;

        const visibleCards = new Set(
            matchingCards.slice(start, start + PER_PAGE)
        );

        allCards.forEach(card => {
            card.hidden = !visibleCards.has(card);
        });

        shelfEmpty.hidden = total !== 0;

        shelfEmpty.textContent = books.length
            ? "Não encontrámos livros com esses termos. Experimente outra pesquisa."
            : "Ainda não existem livros publicados.";

        shelfCount.textContent =
            total === 1
                ? "1 livro encontrado"
                : total + " livros encontrados";

        shelfBooks.querySelectorAll(".member-shelf-category")
            .forEach(section => {

                const hasVisible = Array.from(
                    section.querySelectorAll(".member-book")
                ).some(book => !book.hidden);

                section.hidden = !hasVisible;

            });

        renderPagination(
            bookPagination,
            currentBookPage,
            totalPages,
            page => {
                currentBookPage = page;
                filterBooks();
            }
        );

    }


    shelfSearch.addEventListener("input", () => {

        currentBookPage = 1;
        filterBooks();

    });


    bookFilters.forEach(button => {

        button.addEventListener("click", () => {

            currentBookFilter =
                button.dataset.memberBookCategory === "todos"
                    ? "todos"
                    : bookSlug(button.dataset.memberBookCategory);

            currentBookPage = 1;

            bookFilters.forEach(item => {

                const active = item === button;

                item.classList.toggle("active", active);
                item.setAttribute("aria-pressed", String(active));

            });

            filterBooks();

        });

    });


    // ======================================
    // CARREGAR LIVROS
    // ======================================

    async function loadBooks() {

        const { data, error } = await supabaseClient
            .from("books")
            .select(`
                id,
                title,
                author,
                description,
                category,
                file_path,
                cover_path,
                created_at
            `)
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        books = data || [];

        shelfBooks.replaceChildren();

        const groups = new Map();

        books.forEach(book => {

            const category = bookSlug(book.category);

            if (!groups.has(category)) {

                const section = document.createElement("section");

                section.className = "member-shelf-category";
                section.dataset.sectionCategory = category;

                const heading = document.createElement("h3");

                heading.textContent =
                    bookCategoryName(book.category).toUpperCase();

                const grid = document.createElement("div");
                grid.className = "member-shelf-grid";

                section.append(heading, grid);

                shelfBooks.appendChild(section);

                groups.set(category, grid);

            }

            groups.get(category).appendChild(makeBookCard(book));

        });

        currentBookPage = 1;
        filterBooks();

    }


    // ======================================
    // TERMINAR SESSÃO
    // ======================================

    logoutButton.addEventListener("click", async () => {

        logoutButton.disabled = true;
        logoutButton.textContent = "A terminar...";

        try {

            if (typeof terminarSessao === "function") {

                await terminarSessao();

            } else {

                await supabaseClient.auth.signOut();

                window.location.replace("./login.html");

            }

        } catch (error) {

            console.error("Erro ao terminar sessão:", error);

            logoutButton.disabled = false;
            logoutButton.textContent = "Terminar sessão";

        }

    });


    // ======================================
    // ANO
    // ======================================

    $("memberYear").textContent = new Date().getFullYear();


    // ======================================
    // INICIALIZAÇÃO
    // ======================================

    try {

        const user = await verifyMember();

if (!user) return;
        await updateNotificationCount(user);

        memberTabs.forEach(tab => {

    tab.addEventListener("click", () => {

        const selectedTab = tab.dataset.memberTab;

        if (selectedTab === "profile") {
            showMemberProfile(user);
        }

        if (selectedTab === "notifications") {
            showMemberNotifications(user);
        }

    });

});
        
await Promise.all([
    loadArticles(),
    loadBooks(),
    (async () => {
    try {
        await loadPaymentMethods();
    } catch (error) {
        console.error(
            "Erro ao carregar métodos de pagamento:",
            error
        );

        if (courseFeedback) {
            courseFeedback.textContent =
                "Não foi possível carregar os métodos de pagamento.";
        }
    }

    try {
        await loadMemberCourses(user);
    } catch (error) {
        console.error(
            "Erro ao carregar cursos:",
            error
        );

        if (courseFeedback) {
            courseFeedback.textContent =
                "Não foi possível carregar os cursos.";
        }
    }
})()
]);
    } catch (error) {

        console.error("Erro ao iniciar área de membros:", error);

        articleGrid.textContent =
            "Não foi possível carregar os artigos.";

        shelfCount.textContent =
            "Não foi possível carregar os livros.";

        articleEmpty.hidden = true;
        shelfEmpty.hidden = true;

    }

});
