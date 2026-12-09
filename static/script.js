document.addEventListener("DOMContentLoaded", function () {
    const boardGrid = document.getElementById("boardGrid");
    const addBtn = document.getElementById("addBtn");
    const contextMenu = document.getElementById("contextMenu");
    const taskMenu = document.getElementById("taskMenu");
    const logoutBtn = document.getElementById("logoutBtn");

    const loginModal = document.getElementById("loginModal");
    const loginBtn = document.getElementById("loginBtn");
    const loginUsername = document.getElementById("loginUsername");
    const loginPassword = document.getElementById("loginPassword");
    const loginError = document.getElementById("loginError");

    const userProfile = document.getElementById("userProfile");
    const userAvatar = document.getElementById("userAvatar");
    const userName = document.getElementById("userName");

    let activeCell = null;
    let activeCellIndex = -1;
    let activeTaskElement = null;
    let activeTaskId = null;

    // Таймер для автосохранения текста
    let typingTimer;
    const DONE_TYPING_INTERVAL = 800; // Сохраняем через 0.8 сек после последнего нажатия

    // --- 1. Авторизация ---
    async function checkAuth() {
        try {
            const res = await fetch('/api/me');
            if (res.ok) {
                const data = await res.json();

                // Показываем профиль
                userProfile.style.display = "flex";
                userName.textContent = data.username;
                userAvatar.textContent = data.username.charAt(0).toUpperCase(); // Первая буква

                loginModal.classList.add("hidden");
                loadTasks();
            } else {
                loginModal.classList.remove("hidden");
                userProfile.style.display = "none";
                boardGrid.innerHTML = "";
                addBtn.style.display = "none";
            }
        } catch (e) {
            loginModal.classList.remove("hidden");
        }
    }

    loginBtn.addEventListener("click", async function () {
        const username = loginUsername.value.trim();
        const password = loginPassword.value.trim();

        if (!username || !password) {
            loginError.textContent = "Заполните все поля!";
            return;
        }

        loginError.textContent = "";
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (res.ok) {
            // Показываем профиль
            userProfile.style.display = "flex";
            userName.textContent = username;
            userAvatar.textContent = username.charAt(0).toUpperCase();

            loginModal.classList.add("hidden");
            addBtn.style.display = "block";
            loadTasks();
        } else {
            loginError.textContent = "Ошибка входа.";
        }
    });

    logoutBtn.addEventListener("click", async function () {
        await fetch('/api/logout', { method: 'POST' });
        checkAuth();
    });

    // --- 2. Загрузка задач ---
    async function loadTasks() {
        try {
            const response = await fetch('/api/tasks');
            if (!response.ok) return;

            const tasks = await response.json();
            boardGrid.innerHTML = "";

            // Если задач нет, создаем пустую (только если мы только что вошли)
            if (tasks.length === 0) {
                await createTask("Новая задача");
            } else {
                tasks.forEach(task => renderTask(task));
            }
        } catch (e) {
            console.error("Ошибка загрузки:", e);
        }
    }

    // --- 3. Отрисовка ---
    function renderTask(taskData) {
        const weekCard = document.createElement("div");
        weekCard.className = "week-card";
        weekCard.dataset.id = taskData.id; // Сохраняем ID прямо в DOM

        let cellStates = ["empty", "empty", "empty", "empty", "empty", "empty", "empty"];
        if (taskData.cells) {
            cellStates = taskData.cells.split(",");
        }

        for (let i = 0; i < 7; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            cell.dataset.state = cellStates[i] || "empty";
            cell.dataset.index = i;

            cell.addEventListener("click", function (e) {
                e.stopPropagation();
                cycleState(cell);
                contextMenu.classList.remove("show");
                saveTaskToServer(taskData.id, weekCard);
            });

            cell.addEventListener("contextmenu", function (e) {
                e.preventDefault();
                e.stopPropagation();
                taskMenu.classList.remove("show");

                activeCell = cell;
                activeCellIndex = i;

                const menuItems = contextMenu.querySelectorAll(".menu-item");
                menuItems.forEach(item => {
                    item.style.display = (item.dataset.state === cell.dataset.state) ? "none" : "flex";
                });

                const rect = cell.getBoundingClientRect();
                contextMenu.style.left = (rect.left + rect.width / 2 - 100) + "px";
                contextMenu.style.top = (rect.bottom + 8) + "px";
                contextMenu.classList.add("show");
            });

            weekCard.appendChild(cell);
        }

        const taskItem = document.createElement("div");
        taskItem.className = "task-item";

        const taskText = document.createElement("div");
        taskText.contentEditable = "true";
        taskText.textContent = taskData.title;
        taskText.style.outline = "none";
        taskText.style.flex = "1";

        // АВТОСОХРАНЕНИЕ ТЕКСТА ПРИ ПЕЧАТИ (с задержкой)
        taskText.addEventListener("input", function () {
            clearTimeout(typingTimer);
            typingTimer = setTimeout(() => {
                saveTaskToServer(taskData.id, weekCard);
            }, DONE_TYPING_INTERVAL);
        });

        // Сохраняем еще раз при потере фокуса
        taskText.addEventListener("blur", function () {
            clearTimeout(typingTimer); // Отменяем таймер, чтобы не было двойного сохранения
            saveTaskToServer(taskData.id, weekCard);
        });

        const optionsBtn = document.createElement("button");
        optionsBtn.className = "task-options-btn";
        optionsBtn.innerHTML = "⋮";

        optionsBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            contextMenu.classList.remove("show");
            activeTaskElement = taskItem;
            activeTaskId = taskData.id;

            const rect = optionsBtn.getBoundingClientRect();
            taskMenu.style.left = rect.left + "px";
            taskMenu.style.top = (rect.bottom + 5) + "px";
            taskMenu.classList.toggle("show");
        });

        taskItem.appendChild(taskText);
        taskItem.appendChild(optionsBtn);

        boardGrid.appendChild(weekCard);
        boardGrid.appendChild(taskItem);
    }

    // --- 4. Универсальное сохранение ---
    async function saveTaskToServer(id, weekCard) {
        if (!id) return;

        // Находим текст задачи (он лежит в следующем блоке после weekCard)
        const taskItem = weekCard.nextElementSibling;
        const textContent = taskItem.querySelector("div[contenteditable]").textContent;

        // Собираем квадратики
        const cells = weekCard.querySelectorAll(".cell");
        let cellsString = Array.from(cells).map(c => c.dataset.state).join(",");

        await fetch(`/api/tasks/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: textContent, cells: cellsString })
        });
    }

    // --- 5. Создание НОВОЙ задачи (без перезагрузки всего списка) ---
    async function createTask(title = "Новая задача") {
        const newTaskData = { title: title, cells: "empty,empty,empty,empty,empty,empty,empty" };

        const res = await fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newTaskData)
        });

        if (res.ok) {
            const savedTask = await res.json();
            // Отрисовываем ТОЛЬКО новую задачу, не трогая остальные!
            renderTask(savedTask);

            // Автоматически ставим курсор в новую задачу для удобства
            const lastTaskItem = boardGrid.lastElementChild;
            const lastTaskText = lastTaskItem.querySelector("div[contenteditable]");
            lastTaskText.focus();
            window.getSelection().selectAllChildren(lastTaskText);
        }
    }

    // --- 6. Логика смены состояний ---
    function changeState(cell, newState) {
        cell.dataset.state = newState;
        if (newState === "progress" || newState === "moved") {
            if (activeCellIndex < 6) {
                const nextCell = cell.nextElementSibling;
                if (nextCell && nextCell.dataset.state === "empty") {
                    nextCell.dataset.state = "planned";
                }
            }
        }
    }

    function cycleState(cell) {
        const states = ["empty", "planned", "done"];
        let current = cell.dataset.state;
        let nextIndex = (states.indexOf(current) + 1) % states.length;
        if (!states.includes(current)) nextIndex = 0;
        cell.dataset.state = states[nextIndex];
    }

    // --- 7. Меню ---
    contextMenu.addEventListener("click", function (e) {
        const item = e.target.closest(".menu-item");
        if (!item) return;

        if (activeCell) {
            changeState(activeCell, item.dataset.state);

            // Находим weekCard и сохраняем
            const weekCard = activeCell.closest(".week-card");
            saveTaskToServer(weekCard.dataset.id, weekCard);
        }
        contextMenu.classList.remove("show");
    });

    taskMenu.addEventListener("click", async function (e) {
        const item = e.target.closest(".task-menu-item");
        if (!item || !activeTaskElement) return;

        const action = item.dataset.action;
        const prevSibling = activeTaskElement.previousElementSibling;

        if (action === "delete") {
            if (activeTaskId) {
                await fetch(`/api/tasks/${activeTaskId}`, { method: 'DELETE' });
            }
            if (prevSibling) prevSibling.remove();
            activeTaskElement.remove();
        }
        else if (action === "duplicate") {
            const text = activeTaskElement.querySelector("div[contenteditable]").textContent;
            await createTask(text);
        }
        else if (action === "clear") {
            if (prevSibling) {
                const cells = prevSibling.querySelectorAll(".cell");
                cells.forEach(c => c.dataset.state = "empty");

                if (activeTaskId) {
                    saveTaskToServer(activeTaskId, prevSibling);
                }
            }
        }
        taskMenu.classList.remove("show");
    });

    document.addEventListener("click", function () {
        contextMenu.classList.remove("show");
        taskMenu.classList.remove("show");
    });

    addBtn.addEventListener("click", () => createTask());

    // --- ЗАПУСК ---
    checkAuth();
});