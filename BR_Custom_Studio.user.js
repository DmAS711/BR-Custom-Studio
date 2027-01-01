// ==UserScript==
// @name         BLACK RUSSIA | Custom Studio
// @namespace    https://forum.blackrussia.online/userscripts/br-custom-studio
// @version      1.2.5
// @description  База панели оформления для форума BLACK RUSSIA под свои блоки.
// @author       Lew Grozny
// @match        https://forum.blackrussia.online/*
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

(() => {
    'use strict';

    const STORAGE_KEY = 'brCustomStudio_custom_v1';
    const DEFAULTS = {
        theme: 'blackRed',
        custom: {} // сюда добавишь значения своих новых полей
    };

    let settings = loadSettings();
    let pageStyle;
    let host;
    let shadow;
    let statusTimer;

    function loadSettings() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            return {
                ...DEFAULTS,
                ...(saved && typeof saved === 'object' ? saved : {}),
                custom: { ...DEFAULTS.custom, ...((saved && saved.custom) || {}) }
            };
        } catch {
            return { ...DEFAULTS, custom: {} };
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            showStatus('Сохранено');
        } catch {
            showStatus('Ошибка сохранения');
        }
    }

    function showStatus(msg) {
        const el = shadow && shadow.querySelector('#brcs-status');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('visible');
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => el.classList.remove('visible'), 2000);
    }

    function applyAppearance() {
        // Здесь будешь применять свои новые настройки к странице
        pageStyle.textContent = '';
    }

    function createPanel() {
        host = document.createElement('div');
        host.id = 'br-custom-studio-root';
        shadow = host.attachShadow({ mode: 'open' });

        shadow.innerHTML = `
            <style>
                :host{all:initial;font-family:Arial,sans-serif;color:#eef0f5;font-size:13px}
                *{box-sizing:border-box}
                #brcs-launch{position:fixed;right:22px;bottom:22px;z-index:2147483646;width:54px;height:54px;border:0;border-radius:17px;background:#e53946;color:#fff;font-weight:800;cursor:pointer}
                #brcs-panel{position:fixed;right:22px;bottom:88px;z-index:2147483647;width:min(430px,calc(100vw - 28px));max-height:min(720px,calc(100vh - 112px));display:none;flex-direction:column;overflow:hidden;border-radius:18px;background:#15171d;border:1px solid #ffffff20}
                #brcs-panel.open{display:flex}
                .top{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#20232b}
                .brand{font-weight:800;font-size:15px}
                .icon-btn{width:32px;height:32px;border:0;border-radius:9px;background:#ffffff12;color:#fff;cursor:pointer;font-size:18px}
                .content{padding:14px;overflow:auto}
                .field{margin-bottom:12px}
                .field label{display:block;margin-bottom:5px;color:#c5cad5;font-weight:600}
                input,select,textarea{width:100%;border:1px solid #ffffff20;border-radius:9px;background:#20232b;color:#f1f2f6;padding:9px 10px;font:inherit}
                .btn{border:0;border-radius:9px;background:#e53946;color:#fff;padding:9px 12px;font-weight:700;cursor:pointer}
                #brcs-status{padding:0 14px 12px;color:#a9e3b4;opacity:0;transition:opacity .15s}
                #brcs-status.visible{opacity:1}
            </style>

            <button id="brcs-launch">BR</button>

            <section id="brcs-panel">
                <header class="top">
                    <div class="brand">BLACK RUSSIA | Custom Studio</div>
                    <button class="icon-btn" id="brcs-close">×</button>
                </header>

                <main class="content" id="brcs-custom-blocks">
                    <!-- ВСТАВЛЯЙ СЮДА СВОИ БЛОКИ -->
                </main>

                <div id="brcs-status"></div>
            </section>
        `;

        pageStyle = document.createElement('style');
        pageStyle.id = 'brcs-page-style';
        document.head.appendChild(pageStyle);
        document.documentElement.appendChild(host);

        shadow.querySelector('#brcs-launch').addEventListener('click', () => {
            shadow.querySelector('#brcs-panel').classList.toggle('open');
        });
        shadow.querySelector('#brcs-close').addEventListener('click', () => {
            shadow.querySelector('#brcs-panel').classList.remove('open');
        });

        applyAppearance();
    }

    createPanel();
})();
