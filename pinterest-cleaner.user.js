// ==UserScript==
// @name         Pinterest: Clean Tabs, Move Buttons & Reduce Borders
// @namespace    http://tampermonkey.net/
// @version      1.5(1)
// @description  Убирает вкладки, уменьшает отступы, переносит кнопки, отключает залипание шапки профиля
// @author       DeepSeek
// @match        https://www.pinterest.com/*
// @match        https://ru.pinterest.com/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // 1. CSS: Отступы, рамки и базовое отключение "залипания"
    // ==========================================
    const css = `
        /* Уменьшаем общие отступы контейнеров */
        .mainContainer, [data-test-id="main-container"], [data-test-id="profile-content"], [data-test-id="profile-tabs-content"] {
            padding-top: 8px !important;
            padding-bottom: 8px !important;
        }

        /* Уменьшаем отступы у карточек и убираем тени/рамки */
        [data-test-id="pin"], [data-test-id="pinWrapper"], [data-test-id="board-card"] {
            margin-bottom: 8px !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 8px !important;
        }

        [data-test-id="pin"] img, [data-test-id="board-card"] img {
            border-radius: 8px !important;
            border: none !important;
        }

        hr, [role="separator"] { display: none !important; }

        /* Пытаемся убрать залипание через CSS (на случай если селекторы совпадут) */
        [data-test-id="profile-header"],
        [data-test-id="profile-header-info"],
        [data-test-id="profile-tabs"],
        [data-test-id="profile-tabs-container"],
        .profileHeader, .profileTabs {
            position: static !important;
            top: auto !important;
        }
    `;
    GM_addStyle(css);

    // ==========================================
    // 2. JS: Скрытие ненужных вкладок
    // ==========================================
    const textsToHide = ['Избранное', 'Созданные мной', 'Коллажи', 'Favorites', 'Created by me', 'Collages'];

    function hideTabs() {
        document.querySelectorAll('button, [role="button"], a, div').forEach(el => {
            const text = el.textContent.trim();
            if (textsToHide.includes(text)) {
                const clickableParent = el.closest('button, [role="button"], a');
                if (clickableParent) {
                    clickableParent.style.setProperty('display', 'none', 'important');
                } else {
                    el.style.setProperty('display', 'none', 'important');
                }
            }
        });
    }

    // ==========================================
    // 3. JS: Перенос кнопок
    // ==========================================
    function moveButtons() {
        // --- А. Перенос кнопки "Создать" вправо (рядом с "Поделиться профилем") ---
        const shareBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el =>
            ['Поделиться профилем', 'Share profile'].includes(el.textContent.trim())
        );
        const createBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el =>
            ['Создать', 'Create'].includes(el.textContent.trim())
        );

        if (shareBtn && createBtn) {
            const parent = shareBtn.parentElement;
            if (createBtn.nextElementSibling !== shareBtn) {
                parent.style.display = 'flex';
                parent.style.alignItems = 'center';
                parent.style.gap = '12px';
                parent.insertBefore(createBtn, shareBtn);
            }
        }

        // --- Б. Перенос кнопки Фильтра к вкладкам ("Пины" / "Доски") ---
        const pinsTab = Array.from(document.querySelectorAll('div, a, button')).find(el =>
            ['Пины', 'Pins'].includes(el.textContent.trim())
        );

        if (pinsTab) {
            let filterBtn = Array.from(document.querySelectorAll('button')).find(btn => {
                const hasSvg = btn.querySelector('svg');
                const text = btn.textContent.trim();
                // Добавили "Группы" на случай, если кнопка фильтра теперь с текстом
                const isValidText = text === '' || text === 'Группы' || text === 'Groups';
                const isNotOther = btn !== createBtn && btn !== shareBtn;
                const rect = btn.getBoundingClientRect();
                return hasSvg && isValidText && isNotOther && rect.top > 100 && rect.top < 500;
            });

            const tabsContainer = pinsTab.closest('[data-test-id="profile-tabs"]') || pinsTab.parentElement.parentElement;

            if (filterBtn && tabsContainer && !tabsContainer.contains(filterBtn)) {
                const tabsWrapper = tabsContainer.parentElement;
                tabsWrapper.style.display = 'flex';
                tabsWrapper.style.alignItems = 'center';
                tabsContainer.insertAdjacentElement('afterend', filterBtn);
                filterBtn.style.marginLeft = '16px';
            }
        }
    }

    // ==========================================
    // 4. JS: Принудительное отключение залипания (Sticky) для шапки
    // ==========================================
    function unstickHeader() {
        // Ищем кнопку "Поделиться профилем", чтобы найти контейнер шапки
        const shareBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el =>
            ['Поделиться профилем', 'Share profile'].includes(el.textContent.trim())
        );

        if (!shareBtn) return;

        let current = shareBtn;
        // Проходим вверх по DOM-дереву (до 15 уровней), ищем sticky/fixed
        for (let i = 0; i < 15; i++) {
            if (!current || current === document.body) break;

            const style = window.getComputedStyle(current);
            // Если находим sticky или fixed, ломаем его
            if (style.position === 'sticky' || style.position === 'fixed') {
                current.style.setProperty('position', 'static', 'important');
                current.style.setProperty('top', 'auto', 'important');
                current.style.setProperty('z-index', 'auto', 'important');
            }
            current = current.parentElement;
        }
    }

    // ==========================================
    // 5. Запуск и отслеживание изменений
    // ==========================================
    function runAll() {
        hideTabs();
        moveButtons();
        unstickHeader(); // Вызываем функцию отключения залипания
    }

    window.addEventListener('DOMContentLoaded', runAll);

    // Наблюдатель за изменениями
    const observer = new MutationObserver(() => {
        window.requestAnimationFrame(runAll);
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });

})();
