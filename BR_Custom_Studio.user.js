// ==UserScript==
// @name         BLACK RUSSIA | Custom Studio
// @namespace    https://forum.blackrussia.online/userscripts/br-custom-studio
// @version      1.2.3
// @description  Личная панель оформления, CSS, шаблонов ответов и инструментов темы для форума BLACK RUSSIA.
// @author       Lew Grozny
// @match        https://forum.blackrussia.online/*
// @updateURL    https://raw.githubusercontent.com/DmAS711/BR-Custom-Studio/main/BR_Custom_Studio.user.js
// @downloadURL  https://raw.githubusercontent.com/DmAS711/BR-Custom-Studio/main/BR_Custom_Studio.user.js
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

(() => {
    'use strict';
    console.info('[BR Custom Studio] ДИАГНОСТИКА: СКРИПТ ЗАПУЩЕН');

    const STORAGE_KEY = 'brCustomStudio_v1';
    const DEFAULTS = {
        theme: 'blackRed',
        colors: {
            background: '#101116',
            card: '#1b1d25',
            text: '#f1f2f6',
            accent: '#e53946'
        },
         gradient: {
            enabled: true,
            color1: '#8b0024',
            color2: '#161830',
            angle: 135,
            cardOpacity: 65
        },
        fontSize: 14,
        compact: false,
        customCSS: '',
        templates: [
            { id: 'welcome', name: 'Приветствие', text: 'Здравствуйте! Спасибо за обращение.' },
            { id: 'details', name: 'Запрос подробностей', text: 'Пожалуйста, предоставьте дополнительные подробности.' },
            { id: 'thanks', name: 'Благодарность', text: 'Спасибо за предоставленную информацию!' }
        ],
        replyCategories: [],
        launchPosition: null,
        titleOverrides: {}
    };
        fontSize: 14,
        compact: false,
        customCSS: '',
        templates: [
            { id: 'welcome', name: 'Приветствие', text: 'Здравствуйте! Спасибо за обращение.' },
            { id: 'details', name: 'Запрос подробностей', text: 'Пожалуйста, предоставьте дополнительные подробности.' },
            { id: 'thanks', name: 'Благодарность', text: 'Спасибо за предоставленную информацию!' }
        ],
        replyCategories: [],
        launchPosition: null,
        titleOverrides: {}
    };

    const PRESETS = {
        native: null,
        blackRed: { background: '#101116', card: '#1b1d25', text: '#f1f2f6', accent: '#e53946' },
        graphite: { background: '#171717', card: '#252525', text: '#eeeeee', accent: '#e0a84a' },
        midnight: { background: '#0d1421', card: '#182438', text: '#e8f0ff', accent: '#5aa9ff' },
        purple: { background: '#13111d', card: '#211d30', text: '#f0eaff', accent: '#a78bfa' }
    };

    let settings = loadSettings();
    let pageStyle;
    let customStyle;
    let host;
    let shadow;
    let statusTimer;

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadSettings() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (!saved || typeof saved !== 'object') {
                const fresh = clone(DEFAULTS);
                fresh.replyCategories = [{
                    id: 'cat_general',
                    name: 'Общие',
                    items: fresh.templates.map(item => ({ ...item }))
                }];
                return fresh;
            }

            const loaded = {
                ...clone(DEFAULTS),
                ...saved,
                colors: { ...DEFAULTS.colors, ...(saved.colors || {}) },
                gradient: { ...DEFAULTS.gradient, ...(saved.gradient || {}) }, // <-- вставить сюда
                templates: Array.isArray(saved.templates) ? saved.templates : clone(DEFAULTS.templates),
                ...clone(DEFAULTS),
                ...saved,
                colors: { ...DEFAULTS.colors, ...(saved.colors || {}) },
                templates: Array.isArray(saved.templates) ? saved.templates : clone(DEFAULTS.templates),
                replyCategories: Array.isArray(saved.replyCategories) ? saved.replyCategories : [],
                launchPosition: saved.launchPosition && typeof saved.launchPosition === 'object'
                    ? saved.launchPosition
                    : null,
                titleOverrides: saved.titleOverrides && typeof saved.titleOverrides === 'object'
                    ? saved.titleOverrides
                    : {}
            };

            if (!loaded.replyCategories.length) {
                loaded.replyCategories = [{
                    id: 'cat_general',
                    name: 'Общие',
                    items: loaded.templates.map(item => ({ ...item }))
                }];
            }

            return loaded;
        } catch (error) {
            console.warn('[BR Custom Studio] Не удалось прочитать настройки:', error);
            return clone(DEFAULTS);
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            showStatus('Настройки сохранены.');
        } catch (error) {
            console.error('[BR Custom Studio] Не удалось сохранить настройки:', error);
            showStatus('Не удалось сохранить настройки браузера.');
        }
    }

    function addPageStyles() {
        pageStyle = document.createElement('style');
        pageStyle.id = 'brcs-page-style';
        document.head.appendChild(pageStyle);

        customStyle = document.createElement('style');
        customStyle.id = 'brcs-custom-style';
        document.head.appendChild(customStyle);

        applyAppearance();
    }
            function hexToRgba(hex, opacityPercent) {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.substring(0, 2), 16) || 20;
        const g = parseInt(clean.substring(2, 4), 16) || 20;
        const b = parseInt(clean.substring(4, 6), 16) || 25;
        const alpha = Math.max(0.15, Math.min(1, opacityPercent / 100));
        return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    }

    function applyAppearance() {
        const colors = settings.colors;
        const grad = settings.gradient || DEFAULTS.gradient;
        const isNative = settings.theme === 'native';

        const bgRule = grad.enabled
            ? `linear-gradient(${grad.angle}deg, ${grad.color1}, ${grad.color2}) fixed`
            : colors.background;

        const cardBg = grad.enabled
            ? hexToRgba(colors.card, grad.cardOpacity)
            : colors.card;

        const headerBg = grad.enabled
            ? hexToRgba(colors.card, Math.min(95, Number(grad.cardOpacity) + 15))
            : colors.card;

        const blurRule = grad.enabled ? 'backdrop-filter: blur(8px) !important;' : '';

        const compactRules = settings.compact
            ? '.block-container,.block-body,.block-row,.message-cell--main,.structItem-cell{padding-top:8px!important;padding-bottom:8px!important}'
            : '';

        pageStyle.textContent = isNative ? '' : `
            :root {
                color-scheme: dark;
                --brcs-bg: ${colors.background};
                --brcs-card: ${cardBg};
                --brcs-text: ${colors.text};
                --brcs-accent: ${colors.accent};
            }
            html, body, .p-pageWrapper {
                background: ${bgRule} !important;
                background-attachment: fixed !important;
                color: var(--brcs-text) !important;
            }
            .p-body, .p-body-inner, .block-container, .block-body, .block-row,
            .structItem, .message, .message-cell--main, .message-cell--user,
            .block-minorHeader, .block-header, .menu, .menu-content, .overlay,
            .tabs, .tabPanes, .formRow, .inputGroup, .notice {
                color: var(--brcs-text) !important;
            }
            .block-container, .block-body, .block-row, .structItem,
            .message-cell--main, .message-cell--user, .menu-content,
            .overlay, .formRow, .notice, .node-body {
                background-color: var(--brcs-card) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
                ${blurRule}
            }
            .p-header, .p-nav, .p-navSticky, .p-sectionLinks, .block-header, .block-minorHeader {
                background-color: ${headerBg} !important;
                ${blurRule}
            }
            a, .p-navEl-link, .tabs-tab.is-active, .button--link { color: var(--brcs-accent) !important; }
            input, textarea, select, .fr-element, [contenteditable="true"] {
                background-color: var(--brcs-card) !important;
                color: var(--brcs-text) !important;
            }
            .button:not(.button--link), button.button { background: var(--brcs-accent) !important; color: #fff !important; }
            .p-body { font-size: ${Number(settings.fontSize) || 14}px !important; }
            ${compactRules}
        `;

        customStyle.textContent = String(settings.customCSS || '');
    }

    function currentPageKey() {
        return location.pathname + location.search;
    }

    function findTitleElements() {
        const selectors = [
            '.p-title-value',
            '.js-titleValue',
            '.structItem-title a',
            '.structItem-title',
            '.block-minorHeader'
        ];
        const found = [];

        for (const selector of selectors) {
            for (const element of document.querySelectorAll(selector)) {
                if (element && element.textContent.trim() && !found.includes(element)) {
                    found.push(element);
                }
            }
            if (found.length) break;
        }

        return found;
    }

    function getCurrentTitle() {
        const element = findTitleElements()[0];
        return element ? element.textContent.trim() : document.title;
    }

    function applyLocalTitle() {
        const replacement = settings.titleOverrides[currentPageKey()];
        if (!replacement) return;

        const elements = findTitleElements();
        elements.forEach(element => {
            if (element.textContent.trim() !== replacement) {
                element.textContent = replacement;
            }
        });

        const nextDocumentTitle = document.title.replace(/^[^|–—]+/, replacement);
        if (document.title !== nextDocumentTitle) {
            document.title = nextDocumentTitle;
        }
    }

    function showStatus(message) {
        if (!shadow) return;

        const status = shadow.querySelector('#brcs-status');
        if (!status) return;

        status.textContent = message;
        status.classList.add('visible');
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => status.classList.remove('visible'), 2600);
    }
        function createPanel() {
        host = document.createElement('div');
        host.id = 'br-custom-studio-root';
        shadow = host.attachShadow({ mode: 'open' });

        shadow.innerHTML = `
            <style>
                :host{all:initial;font-family:Arial,Helvetica,sans-serif;color:#eef0f5;font-size:13px;line-height:1.45}
                *{box-sizing:border-box}
                #brcs-launch{position:fixed;right:22px;bottom:22px;z-index:2147483646;width:54px;height:54px;border:1px solid #ffffff30;border-radius:17px;background:linear-gradient(145deg,#f04452,#9f1723);color:#fff;font-weight:800;font-size:15px;letter-spacing:.5px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:0 8px 26px #0008}
                #brcs-panel{position:fixed;right:22px;bottom:88px;z-index:2147483647;width:min(430px,calc(100vw - 28px));max-height:min(720px,calc(100vh - 112px));display:none;flex-direction:column;overflow:hidden;border:1px solid #ffffff20;border-radius:18px;background:#15171d;color:#eef0f5;box-shadow:0 18px 60px #000a}
                #brcs-panel.open{display:flex}
                .top{display:flex;align-items:center;justify-content:space-between;padding:15px 16px;background:#20232b;border-bottom:1px solid #ffffff14}
                .brand{font-weight:800;font-size:15px;letter-spacing:.25px}.sub{color:#9ba3b4;font-size:11px;margin-top:2px}
                .icon-btn{width:32px;height:32px;border:0;border-radius:9px;background:#ffffff12;color:#fff;cursor:pointer;font-size:18px}
                .tabs{display:flex;gap:6px;padding:10px 12px;border-bottom:1px solid #ffffff12;background:#191b22}
                .tab{flex:1;padding:8px 5px;border:1px solid #ffffff12;border-radius:9px;background:#242731;color:#aeb5c4;cursor:pointer;font-size:12px}
                .tab.active{background:#e53946;color:#fff;border-color:#e53946;font-weight:700}
                .content{padding:14px;overflow:auto;min-height:180px}
                .section{display:none}.section.active{display:block}
                .field{margin-bottom:13px}.field label{display:block;margin-bottom:5px;color:#c5cad5;font-weight:600}
                input[type=text],input[type=color],input[type=number],select,textarea{width:100%;border:1px solid #ffffff20;border-radius:9px;background:#20232b;color:#f1f2f6;padding:9px 10px;font:inherit;outline:none}
                input[type=color]{height:38px;padding:4px;cursor:pointer}
                input:focus,select:focus,textarea:focus{border-color:#e53946}
                textarea{resize:vertical;min-height:100px;line-height:1.45}
                .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
                .row{display:flex;gap:8px;align-items:center}.row>*{flex:1}
                .check{display:flex;align-items:center;gap:9px;color:#d4d8e1;margin:7px 0 14px}
                .check input{accent-color:#e53946;width:16px;height:16px}
                .btn{border:0;border-radius:9px;background:#e53946;color:white;padding:9px 12px;font-weight:700;cursor:pointer;font:inherit}
                .btn.secondary{background:#303440;color:#e5e8ef;border:1px solid #ffffff16}
                .btn.danger{background:#6e2730}
                .btn:disabled{opacity:.45;cursor:not-allowed}
                .hint{color:#929aaa;font-size:11px;margin-top:5px}
                .template{display:flex;gap:8px;align-items:center;margin:8px 0;padding:9px;border:1px solid #ffffff14;border-radius:10px;background:#1d2028}
                .template-main{min-width:0;flex:1}.template-name{font-weight:700;overflow-wrap:anywhere}.template-text{color:#9da5b5;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
                .small-btn{border:0;border-radius:8px;background:#303440;color:#fff;padding:7px 9px;cursor:pointer}
                .empty{color:#929aaa;padding:8px 0}
                .reply-category-bar{display:grid;grid-template-columns:1fr;gap:8px;margin-bottom:12px}
                .reply-actions{display:grid;grid-template-columns:1fr auto;gap:8px}
                .reply-item{display:flex;align-items:center;gap:7px;margin:8px 0;padding:9px;border:1px solid #ffffff14;border-radius:10px;background:#1d2028}
                .reply-item .template-main{flex:1;min-width:0}
                .reply-item .small-btn{white-space:nowrap}
                .reply-editor{border:1px solid #ffffff18;border-radius:12px;padding:11px;margin:12px 0;background:#191c23}
                .reply-editor-title{font-weight:700;margin-bottom:9px}
                .reply-editor textarea{min-height:120px}
                .reply-search{margin:8px 0 12px}
                #brcs-status{padding:0 14px 12px;color:#a9e3b4;min-height:20px;opacity:0;transition:opacity .15s}
                #brcs-status.visible{opacity:1}
                .footer{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #ffffff14;background:#191b22}
                .footer .btn{flex:1}
                @media(max-width:520px){#brcs-launch{right:14px;bottom:14px}#brcs-panel{right:10px;bottom:78px}}
                .brcs-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;border-radius:10px;background:#20232b;border:1px solid #ffffff16;margin-bottom:12px}
.brcs-seg button{border:0;border-radius:7px;padding:7px;background:transparent;color:#aeb5c4;font-weight:600;cursor:pointer;font-size:12px}
.brcs-seg button.active{background:#e53946;color:#fff}
.brcs-preview{height:34px;border-radius:10px;border:1px solid #ffffff24;margin-bottom:12px;transition:background .15s ease}
.brcs-presets{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.brcs-preset-dot{width:30px;height:30px;border-radius:50%;border:2px solid #ffffff30;cursor:pointer;padding:0;transition:transform .12s}
.brcs-preset-dot:hover{transform:scale(1.1)}
.brcs-range{width:100%;accent-color:#e53946}
            </style>

            <button id="brcs-launch" title="Открыть BLACK RUSSIA Custom Studio">BR</button>

            <section id="brcs-panel" aria-label="BLACK RUSSIA Custom Studio">
                <header class="top">
                    <div>
                        <div class="brand">BLACK RUSSIA | Custom Studio</div>
                        <div class="sub">Личная панель · версия 1.2.1</div>
                    </div>
                    <button class="icon-btn" id="brcs-close" title="Закрыть">×</button>
                </header>

                <nav class="tabs">
                    <button class="tab active" data-tab="appearance">Дизайн</button>
                    <button class="tab" data-tab="templates">Мои ответы</button>
                    <button class="tab" data-tab="tools">Темы</button>
                    <button class="tab" data-tab="css">CSS</button>
                </nav>

                <main class="content">
                    <section class="section active" data-section="appearance">
    <div class="brcs-seg">
        <button type="button" id="brcs-mode-solid">Сплошной</button>
        <button type="button" id="brcs-mode-grad">Градиент</button>
    </div>

    <div id="brcs-grad-box">
        <div class="field">
            <label>Превью градиента</label>
            <div id="brcs-grad-preview" class="brcs-preview"></div>
        </div>

        <div class="field">
            <label>Готовые пресеты</label>
            <div class="brcs-presets">
                <button type="button" class="brcs-preset-dot" data-c1="#8b0024" data-c2="#161830" data-a="135" style="background:linear-gradient(135deg,#8b0024,#161830)" title="Black Russia"></button>
                <button type="button" class="brcs-preset-dot" data-c1="#0f2027" data-c2="#2c5364" data-a="120" style="background:linear-gradient(120deg,#0f2027,#2c5364)" title="Океан"></button>
                <button type="button" class="brcs-preset-dot" data-c1="#23074d" data-c2="#cc5333" data-a="45" style="background:linear-gradient(45deg,#23074d,#cc5333)" title="Закат"></button>
                <button type="button" class="brcs-preset-dot" data-c1="#1a1a2e" data-c2="#533483" data-a="135" style="background:linear-gradient(135deg,#1a1a2e,#533483)" title="Неон"></button>
                <button type="button" class="brcs-preset-dot" data-c1="#134e5e" data-c2="#71b280" data-a="160" style="background:linear-gradient(160deg,#134e5e,#71b280)" title="Изумруд"></button>
            </div>
        </div>

        <div class="grid2">
            <div class="field"><label for="brcs-g1">Цвет 1 (Основной)</label><input id="brcs-g1" type="color"></div>
            <div class="field"><label for="brcs-g2">Цвет 2 (Градиент)</label><input id="brcs-g2" type="color"></div>
        </div>

        <div class="field">
            <label for="brcs-gangle">Угол градиента: <span id="brcs-gangle-val">135</span>°</label>
            <input id="brcs-gangle" class="brcs-range" type="range" min="0" max="360" step="1">
        </div>

        <div class="field">
            <label for="brcs-gopacity">Прозрачность блоков: <span id="brcs-gopacity-val">65</span>%</label>
            <input id="brcs-gopacity" class="brcs-range" type="range" min="25" max="95" step="1">
        </div>
    </div>

    <div class="field">
        <label for="brcs-theme">Готовая тема</label>
        <select id="brcs-theme">
            <option value="native">Стандартный дизайн форума</option>
            <option value="blackRed">Black / Red</option>
            <option value="graphite">Graphite / Gold</option>
            <option value="midnight">Midnight Blue</option>
            <option value="purple">Dark Purple</option>
            <option value="custom">Мои цвета</option>
        </select>
    </div>

    <div class="grid2">
        <div class="field"><label for="brcs-bg">Фон страницы</label><input id="brcs-bg" type="color"></div>
        <div class="field"><label for="brcs-card">Фон блоков</label><input id="brcs-card" type="color"></div>
        <div class="field"><label for="brcs-text">Цвет текста</label><input id="brcs-text" type="color"></div>
        <div class="field"><label for="brcs-accent">Акцентный цвет</label><input id="brcs-accent" type="color"></div>
    </div>

    <div class="field">
        <label for="brcs-font">Размер текста: <span id="brcs-font-value"></span> px</label>
        <input id="brcs-font" class="brcs-range" type="range" min="12" max="20" step="1">
    </div>

    <label class="check"><input id="brcs-compact" type="checkbox"> Компактные блоки форума</label>
    <div class="hint">Изменения дизайна видны только в твоём браузере.</div>
</section>
                    <section class="section" data-section="templates">
                        <div class="reply-category-bar">
                            <div class="field">
                                <label for="brcs-reply-category">Раздел</label>
                                <select id="brcs-reply-category"></select>
                            </div>
                            <div class="reply-actions">
                                <input id="brcs-new-category" type="text" placeholder="Название нового раздела">
                                <button class="btn" id="brcs-add-category">＋ Раздел</button>
                            </div>
                        </div>

                        <input class="reply-search" id="brcs-reply-search" type="text" placeholder="Поиск по названию и тексту...">

                        <div class="reply-editor">
                            <div class="reply-editor-title" id="brcs-reply-editor-title">Новая заготовка</div>
                            <div class="field">
                                <label for="brcs-reply-name">Название</label>
                                <input id="brcs-reply-name" type="text" placeholder="Например: Одобрено">
                            </div>
                            <div class="field">
                                <label for="brcs-reply-text">Текст ответа</label>
                                <textarea id="brcs-reply-text" placeholder="Введи готовый текст ответа..."></textarea>
                            </div>
                            <div class="row">
                                <button class="btn" id="brcs-save-reply">＋ Добавить заготовку</button>
                                <button class="btn secondary" id="brcs-cancel-reply" hidden>Отмена</button>
                            </div>
                        </div>

                        <div class="hint">Нажатие «Вставить» добавит текст в открытый редактор форума. Ничего не отправляется автоматически. Данные хранятся только в этом браузере.</div>
                        <div id="brcs-template-list"></div>
                    </section>
                                        <section class="section" data-section="tools">
                        <div class="field">
                            <label>Инструменты текущей темы</label>
                            <div class="row">
                                <button class="btn secondary" id="brcs-copy-title">Копировать заголовок</button>
                                <button class="btn secondary" id="brcs-copy-url">Копировать ссылку</button>
                            </div>
                        </div>

                        <div class="field">
                            <label for="brcs-local-title">Локальное название темы</label>
                            <input id="brcs-local-title" type="text" placeholder="Новое название только для меня">
                        </div>

                        <div class="row">
                            <button class="btn" id="brcs-rename">Применить у себя</button>
                            <button class="btn secondary" id="brcs-restore-title">Сбросить</button>
                        </div>

                        <p class="hint">Локальное название меняется только на твоём экране и сохраняется в этом браузере. Оно не изменяет заголовок на сервере форума.</p>

                        <div class="field" style="margin-top:16px">
                            <label>Официальное редактирование форума</label>
                            <button class="btn secondary" id="brcs-native-edit" style="width:100%">Открыть штатное редактирование</button>
                            <p class="hint">Откроет стандартную кнопку редактирования, если она доступна твоему аккаунту. Скрипт не обходит права форума.</p>
                        </div>
                    </section>

                    <section class="section" data-section="css">
                        <div class="field">
                            <label for="brcs-custom-css">Мой CSS-код</label>
                            <textarea id="brcs-custom-css" spellcheck="false" style="min-height:230px;font-family:Consolas,monospace;font-size:12px" placeholder="/* Здесь можно написать свои CSS-правила */
.p-title-value { letter-spacing: 1px; }"></textarea>
                        </div>

                        <div class="row">
                            <button class="btn" id="brcs-save-css">Применить и сохранить</button>
                            <button class="btn secondary" id="brcs-clear-css">Очистить</button>
                        </div>

                        <p class="hint">CSS влияет на отображение форума только у тебя. Не вставляй сюда код JavaScript или неизвестные фрагменты из чужих скриптов.</p>
                    </section>
                </main>

                <div id="brcs-status" role="status"></div>

                <footer class="footer">
                    <button class="btn secondary" id="brcs-export">Экспорт настроек</button>
                    <button class="btn secondary" id="brcs-import">Импорт настроек</button>
                    <input id="brcs-import-file" type="file" accept="application/json,.json" hidden>
                </footer>
            </section>
        `;

        document.documentElement.appendChild(host);
        bindPanelEvents();
        syncControls();
        renderTemplates();
    }
        function bindPanelEvents() {
        const $ = selector => shadow.querySelector(selector);

        $('#brcs-launch').addEventListener('click', () => {
            $('#brcs-panel').classList.toggle('open');
        });

        makeLaunchDraggable();

        $('#brcs-close').addEventListener('click', () => {
            $('#brcs-panel').classList.remove('open');
        });

        shadow.querySelectorAll('[data-tab]').forEach(button => {
            button.addEventListener('click', () => {
                shadow.querySelectorAll('[data-tab]').forEach(item => {
                    item.classList.toggle('active', item === button);
                });

                shadow.querySelectorAll('[data-section]').forEach(section => {
                    section.classList.toggle(
                        'active',
                        section.dataset.section === button.dataset.tab
                    );
                });
            });
        });

        $('#brcs-theme').addEventListener('change', event => {
            settings.theme = event.target.value;

            if (PRESETS[settings.theme]) {
                settings.colors = { ...PRESETS[settings.theme] };
            }

            syncControls();
            applyAppearance();
            saveSettings();
        });

        ['bg', 'card', 'text', 'accent'].forEach(key => {
            $(`#brcs-${key}`).addEventListener('input', event => {
                const colorKey = key === 'bg' ? 'background' : key;
                settings.colors[colorKey] = event.target.value;
                settings.theme = 'custom';
                $('#brcs-theme').value = 'custom';
                applyAppearance();
            });

            $(`#brcs-${key}`).addEventListener('change', saveSettings);
        });

        $('#brcs-font').addEventListener('input', event => {
            settings.fontSize = Number(event.target.value);
            $('#brcs-font-value').textContent = settings.fontSize;
            applyAppearance();
        });

        $('#brcs-font').addEventListener('change', saveSettings);

        $('#brcs-compact').addEventListener('change', event => {
            settings.compact = event.target.checked;
            applyAppearance();
            saveSettings();
        });
                    const updateGradUI = () => {
            const g = settings.gradient;
            $('#brcs-mode-solid').classList.toggle('active', !g.enabled);
            $('#brcs-mode-grad').classList.toggle('active', g.enabled);
            $('#brcs-grad-box').style.display = g.enabled ? 'block' : 'none';
            $('#brcs-grad-preview').style.background = `linear-gradient(${g.angle}deg, ${g.color1}, ${g.color2})`;
            $('#brcs-gangle-val').textContent = g.angle;
            $('#brcs-gopacity-val').textContent = g.cardOpacity;
        };

        $('#brcs-mode-solid').addEventListener('click', () => {
            settings.gradient.enabled = false;
            updateGradUI();
            applyAppearance();
            saveSettings();
        });

        $('#brcs-mode-grad').addEventListener('click', () => {
            settings.gradient.enabled = true;
            if (settings.theme === 'native') settings.theme = 'custom';
            $('#brcs-theme').value = settings.theme;
            updateGradUI();
            applyAppearance();
            saveSettings();
        });

        shadow.querySelectorAll('.brcs-preset-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                settings.gradient.enabled = true;
                settings.gradient.color1 = dot.dataset.c1;
                settings.gradient.color2 = dot.dataset.c2;
                settings.gradient.angle = Number(dot.dataset.a);
                if (settings.theme === 'native') settings.theme = 'custom';
                syncControls();
                applyAppearance();
                saveSettings();
            });
        });

        ['g1', 'g2'].forEach(id => {
            $(`#brcs-${id}`).addEventListener('input', event => {
                settings.gradient[id === 'g1' ? 'color1' : 'color2'] = event.target.value;
                updateGradUI();
                applyAppearance();
            });
            $(`#brcs-${id}`).addEventListener('change', saveSettings);
        });

        $('#brcs-gangle').addEventListener('input', event => {
            settings.gradient.angle = Number(event.target.value);
            updateGradUI();
            applyAppearance();
        });
        $('#brcs-gangle').addEventListener('change', saveSettings);

        $('#brcs-gopacity').addEventListener('input', event => {
            settings.gradient.cardOpacity = Number(event.target.value);
            updateGradUI();
            applyAppearance();
        });
        $('#brcs-gopacity').addEventListener('change', saveSettings);


        $('#brcs-add-category').addEventListener('click', () => {
            const name = $('#brcs-new-category').value.trim();

            if (!name) return showStatus('Введи название раздела.');

            if (settings.replyCategories.some(
                category => category.name.toLowerCase() === name.toLowerCase()
            )) {
                return showStatus('Такой раздел уже существует.');
            }

            const category = {
                id: makeId('cat'),
                name,
                items: []
            };

            settings.replyCategories.push(category);
            settings.activeReplyCategory = category.id;
            $('#brcs-new-category').value = '';

            saveSettings();
            renderTemplates();
        });

        $('#brcs-save-reply').addEventListener('click', saveReplyTemplate);
        $('#brcs-cancel-reply').addEventListener('click', resetReplyEditor);
        $('#brcs-reply-search').addEventListener('input', renderTemplates);

        $('#brcs-reply-category').addEventListener('change', event => {
            settings.activeReplyCategory = event.target.value;
            resetReplyEditor();
            renderTemplates();
            persistSettings();
        });

        $('#brcs-copy-title').addEventListener('click', () => {
            copyText(getCurrentTitle());
        });

        $('#brcs-copy-url').addEventListener('click', () => {
            copyText(location.href);
        });

        $('#brcs-rename').addEventListener('click', () => {
            const name = $('#brcs-local-title').value.trim();

            if (!name) return showStatus('Введи новое локальное название.');

            settings.titleOverrides[currentPageKey()] = name;
            applyLocalTitle();
            saveSettings();
        });

        $('#brcs-restore-title').addEventListener('click', () => {
            delete settings.titleOverrides[currentPageKey()];
            saveSettings();
            location.reload();
        });

        $('#brcs-native-edit').addEventListener('click', openNativeEditor);

        $('#brcs-save-css').addEventListener('click', () => {
            settings.customCSS = $('#brcs-custom-css').value;
            applyAppearance();
            saveSettings();
        });

        $('#brcs-clear-css').addEventListener('click', () => {
            $('#brcs-custom-css').value = '';
            settings.customCSS = '';
            applyAppearance();
            saveSettings();
        });

        $('#brcs-export').addEventListener('click', exportSettings);

        $('#brcs-import').addEventListener('click', () => {
            $('#brcs-import-file').click();
        });

        $('#brcs-import-file').addEventListener('change', importSettings);
    }

    function syncControls() {
        const $ = selector => shadow.querySelector(selector);

        $('#brcs-theme').value = settings.theme;
        $('#brcs-bg').value = settings.colors.background;
        $('#brcs-card').value = settings.colors.card;
        $('#brcs-text').value = settings.colors.text;
        $('#brcs-accent').value = settings.colors.accent;
        $('#brcs-font').value = settings.fontSize;
        $('#brcs-font-value').textContent = settings.fontSize;
        $('#brcs-compact').checked = Boolean(settings.compact);
        $('#brcs-custom-css').value = settings.customCSS || '';
        $('#brcs-local-title').value = settings.titleOverrides[currentPageKey()] || '';
                const g = settings.gradient || DEFAULTS.gradient;
        $('#brcs-mode-solid').classList.toggle('active', !g.enabled);
        $('#brcs-mode-grad').classList.toggle('active', g.enabled);
        $('#brcs-grad-box').style.display = g.enabled ? 'block' : 'none';
        $('#brcs-g1').value = g.color1;
        $('#brcs-g2').value = g.color2;
        $('#brcs-gangle').value = g.angle;
        $('#brcs-gangle-val').textContent = g.angle;
        $('#brcs-gopacity').value = g.cardOpacity;
        $('#brcs-gopacity-val').textContent = g.cardOpacity;
        $('#brcs-grad-preview').style.background = `linear-gradient(${g.angle}deg, ${g.color1}, ${g.color2})`;
    }
        function makeId(prefix) {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function persistSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (error) {
            showStatus('Не удалось сохранить данные в браузере.');
        }
    }

    function resetReplyEditor() {
        shadow.querySelector('#brcs-reply-name').value = '';
        shadow.querySelector('#brcs-reply-text').value = '';
        shadow.querySelector('#brcs-reply-editor-title').textContent = 'Новая заготовка';
        shadow.querySelector('#brcs-save-reply').textContent = '＋ Добавить заготовку';
        shadow.querySelector('#brcs-cancel-reply').hidden = true;
        shadow.querySelector('#brcs-save-reply').dataset.editId = '';
    }

    function saveReplyTemplate() {
        const categoryId = shadow.querySelector('#brcs-reply-category').value;
        const category = settings.replyCategories.find(item => item.id === categoryId);
        const name = shadow.querySelector('#brcs-reply-name').value.trim();
        const text = shadow.querySelector('#brcs-reply-text').value.trim();
        const button = shadow.querySelector('#brcs-save-reply');

        if (!category) return showStatus('Сначала создай или выбери раздел.');
        if (!name || !text) return showStatus('Заполни название и текст ответа.');

        const editId = button.dataset.editId;

        if (editId) {
            const item = category.items.find(entry => entry.id === editId);
            if (item) {
                item.name = name;
                item.text = text;
            }
            showStatus('Заготовка обновлена.');
        } else {
            category.items.push({ id: makeId('reply'), name, text });
            showStatus('Заготовка добавлена.');
        }

        persistSettings();
        resetReplyEditor();
        renderTemplates();
    }

    function editReplyTemplate(category, template) {
        shadow.querySelector('#brcs-reply-name').value = template.name;
        shadow.querySelector('#brcs-reply-text').value = template.text;
        shadow.querySelector('#brcs-reply-editor-title').textContent = 'Редактирование заготовки';
        shadow.querySelector('#brcs-save-reply').textContent = 'Сохранить изменения';
        shadow.querySelector('#brcs-save-reply').dataset.editId = template.id;
        shadow.querySelector('#brcs-cancel-reply').hidden = false;
        shadow.querySelector('#brcs-reply-category').value = category.id;
        shadow.querySelector('#brcs-reply-name').focus();
    }

    function renderTemplates() {
        const list = shadow.querySelector('#brcs-template-list');
        const select = shadow.querySelector('#brcs-reply-category');
        const search = shadow.querySelector('#brcs-reply-search').value.trim().toLowerCase();

        list.innerHTML = '';
        select.innerHTML = '';

        settings.replyCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });

        if (!settings.replyCategories.length) {
            list.innerHTML = '<div class="empty">Создай первый раздел выше.</div>';
            return;
        }

        const active = settings.replyCategories.find(
            item => item.id === settings.activeReplyCategory
        ) || settings.replyCategories[0];

        settings.activeReplyCategory = active.id;
        select.value = active.id;

        const categoryTools = document.createElement('div');
        categoryTools.className = 'row';

        const rename = document.createElement('button');
        rename.className = 'btn secondary';
        rename.textContent = 'Переименовать раздел';

        rename.addEventListener('click', () => {
            const next = prompt('Новое название раздела:', active.name);

            if (next && next.trim()) {
                active.name = next.trim();
                persistSettings();
                renderTemplates();
            }
        });

        const removeCategory = document.createElement('button');
        removeCategory.className = 'btn danger';
        removeCategory.textContent = 'Удалить раздел';
        removeCategory.disabled = settings.replyCategories.length <= 1;

        removeCategory.addEventListener('click', () => {
            if (!confirm(`Удалить раздел «${active.name}» и все его заготовки?`)) return;

            settings.replyCategories = settings.replyCategories.filter(
                item => item.id !== active.id
            );

            settings.activeReplyCategory = settings.replyCategories[0].id;

            resetReplyEditor();
            persistSettings();
            renderTemplates();
        });

        categoryTools.append(rename, removeCategory);
        list.appendChild(categoryTools);

        const items = active.items.filter(item =>
            !search || `${item.name} ${item.text}`.toLowerCase().includes(search)
        );

        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = search
                ? 'Ничего не найдено в этом разделе.'
                : 'В этом разделе пока нет заготовок.';
            list.appendChild(empty);
        }

        items.forEach(template => {
            const item = document.createElement('div');
            item.className = 'reply-item';

            const main = document.createElement('div');
            main.className = 'template-main';

            const name = document.createElement('div');
            name.className = 'template-name';
            name.textContent = template.name;

            const preview = document.createElement('div');
            preview.className = 'template-text';
            preview.textContent = template.text;

            main.append(name, preview);

            const insert = document.createElement('button');
            insert.className = 'small-btn';
            insert.textContent = 'Вставить';
            insert.addEventListener('click', () => insertIntoEditor(template.text));

            const edit = document.createElement('button');
            edit.className = 'small-btn';
            edit.textContent = 'Изм.';
            edit.addEventListener('click', () => editReplyTemplate(active, template));

            const remove = document.createElement('button');
            remove.className = 'small-btn';
            remove.textContent = '×';
            remove.title = 'Удалить заготовку';

            remove.addEventListener('click', () => {
                if (!confirm(`Удалить заготовку «${template.name}»?`)) return;

                active.items = active.items.filter(entry => entry.id !== template.id);
                persistSettings();
                renderTemplates();
            });

            item.append(main, insert, edit, remove);
            list.appendChild(item);
        });
    }
        function makeLaunchDraggable() {
        const button = shadow.querySelector('#brcs-launch');

        if (settings.launchPosition &&
            Number.isFinite(settings.launchPosition.x) &&
            Number.isFinite(settings.launchPosition.y)) {
            button.style.left = `${settings.launchPosition.x}px`;
            button.style.top = `${settings.launchPosition.y}px`;
            button.style.right = 'auto';
            button.style.bottom = 'auto';
        }

        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        let moved = false;
        let suppressClick = false;

        button.addEventListener('pointerdown', event => {
            startX = event.clientX;
            startY = event.clientY;

            const rect = button.getBoundingClientRect();
            originX = rect.left;
            originY = rect.top;

            moved = false;
            button.setPointerCapture(event.pointerId);
        });

        button.addEventListener('pointermove', event => {
            if (!button.hasPointerCapture(event.pointerId)) return;

            const dx = event.clientX - startX;
            const dy = event.clientY - startY;

            if (Math.abs(dx) + Math.abs(dy) > 7) moved = true;
            if (!moved) return;

            const x = Math.max(4, Math.min(
                window.innerWidth - button.offsetWidth - 4,
                originX + dx
            ));

            const y = Math.max(4, Math.min(
                window.innerHeight - button.offsetHeight - 4,
                originY + dy
            ));

            button.style.left = `${x}px`;
            button.style.top = `${y}px`;
            button.style.right = 'auto';
            button.style.bottom = 'auto';
        });

        button.addEventListener('pointerup', event => {
            if (button.hasPointerCapture(event.pointerId)) {
                button.releasePointerCapture(event.pointerId);
            }

            if (moved) {
                const rect = button.getBoundingClientRect();

                settings.launchPosition = {
                    x: Math.round(rect.left),
                    y: Math.round(rect.top)
                };

                persistSettings();
                suppressClick = true;

                setTimeout(() => {
                    suppressClick = false;
                }, 450);
            }
        });

        button.addEventListener('click', event => {
            if (suppressClick) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, true);
    }

    async function copyText(value) {
        try {
            await navigator.clipboard.writeText(String(value || ''));
            showStatus('Скопировано в буфер обмена.');
        } catch (error) {
            const field = document.createElement('textarea');
            field.value = String(value || '');
            field.style.position = 'fixed';
            field.style.opacity = '0';

            document.body.appendChild(field);
            field.select();

            const ok = document.execCommand('copy');
            field.remove();

            showStatus(
                ok
                    ? 'Скопировано в буфер обмена.'
                    : 'Не удалось скопировать текст.'
            );
        }
    }

    function isVisible(element) {
        if (!element) return false;

        const style = getComputedStyle(element);

        return style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            element.getClientRects().length > 0;
    }

    function findEditor() {
        const active = document.activeElement;

        if (active &&
            (active.matches('textarea,input[type="text"]') ||
            active.isContentEditable)) {
            return active;
        }

        const selectors = [
            'textarea[name="message"]',
            'textarea#ctrl_message',
            '.fr-element[contenteditable="true"]',
            '[contenteditable="true"]',
            'textarea'
        ];

        for (const selector of selectors) {
            const candidate = [...document.querySelectorAll(selector)].find(isVisible);
            if (candidate) return candidate;
        }

        for (const frame of document.querySelectorAll('iframe')) {
            try {
                const doc = frame.contentDocument;

                const candidate = doc && (
                    doc.querySelector('.fr-element[contenteditable="true"]') ||
                    doc.querySelector('[contenteditable="true"]') ||
                    doc.body
                );

                if (candidate && candidate.isContentEditable) return candidate;
            } catch (error) {
                // Cross-origin frame: ignore it.
            }
        }

        return null;
    }

    function insertIntoEditor(text) {
        const editor = findEditor();

        if (!editor) {
            showStatus('Не нашёл открытый редактор. Сначала открой поле ответа на форуме.');
            return;
        }

        editor.focus();

        if (editor instanceof HTMLTextAreaElement ||
            editor instanceof HTMLInputElement) {

            const start = Number.isInteger(editor.selectionStart)
                ? editor.selectionStart
                : editor.value.length;

            const end = Number.isInteger(editor.selectionEnd)
                ? editor.selectionEnd
                : editor.value.length;

            editor.setRangeText(text, start, end, 'end');

            editor.dispatchEvent(new Event('input', { bubbles: true }));
            editor.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
            const selection = editor.ownerDocument.getSelection();

            if (selection && selection.rangeCount) {
                const range = selection.getRangeAt(0);

                if (!editor.contains(range.commonAncestorContainer)) {
                    range.selectNodeContents(editor);
                    range.collapse(false);
                }

                range.deleteContents();

                const node = editor.ownerDocument.createTextNode(text);
                range.insertNode(node);

                range.setStartAfter(node);
                range.collapse(true);

                selection.removeAllRanges();
                selection.addRange(range);
            } else {
                editor.appendChild(
                    editor.ownerDocument.createTextNode(text)
                );
            }

            editor.dispatchEvent(new InputEvent('input', {
                bubbles: true,
                inputType: 'insertText',
                data: text
            }));
        }

        showStatus('Текст вставлен. Проверь его перед отправкой.');
    }
        function openNativeEditor() {
        const selectors = [
            'a.actionBar-action--edit',
            'a[href*="/edit"]',
            'a[data-xf-click*="overlay"][href*="edit"]',
            'button[data-xf-click*="editor"]'
        ];

        for (const selector of selectors) {
            const button = [...document.querySelectorAll(selector)].find(isVisible);

            if (button) {
                button.click();
                showStatus('Открыл штатное редактирование форума.');
                return;
            }
        }

        showStatus('Кнопка редактирования не найдена: проверь права аккаунта или открой нужную тему.');
    }

    function exportSettings() {
        const blob = new Blob([JSON.stringify(settings, null, 2)], {
            type: 'application/json'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = 'br-custom-studio-settings.json';
        link.click();

        URL.revokeObjectURL(url);
        showStatus('Файл настроек подготовлен.');
    }

    function importSettings(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = () => {
            try {
                const data = JSON.parse(String(reader.result || ''));

                if (!data || typeof data !== 'object' || !Array.isArray(data.templates)) {
                    throw new Error('Неверный формат');
                }

                settings = {
                    ...clone(DEFAULTS),
                    ...data,
                    colors: { ...DEFAULTS.colors, ...(data.colors || {}) },
                    templates: data.templates,
                    replyCategories: Array.isArray(data.replyCategories)
                        ? data.replyCategories
                        : [],
                    launchPosition: data.launchPosition || null,
                    titleOverrides: data.titleOverrides && typeof data.titleOverrides === 'object'
                        ? data.titleOverrides
                        : {}
                };

                if (!settings.replyCategories.length) {
                    settings.replyCategories = [{
                        id: 'cat_general',
                        name: 'Общие',
                        items: settings.templates.map(item => ({ ...item }))
                    }];
                }

                saveSettings();
                syncControls();
                renderTemplates();
                applyAppearance();
                applyLocalTitle();

                showStatus('Настройки импортированы.');
            } catch (error) {
                showStatus('Не удалось импортировать: файл настроек повреждён или имеет неверный формат.');
            }

            event.target.value = '';
        };

        reader.readAsText(file);
    }

    function installKeyboardShortcut() {
        document.addEventListener('keydown', event => {
            if (event.altKey && event.shiftKey && event.code === 'KeyB') {
                event.preventDefault();

                const panel = shadow.querySelector('#brcs-panel');
                panel.classList.toggle('open');
            }
        });
    }

    function observeForumUpdates() {
        let scheduled = false;

        const observer = new MutationObserver(() => {
            if (scheduled) return;
            scheduled = true;

            requestAnimationFrame(() => {
                applyLocalTitle();
                scheduled = false;
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    function init() {
        addPageStyles();
        createPanel();
        applyLocalTitle();
        installKeyboardShortcut();
        observeForumUpdates();

        console.info('[BR Custom Studio] Загружен. Меню открывается кнопкой BR или Alt+Shift+B.');
    }

    init();
})();
