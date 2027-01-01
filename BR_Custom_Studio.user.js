// ==UserScript==
// @name         BLACK RUSSIA | Custom Studio
// @namespace    https://forum.blackrussia.online/userscripts/br-custom-studio
// @version      1.2.4
// @description  Личная панель оформления для форума BLACK RUSSIA (только дизайн).
// @author       Lew Grozny
// @match        https://forum.blackrussia.online/*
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
        launchPosition: null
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
                return clone(DEFAULTS);
            }

            return {
                ...clone(DEFAULTS),
                ...saved,
                colors: { ...DEFAULTS.colors, ...(saved.colors || {}) },
                gradient: { ...DEFAULTS.gradient, ...(saved.gradient || {}) },
                launchPosition: saved.launchPosition && typeof saved.launchPosition === 'object'
                    ? saved.launchPosition
                    : null
            };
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
                input[type=color],select{width:100%;border:1px solid #ffffff20;border-radius:9px;background:#20232b;color:#f1f2f6;padding:9px 10px;font:inherit;outline:none}
                input[type=color]{height:38px;padding:4px;cursor:pointer}
                select:focus{border-color:#e53946}
                .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
                .check{display:flex;align-items:center;gap:9px;color:#d4d8e1;margin:7px 0 14px}
                .check input{accent-color:#e53946;width:16px;height:16px}
                .hint{color:#929aaa;font-size:11px;margin-top:5px}
                #brcs-status{padding:0 14px 12px;color:#a9e3b4;min-height:20px;opacity:0;transition:opacity .15s}
                #brcs-status.visible{opacity:1}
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
                </main>

                <div id="brcs-status" role="status"></div>
            </section>
        `;

        document.documentElement.appendChild(host);
        bindPanelEvents();
        syncControls();
    }

    function syncControls() {
        const $ = selector => shadow.querySelector(selector);
        const g = settings.gradient;

        $('#brcs-theme').value = settings.theme;
        $('#brcs-bg').value = settings.colors.background;
        $('#brcs-card').value = settings.colors.card;
        $('#brcs-text').value = settings.colors.text;
        $('#brcs-accent').value = settings.colors.accent;

        $('#brcs-g1').value = g.color1;
        $('#brcs-g2').value = g.color2;
        $('#brcs-gangle').value = g.angle;
        $('#brcs-gopacity').value = g.cardOpacity;

        $('#brcs-font').value = settings.fontSize;
        $('#brcs-font-value').textContent = settings.fontSize;
        $('#brcs-compact').checked = Boolean(settings.compact);

        $('#brcs-mode-solid').classList.toggle('active', !g.enabled);
        $('#brcs-mode-grad').classList.toggle('active', g.enabled);
        $('#brcs-grad-box').style.display = g.enabled ? 'block' : 'none';
        $('#brcs-grad-preview').style.background = `linear-gradient(${g.angle}deg, ${g.color1}, ${g.color2})`;
        $('#brcs-gangle-val').textContent = g.angle;
        $('#brcs-gopacity-val').textContent = g.cardOpacity;

        if (settings.launchPosition) {
            const btn = $('#brcs-launch');
            btn.style.left = `${settings.launchPosition.left}px`;
            btn.style.top = `${settings.launchPosition.top}px`;
            btn.style.right = 'auto';
            btn.style.bottom = 'auto';
        }
    }

    function makeLaunchDraggable() {
        const btn = shadow.querySelector('#brcs-launch');
        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let origLeft = 0;
        let origTop = 0;

        btn.addEventListener('pointerdown', event => {
            dragging = true;
            moved = false;
            const rect = btn.getBoundingClientRect();
            startX = event.clientX;
            startY = event.clientY;
            origLeft = rect.left;
            origTop = rect.top;
            btn.setPointerCapture(event.pointerId);
        });

        btn.addEventListener('pointermove', event => {
            if (!dragging) return;
            const dx = event.clientX - startX;
            const dy = event.clientY - startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
            if (!moved) return;

            const maxX = window.innerWidth - btn.offsetWidth - 8;
            const maxY = window.innerHeight - btn.offsetHeight - 8;
            const left = Math.max(8, Math.min(maxX, origLeft + dx));
            const top = Math.max(8, Math.min(maxY, origTop + dy));

            btn.style.left = `${left}px`;
            btn.style.top = `${top}px`;
            btn.style.right = 'auto';
            btn.style.bottom = 'auto';
        });

        btn.addEventListener('pointerup', () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const rect = btn.getBoundingClientRect();
                settings.launchPosition = { left: Math.round(rect.left), top: Math.round(rect.top) };
                saveSettings();
            }
        });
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
    }

    addPageStyles();
    createPanel();
})();
