// ==UserScript==
// @name         Pinterest: Clean Tabs, Move Buttons & Reduce Borders
// @namespace    http://tampermonkey.net/
// @version      1.7
// @description  Убирает вкладки, уменьшает отступы, аккуратно переносит кнопки, отключает залипание шапки
// @author       DeepSeek
// @match        https://www.pinterest.com/*
// @match        https://ru.pinterest.com/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // 1. CSS: Отступы, рамки, отключение залипания и поддержка тем
    // ==========================================
    const css = `
        .mainContainer, [data-test-id="main-container"], [data-test-id="profile-content"], [data-test-id="profile-tabs-content"] {
            padding-top: 8px !important;
            padding-bottom: 8px !important;
        }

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

        /* Отключаем залипание шапки */
        [data-test-id="profile-header"],
        [data-test-id="profile-header-info"],
        [data-test-id="profile-tabs"],
        [data-test-id="profile-tabs-container"],
        .profileHeader, .profileTabs {
            position: static !important;
            top: auto !important;
            /* Поддержка темной/светлой темы */
            background-color: var(--color-background-default, var(--bg-level-1, transparent)) !important;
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
    // 3. JS: Аккуратный перенос кнопок
    // ==========================================
    function moveButtons() {
        // --- А. Перенос кнопки "Создать" к "Поделиться профилем" ---
        const shareBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el => 
            ['Поделиться профилем', 'Share profile'].includes(el.textContent.trim())
        );
        const createBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el => 
            ['Создать', 'Create'].includes(el.textContent.trim()) && el.closest('header')
        );

        if (shareBtn && createBtn) {
            const parent = shareBtn.parentElement;
            // Проверяем, что кнопка "Создать" еще НЕ находится рядом с "Поделиться"
            if (createBtn.nextElementSibling !== shareBtn && !parent.contains(createBtn)) {
                parent.style.display = 'flex';
                parent.style.alignItems = 'center';
                parent.style.gap = '12px';
                parent.insertBefore(createBtn, shareBtn);
            }
        }

        // --- Б. Перенос кнопки Фильтра к вкладкам ---
        const pinsTab = Array.from(document.querySelectorAll('div, a, button')).find(el => 
            ['Пины', 'Pins'].includes(el.textContent.trim()) && el.closest('div')
        );

        if (pinsTab) {
            const tabsContainer = pinsTab.closest('[data-test-id="profile-tabs"]') || pinsTab.parentElement.parentElement;
            
            if (tabsContainer) {
                // Ищем кнопку фильтра СТРОГО по aria-label или по тексту "Группа"
                let filterBtn = document.querySelector('button[aria-label="Filter"], button[aria-label="Фильтр"], div[aria-label="Filter"], div[aria-label="Фильтр"]');
                
                if (!filterBtn) {
                    filterBtn = Array.from(document.querySelectorAll('button')).find(btn => 
                        ['Группа', 'Группы', 'Groups'].includes(btn.textContent.trim())
                    );
                }

                if (filterBtn && !tabsContainer.contains(filterBtn)) {
                    // Делаем контейнер вкладок гибким, чтобы фильтр встал в тот же ряд
                    const tabsWrapper = tabsContainer.parentElement;
                    tabsWrapper.style.display = 'flex';
                    tabsWrapper.style.alignItems = 'center';
                    tabsWrapper.style.backgroundColor = 'transparent';
                    
                    // Вставляем кнопку фильтра сразу после вкладок
                    tabsContainer.insertAdjacentElement('afterend', filterBtn);
                    filterBtn.style.marginLeft = '16px';
                }
            }
        }
    }

    // ==========================================
    // 4. JS: Принудительное отключение залипания (Sticky)
    // ==========================================
    function unstickHeader() {
        const shareBtn = Array.from(document.querySelectorAll('button, div[role="button"]')).find(el => 
            ['Поделиться профилем', 'Share profile'].includes(el.textContent.trim())
        );
        
        if (!shareBtn) return;

        let current = shareBtn;
        for (let i = 0; i < 15; i++) {
            if (!current || current === document.body) break;
            const style = window.getComputedStyle(current);
            if (style.position === 'sticky' || style.position === 'fixed') {
                current.style.setProperty('position', 'static', 'important');
                current.style.setProperty('top', 'auto', 'important');
                current.style.setProperty('z-index', 'auto', 'important'); 
            }
            current = current.parentElement;
        }
    }

    // ==========================================
    // 5. Запуск с защитой от "зацикливания"
    // ==========================================
    let isProcessing = false;

    function runAll() {
        if (isProcessing) return; // Предотвращает бесконечный цикл мутаций
        isProcessing = true;

        hideTabs();
        moveButtons();
        unstickHeader();

        // Разрешаем скрипту снова реагировать на изменения только через 100мс
        setTimeout(() => {
            isProcessing = false;
        }, 100);
    }

    window.addEventListener('DOMContentLoaded', runAll);

    const observer = new MutationObserver(() => {
        window.requestAnimationFrame(runAll);
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });

})();
