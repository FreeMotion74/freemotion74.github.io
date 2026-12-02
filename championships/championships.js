import { Modal, ModalChamp } from "/components/modal.js";

// Подключение к базе
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import {
    getDatabase,
    ref,
    child,
    get,
    set,
    push,
    remove,
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyCXrIEv80haBNlKRAYZRopwLEyavZwUpo0",
    authDomain: "free-motion---championships.firebaseapp.com",
    databaseURL: "https://free-motion---championships-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "free-motion---championships",
    storageBucket: "free-motion---championships.firebasestorage.app",
    messagingSenderId: "896863561430",
    appId: "1:896863561430:web:572ad6c7909b8ba2724b77"
};

const db = getDatabase(initializeApp(firebaseConfig));

// ---- Защита редактирования ----
const ADMIN_LOGIN = "Камиль";
const ADMIN_PASSWORD = "1234"; // замените на свой

function isAdmin() {
    return localStorage.getItem("fm_admin") === "1";
}

if (isAdmin()) {
    document.body.classList.add("admin");
}

const addBtn = document.querySelector(".add-champ");

if (!isAdmin()) {
    addBtn.textContent = "Войти";
}


// Клик по логотипу = выход (с подтверждением)
document.querySelector(".brand img").addEventListener("click", async () => {
    if (!document.body.classList.contains("admin")) return;

    if (await Modal(
        "Выйти из редактирования?",
        "Вы действительно хотите выйти из режима редактирования?",
        "Да",
        "Нет"
    )) {
        localStorage.removeItem("fm_admin");          // было sessionStorage
        document.body.classList.remove("admin");
        addBtn.textContent = "Войти";
    }

});

function sortChampionshipsByDate(items) {
    // items — это массив объектов вида { id: "...", name: "...", date: "YYYY-MM-DD", ... }
    return items.sort((a, b) => {
        const dateA = new Date(a.date || "0000-01-01");
        const dateB = new Date(b.date || "0000-01-01");

        // Сортируем по возрастанию: сначала ближайшие даты (меньшие значения)
        return dateA - dateB;
    });
}


function showLoginModal() {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");
        overlay.id = "auth-modal";
        overlay.innerHTML = `
            <div class="auth-box">
                <p class="auth-title">Вход для редактирования</p>
                <div class="box-input">
                    <input type="text" class="auth-login" placeholder="Логин" autocomplete="off">
                    <input type="password" class="auth-password" placeholder="Пароль" autocomplete="off">
                </div>
                <div class="auth-buttons">
                    <button class="button auth-ok">Войти</button>
                    <button class="button auth-cancel">Отмена</button>
                </div>
                <p class="auth-error"></p>
            </div>
        `;
        document.body.append(overlay);

        const loginInput = overlay.querySelector(".auth-login");
        const passInput = overlay.querySelector(".auth-password");
        const errorEl = overlay.querySelector(".auth-error");

        const tryLogin = () => {
            if (loginInput.value.trim() === ADMIN_LOGIN && passInput.value === ADMIN_PASSWORD) {
                localStorage.setItem("fm_admin", "1");    // было sessionStorage
                document.body.classList.add("admin");
                addBtn.textContent = "Добавить чемпионат";
                overlay.remove();
                resolve(true);
            } else {
                errorEl.textContent = "Неверный логин или пароль";
                passInput.value = "";
                passInput.focus();
            }
        };


        const close = () => { overlay.remove(); resolve(false); };

        overlay.querySelector(".auth-ok").addEventListener("click", tryLogin);
        overlay.querySelector(".auth-cancel").addEventListener("click", close);
        overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
        loginInput.addEventListener("keydown", (e) => { if (e.key === "Enter") passInput.focus(); });
        passInput.addEventListener("keydown", (e) => { if (e.key === "Enter") tryLogin(); });

        loginInput.focus();
    });
}

// Создание и отрисовка строки
function fillRow(row, data) {
    row.dataset.id = data.id || "";
    row.dataset.date = data.date || "";
    row.querySelector(".name").textContent = data.name;
    row.querySelector(".city").textContent = data.city;
    row.querySelector(".date").textContent = formatDate(data.date);
    applyDateClass(row.querySelector(".date"), data.date);

    const linkCell = row.querySelector(".link");
    linkCell.replaceChildren();

    if (data.link) {
        const link = document.createElement("a");
        link.href = data.link;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = data.link;
        linkCell.append(link);
    } else {
        linkCell.textContent = "";
    }
}

function formatDate(dateString) {
    if (!dateString) return "";

    const [year, month, day] = dateString.split("-");

    const monthsRu = [
        "января", "февраля", "марта", "апреля", "мая", "июня",
        "июля", "августа", "сентября", "октября", "ноября", "декабря"
    ];

    const monthName = monthsRu[Number(month) - 1];
    return `${day} ${monthName} ${year}`;
}

function applyDateClass(cell, dateString) {
    cell.classList.remove("date-today", "date-before", "date-later");
    if (!dateString) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const champDate = new Date(dateString + "T00:00:00");

    if (champDate < today) {
        cell.classList.add("date-later");
    } else {
        const diffDays = Math.round((champDate - today) / (24 * 60 * 60 * 1000));
        cell.classList.add(diffDays <= 30 ? "date-today" : "date-before");
    }
}

function createItem(data) {
    const addChamp = document.querySelector(".add-champ");
    if (!addChamp) return;

    const tableItem = document.createElement("div");
    tableItem.className = "table-item";

    tableItem.innerHTML = `
        <div class="name"></div>
        <div class="city"></div>
        <div class="date"></div>
        <div class="link"></div>
        <div>
            <button class="button edit-champ">
                <img src="/assets/icons/abonements/edit.png" alt="Редактировать">
            </button>
            <button class="button del-champ">
                <img src="/assets/icons/abonements/del.png" alt="Удалить">
            </button>
        </div>
    `;

    fillRow(tableItem, data);

    // Вставляем строку ПЕРЕД кнопкой .add-champ
    addChamp.parentNode.insertBefore(tableItem, addChamp);

    return tableItem;
}

// --- Загрузка при старте и перерисовка ---
async function loadChampionships() {
    const snapshot = await get(ref(db));
    const addChamp = document.querySelector(".add-champ");

    if (!addChamp) {
        console.error(".add-champ не найден — проверьте HTML");
        return;
    }

    const container = addChamp.parentNode; // Это .card-table

    // ВАЖНО: удаляем все старые строки .table-item
    container.querySelectorAll(".table-item").forEach(el => el.remove());

    if (snapshot.exists()) {
        const items = [];
        snapshot.forEach((item) => {
            items.push({ id: item.key, ...item.val() });
        });

        // Сортируем: от ближайшей даты к более далёкой (по возрастанию)
        const sorted = sortChampionshipsByDate(items);

        sorted.forEach((data) => {
            createItem(data);
        });
    }

    const loader = document.getElementById("loader");
    if (loader) {
        setTimeout(() => {
            loader.style.display = "none";
        }, 1000); // Можно оставить 2000, если данные грузятся долго
    }
}



loadChampionships();

// Единый обработчик: добавить / отредактировать / удалить
document.addEventListener("click", async (e) => {
    if (e.target.closest("#modal")) return;

    // Редактирование доступно только после входа
    if (e.target.closest(".add-champ, .edit-champ, .del-champ") && !isAdmin()) {
        await showLoginModal();
        return; // после входа ждём нового клика
    }



    // --- Добавление ---
    if (e.target.closest(".add-champ")) {
        if (!isAdmin()) {
            const ok = await showLoginModal();
            if (!ok) return;
            addBtn.textContent = "Добавить чемпионат";
            return;
        }

        const data = await ModalChamp();
        if (!data) return;

        const newRef = push(ref(db));
        await set(newRef, data);

        // Вместо createItem(...) — просто перезагружаем список
        loadChampionships();
        saveTime();
        return;
    }


    // --- Редактирование ---
    const editBtn = e.target.closest(".edit-champ");
    if (editBtn) {
        const row = editBtn.closest(".table-item");
        if (!row) return;

        const data = {
            id: row.dataset.id,
            name: row.querySelector(".name").textContent.trim(),
            city: row.querySelector(".city").textContent.trim(),
            date: row.dataset.date,
            link: row.querySelector(".link").textContent.trim()
        };

        const result = await ModalChamp(data);
        if (!result) return;

        await set(child(ref(db), row.dataset.id), result);

        // Перерисовываем весь список, чтобы строка встала на своё место по дате
        loadChampionships();
        saveTime();
        return;
    }

    // --- Удаление ---
    const delBtn = e.target.closest(".del-champ");
    if (delBtn) {
        const row = delBtn.closest(".table-item");
        if (!row) return;

        const name = row.querySelector(".name").textContent.trim() || "без названия";

        if (await Modal(
            "Удалить чемпионат?",
            `Вы действительно хотите удалить "<b>${name}</b>"?`,
            "Да",
            "Нет"
        )) {
            await remove(child(ref(db), row.dataset.id));

            // Снова перерисовываем список
            loadChampionships();
            saveTime();
        }
    }
});

// Показ таймера сколько прошло с сохранения
function saveTime() {
    const timeEl = document.querySelector(".time");

    if (!timeEl.timer) {
        timeEl.timer = setInterval(() => {
            const diff = Math.floor((Date.now() - timeEl.lastSave) / 1000);

            if (diff < 60) {
                timeEl.textContent = `Сохранено ${diff} сек назад`;
            } else if (diff < 3600) {
                timeEl.textContent = `Сохранено ${Math.floor(diff / 60)} мин назад`;
            } else {
                timeEl.textContent = `Сохранено ${Math.floor(diff / 3600)} ч назад`;
            }
        }, 1000);
    }

    timeEl.lastSave = Date.now();
}

// Нажатие на дату
document.addEventListener("click", e => {
    const input = e.target.closest('input[type="date"]');
    if (!input) return;
    if (window.matchMedia("(hover: none)").matches) return;
    input.showPicker?.();
});