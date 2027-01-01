// ==UserScript==
// @name         BLACK RUSSIA — Personal Style + Forum Tools
// @namespace    https://forum.blackrussia.online/
// @version      1.2.6
// @description  Персональное оформление BLACK RUSSIA + оформленные шаблоны ответов и управление темами.
// @author       Lew Grozny
// @match        https://forum.blackrussia.online/*
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

(() => {
    'use strict';

    const STORAGE_KEY = 'br-personal-style-settings-v1';
    const ROOT_ID = 'br-personal-style-root';
    const STYLE_ID = 'br-personal-style-sheet';

    const DEFAULTS = Object.freeze({
        enabled: true,
        primary: '#8B5CF6',
        secondary: '#D946EF',
        pageBg: '#10111A',
        pageBg2: '#21152E',
        pageGradient: true,
        surface: '#191B27',
        text: '#F5F3FF',
        muted: '#A7A2B8',
        border: '#343047',
        buttonGradient: true,
        angle: 135,
        radius: 14,
        fontSize: 15,
        compact: false
    });

    const PRESETS = {
        purple: {
            name: 'Фиолетовый', primary: '#8B5CF6', secondary: '#D946EF',
            pageBg: '#10111A', pageBg2: '#21152E', surface: '#191B27',
            text: '#F5F3FF', muted: '#A7A2B8', border: '#343047'
        },
        blue: {
            name: 'Синий', primary: '#2563EB', secondary: '#22D3EE',
            pageBg: '#0D1422', pageBg2: '#122B43', surface: '#151F30',
            text: '#EFF6FF', muted: '#9DB2CC', border: '#2A405B'
        },
        red: {
            name: 'Красный', primary: '#E11D48', secondary: '#F97316',
            pageBg: '#180F16', pageBg2: '#30151C', surface: '#241820',
            text: '#FFF1F2', muted: '#C8A6AE', border: '#4A2934'
        },
        emerald: {
            name: 'Изумруд', primary: '#059669', secondary: '#34D399',
            pageBg: '#0C1715', pageBg2: '#102B25', surface: '#14231F',
            text: '#ECFDF5', muted: '#9CC5B5', border: '#29483D'
        },
        gold: {
            name: 'Золото', primary: '#D97706', secondary: '#FACC15',
            pageBg: '#17140E', pageBg2: '#302411', surface: '#252015',
            text: '#FFFBEB', muted: '#C8B990', border: '#4B3D25'
        },
        rose: {
            name: 'Розовый', primary: '#DB2777', secondary: '#FB7185',
            pageBg: '#1A1018', pageBg2: '#321626', surface: '#271A25',
            text: '#FFF1F8', muted: '#C6A4B7', border: '#4A2C40'
        },
        light: {
            name: 'Светлый', primary: '#6D28D9', secondary: '#DB2777',
            pageBg: '#F3F0FA', pageBg2: '#E9E2F7', surface: '#FFFFFF',
            text: '#211A2D', muted: '#6F667B', border: '#D8CFE7'
        }
    };

    const COLOR_KEYS = new Set([
        'primary', 'secondary', 'pageBg', 'pageBg2', 'surface', 'text', 'muted', 'border'
    ]);

    function isHexColor(value) {
        return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    }

    function normalizeSettings(value) {
        const result = { ...DEFAULTS };
        if (!value || typeof value !== 'object' || Array.isArray(value)) return result;

        for (const [key, defaultValue] of Object.entries(DEFAULTS)) {
            if (!(key in value)) continue;
            const next = value[key];

            if (COLOR_KEYS.has(key)) {
                if (isHexColor(next)) result[key] = next.toUpperCase();
            } else if (typeof defaultValue === 'boolean') {
                if (typeof next === 'boolean') result[key] = next;
            } else if (typeof defaultValue === 'number' && Number.isFinite(Number(next))) {
                const number = Number(next);
                if (key === 'angle') result[key] = Math.min(360, Math.max(0, number));
                if (key === 'radius') result[key] = Math.min(28, Math.max(0, number));
                if (key === 'fontSize') result[key] = Math.min(20, Math.max(12, number));
            }
        }
        return result;
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? normalizeSettings(JSON.parse(raw)) : { ...DEFAULTS };
        } catch (error) {
            console.warn('[BR Style] Не удалось прочитать настройки:', error);
            return { ...DEFAULTS };
        }
    }

    let settings = loadSettings();
    let styleElement = null;
    let shadow = null;
    let statusTimer = null;

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            showStatus('Сохранено автоматически');
        } catch (error) {
            console.warn('[BR Style] Не удалось сохранить настройки:', error);
            showStatus('Не удалось сохранить настройки');
        }
    }

    function contrastColor(hex) {
        const normalized = hex.replace('#', '');
        const channels = [0, 2, 4].map(index => parseInt(normalized.slice(index, index + 2), 16));
        const [r, g, b] = channels.map(channel => {
            const value = channel / 255;
            return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return luminance > 0.42 ? '#171321' : '#FFFFFF';
    }

    function applyTheme() {
        const body = document.body;
        if (!body) return;

        body.classList.toggle('br-personal-theme-enabled', settings.enabled);
        body.classList.toggle('br-personal-compact', settings.enabled && settings.compact);
        if (!settings.enabled) return;

        const pageBackground = settings.pageGradient
            ? `linear-gradient(${settings.angle}deg, ${settings.pageBg}, ${settings.pageBg2})`
            : settings.pageBg;
        const buttonImage = settings.buttonGradient
            ? `linear-gradient(${settings.angle}deg, ${settings.primary}, ${settings.secondary})`
            : 'none';

        const variables = {
            '--br-primary': settings.primary,
            '--br-secondary': settings.secondary,
            '--br-page-background': pageBackground,
            '--br-surface': settings.surface,
            '--br-text': settings.text,
            '--br-muted': settings.muted,
            '--br-border': settings.border,
            '--br-button-image': buttonImage,
            '--br-button-text': contrastColor(settings.primary),
            '--br-radius': `${settings.radius}px`,
            '--br-font-size': `${settings.fontSize}px`
        };

        for (const [name, value] of Object.entries(variables)) {
            body.style.setProperty(name, value);
        }

    }

    function addForumStyles() {
        if (document.getElementById(STYLE_ID)) return;

        styleElement = document.createElement('style');
        styleElement.id = STYLE_ID;
        styleElement.textContent = `
            body.br-personal-theme-enabled,
            body.br-personal-theme-enabled .p-pageWrapper,
            body.br-personal-theme-enabled .p-body,
            body.br-personal-theme-enabled .p-body-inner {
                background: var(--br-page-background) !important;
                color: var(--br-text) !important;
                font-size: var(--br-font-size) !important;
            }

            body.br-personal-theme-enabled .p-header,
            body.br-personal-theme-enabled .p-nav,
            body.br-personal-theme-enabled .p-sectionLinks,
            body.br-personal-theme-enabled .p-footer,
            body.br-personal-theme-enabled .block-container,
            body.br-personal-theme-enabled .blockMessage,
            body.br-personal-theme-enabled .block-header,
            body.br-personal-theme-enabled .block-minorHeader,
            body.br-personal-theme-enabled .block-filterBar,
            body.br-personal-theme-enabled .filterBar,
            body.br-personal-theme-enabled .structItem,
            body.br-personal-theme-enabled .message,
            body.br-personal-theme-enabled .message-cell,
            body.br-personal-theme-enabled .message-inner,
            body.br-personal-theme-enabled .formRow,
            body.br-personal-theme-enabled .formSubmitRow,
            body.br-personal-theme-enabled .menu-content,
            body.br-personal-theme-enabled .overlay-content,
            body.br-personal-theme-enabled .offCanvasMenu-content,
            body.br-personal-theme-enabled .p-body-header {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .block-container,
            body.br-personal-theme-enabled .message,
            body.br-personal-theme-enabled .structItem,
            body.br-personal-theme-enabled .menu-content,
            body.br-personal-theme-enabled .overlay-content {
                border-radius: var(--br-radius) !important;
            }

            body.br-personal-theme-enabled :is(
                .button,
                [class*="button--"],
                a.button,
                button,
                input[type="submit"],
                input[type="button"],
                input[type="reset"],
                .pageNav-page,
                .pageNav-jump,
                .tabs-tab.is-active,
                .tabs-tab[aria-selected="true"],
                .menu-linkRow.is-selected,
                .p-navEl.is-selected > .p-navEl-link,
                .p-navgroup-link.is-selected,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            ) {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                color: var(--br-button-text) !important;
                border: 1px solid var(--br-secondary) !important;
                border-radius: max(7px, calc(var(--br-radius) - 5px)) !important;
                box-shadow: 0 3px 12px color-mix(in srgb, var(--br-primary) 22%, transparent) !important;
                text-shadow: none !important;
                transition: filter .16s ease, transform .16s ease, box-shadow .16s ease !important;
            }

            body.br-personal-theme-enabled :is(
                .button, [class*="button--"], a.button, button,
                input[type="submit"], input[type="button"], input[type="reset"],
                .pageNav-page, .pageNav-jump,
                .tabs-tab.is-active, .tabs-tab[aria-selected="true"],
                .menu-linkRow.is-selected,
                .p-navEl.is-selected > .p-navEl-link,
                .p-navgroup-link.is-selected,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle, .block-filterBar-filterToggle
            ) :is(span, i, b, strong, em) {
                color: inherit !important;
            }

            body.br-personal-theme-enabled :is(
                .button:hover, [class*="button--"]:hover, button:hover,
                input[type="submit"]:hover, input[type="button"]:hover,
                .pageNav-page:hover, .pageNav-jump:hover,
                .menu-linkRow.is-selected:hover
            ) {
                filter: brightness(1.12) saturate(1.08) !important;
                transform: translateY(-1px);
                box-shadow: 0 5px 16px color-mix(in srgb, var(--br-primary) 32%, transparent) !important;
            }

            body.br-personal-theme-enabled :is(
                .button:disabled, button:disabled,
                input[type="submit"]:disabled, input[type="button"]:disabled,
                .button.is-disabled, .pageNav-page.is-disabled
            ) {
                opacity: .48 !important;
                filter: grayscale(.25) !important;
                cursor: not-allowed !important;
            }

            body.br-personal-theme-enabled :is(
                input[type="text"], input[type="search"], input[type="email"],
                input[type="password"], input[type="url"], input[type="number"],
                input[type="tel"], textarea, select, .input, .inputGroup input
            ) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: max(6px, calc(var(--br-radius) - 6px)) !important;
                accent-color: var(--br-primary) !important;
            }

            body.br-personal-theme-enabled :is(
                .block-minorHeader, .block-header, .message-attribution,
                .structItem-cell, .formRow-label, .formRow-explain,
                .contentRow-description, .u-muted, .muted
            ) {
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled a:not(.button) {
                color: var(--br-primary);
            }
            body.br-personal-theme-enabled a:not(.button):hover {
                color: var(--br-secondary);
            }

            body.br-personal-theme-enabled :is(h1, h2, h3, h4, .block-textHeader, .contentRow-title) {
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled :is(.u-muted, .muted, .contentRow-description, .formRow-explain) {
                color: var(--br-muted) !important;
            }

            body.br-personal-theme-enabled :is(hr, .block-minorHeader, .structItem, .message-cell, .formRow) {
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :focus-visible {
                outline-color: var(--br-secondary) !important;
            }

            body.br-personal-compact .structItem-cell {
                padding-top: 7px !important;
                padding-bottom: 7px !important;
            }
            body.br-personal-compact .message-cell {
                padding: 10px !important;
            }
            body.br-personal-compact .block-body {
                padding-top: 8px !important;
                padding-bottom: 8px !important;
            }

            /* ============================================================
               BLACK RUSSIA STYLE 1.1.0 — XenForo coverage + radius fixes
               ============================================================ */
            body.br-personal-theme-enabled {
                --br-control-radius: var(--br-radius);
                --br-small-radius: calc(var(--br-radius) * .48);
            }

            /* XenForo forum/category rows (the grey rows visible on the forum index). */
            body.br-personal-theme-enabled :is(
                .node,
                .node--forum,
                .node--category,
                .node--page,
                .node--link,
                .node-body,
                .node-main,
                .node-extra,
                .node-stats,
                .node-icon,
                .block--category .block-body,
                .block--category .block-row,
                .block--category .block-body > .node,
                .block--category .block-body > .block-row
            ) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            /* Keep node internals visually unified with the outer row. */
            body.br-personal-theme-enabled :is(
                .node-body,
                .node-main,
                .node-extra,
                .node-stats,
                .node-icon
            ) {
                background-image: none !important;
                box-shadow: none !important;
            }

            body.br-personal-theme-enabled :is(
                .node,
                .block--category .block-body,
                .block--category .block-row,
                .structItem,
                .block-container,
                .blockMessage,
                .message,
                .menu-content,
                .overlay-content,
                .offCanvasMenu-content
            ) {
                border-radius: var(--br-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(.node, .structItem) {
                border: 1px solid var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .node-title,
                .node-title a,
                .node-description,
                .node-extra-title,
                .node-extra-row,
                .node-statsMeta,
                .node-subNodes,
                .node-subNodeMenu
            ) {
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled :is(
                .node-description,
                .node-extra-row,
                .node-statsMeta,
                .node-subNodes
            ) {
                color: var(--br-muted) !important;
            }

            /* Navigation, search wrapper and user controls. */
            body.br-personal-theme-enabled :is(
                .p-navEl,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup,
                .p-navgroup-link,
                .p-navgroup-link--search,
                .p-navgroup-link--user,
                .p-search,
                .p-search-header,
                .p-sectionLinks-link
            ) {
                border-color: var(--br-border) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .p-navEl.is-selected,
                .p-navEl.is-selected > .p-navEl-link,
                .p-navEl-link.is-selected,
                .p-navgroup-link.is-selected,
                .p-sectionLinks-link.is-selected,
                .p-navgroup-link:hover,
                .p-navEl-link:hover
            ) {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                color: var(--br-button-text) !important;
            }

            body.br-personal-theme-enabled :is(.p-search, .p-search-header) {
                background-color: var(--br-surface) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
            }

            body.br-personal-theme-enabled :is(.p-search, .p-search-header) :is(input, .input) {
                background: transparent !important;
                border: 0 !important;
                border-radius: inherit !important;
                color: var(--br-text) !important;
            }

            /* Make the real button shell and its decorative layers share one radius. */
            body.br-personal-theme-enabled :is(
                .button,
                a.button,
                button,
                input[type="submit"],
                input[type="button"],
                input[type="reset"],
                .pageNav-page,
                .pageNav-jump,
                .tabs-tab,
                .menu-linkRow,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .p-sectionLinks-link,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            ) {
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
                overflow: hidden !important;
                -webkit-mask-image: -webkit-radial-gradient(white, black);
            }

            body.br-personal-theme-enabled :is(
                .button,
                a.button,
                button,
                input[type="submit"],
                input[type="button"],
                input[type="reset"],
                .pageNav-page,
                .pageNav-jump,
                .tabs-tab.is-active,
                .tabs-tab[aria-selected="true"],
                .menu-linkRow.is-selected,
                .p-navEl.is-selected > .p-navEl-link,
                .p-navEl-link.is-selected,
                .p-navgroup-link.is-selected,
                .p-sectionLinks-link.is-selected,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            ) {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                color: var(--br-button-text) !important;
                border-color: var(--br-secondary) !important;
            }

            /* Prevent inner spans/icons from painting a square layer over rounded buttons. */
            body.br-personal-theme-enabled :is(
                .button,
                a.button,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .pageNav-page,
                .pageNav-jump
            )::before,
            body.br-personal-theme-enabled :is(
                .button,
                a.button,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .pageNav-page,
                .pageNav-jump
            )::after {
                border-radius: inherit !important;
            }

            body.br-personal-theme-enabled :is(
                .button > .button-text,
                .button > span,
                a.button > span,
                .p-navEl-link > span,
                .p-navgroup-link > span
            ) {
                border-radius: inherit !important;
                background-color: transparent !important;
                background-image: none !important;
            }

            body.br-personal-theme-enabled :is(
                .button,
                a.button,
                button,
                .pageNav-page,
                .pageNav-jump,
                .p-navEl-link,
                .p-navgroup-link
            ):not(:disabled):hover {
                filter: brightness(1.1) saturate(1.08) !important;
            }

            body.br-personal-theme-enabled :is(
                input[type="text"], input[type="search"], input[type="email"],
                input[type="password"], input[type="url"], input[type="number"],
                input[type="tel"], textarea, select, .input, .inputGroup input
            ) {
                border-radius: var(--br-small-radius) !important;
            }

            /* Theme the remaining common XenForo content surfaces without repainting
               semantic status labels (Approved, Rejected, New, etc.). */
            body.br-personal-theme-enabled :is(
                .block-body,
                .block-row,
                .block-outer,
                .block-outer-opposite,
                .structItem-cell,
                .message-cell,
                .message-inner,
                .formRow,
                .formSubmitRow,
                .menu-row,
                .menu-footer,
                .overlay-title,
                .overlay-footer
            ) {
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .block-body,
                .block-row,
                .menu-row,
                .menu-footer
            ) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
            }
        `;

        /* ============================================================
           BLACK RUSSIA STYLE 1.2.0 — targeted XenForo / UI coverage
           Added from the user's inspected HTML fragments.
           ============================================================ */
        styleElement.textContent += `
            /* Shared surface treatment: account pages, forms and footer widgets. */
            body.br-personal-theme-enabled :is(
                .block-container,
                .block-container--noStripRadius,
                .block-body,
                .block-row,
                .blockLink,
                .uix_extendedFooter,
                .uix_extendedFooter .pageContent,
                .uix_extendedFooterRow,
                .p-footer,
                .p-footer-inner,
                .p-footer-row,
                .p-footer-copyrightRow,
                .p-footer-copyrightRow .pageContent,
                .p-body-sideNavInner,
                .p-body-sideNavContent,
                .uix_sidebar--scroller,
                .offCanvasMenu-content,
                .offCanvasMenu-backdrop,
                .sidePanel,
                .sidePanel__tabPanel,
                .memberOverviewBlock,
                .memberOverviewBlock-seeMore
            ) {
                border-color: var(--br-border) !important;
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled :is(
                .uix_extendedFooter,
                .uix_extendedFooter .pageContent,
                .uix_extendedFooterRow,
                .p-footer-inner,
                .p-footer-row,
                .p-footer-copyrightRow,
                .p-footer-copyrightRow .pageContent,
                .p-body-sideNavInner,
                .p-body-sideNavContent,
                .uix_sidebar--scroller,
                .offCanvasMenu-content,
                .sidePanel,
                .sidePanel__tabPanel,
                .memberOverviewBlock,
                .memberOverviewBlock-seeMore
            ) {
                background-color: var(--br-surface) !important;
            }

            body.br-personal-theme-enabled :is(
                .block-container,
                .block-container--noStripRadius,
                .uix_extendedFooter .block-container,
                .memberOverviewBlock,
                .sidePanel__tabPanel,
                .offCanvasMenu-content
            ) {
                border-radius: var(--br-radius) !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
            }

            /* Block headings and menu headings (including alerts / subforums). */
            body.br-personal-theme-enabled :is(
                .block-header,
                .block-minorHeader,
                .menu-header,
                h3.menu-header,
                h4.menu-header,
                .menu-tabHeader,
                .overlay-title,
                .p-body-header
            ) {
                color: var(--br-text) !important;
                background: var(--br-page-background) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(.block-row, .block-body, .blockLink) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled .blockLink {
                display: block;
                border-color: var(--br-border) !important;
                border-radius: var(--br-small-radius) !important;
                background-clip: padding-box !important;
                transition: background-color .16s ease, color .16s ease, filter .16s ease !important;
            }

            body.br-personal-theme-enabled .blockLink:hover,
            body.br-personal-theme-enabled .blockLink:focus-visible {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                color: var(--br-button-text) !important;
            }

            body.br-personal-theme-enabled .blockLink.is-selected {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                color: var(--br-button-text) !important;
                border-color: var(--br-secondary) !important;
            }

            /* Locked thread notice. */
            body.br-personal-theme-enabled :is(
                .blockStatus-message,
                .blockStatus-message--locked,
                .blockMessage,
                .blockMessage--important
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            /* Profile post comments, reaction summaries and reaction bar. */
            body.br-personal-theme-enabled :is(
                .message-responseRow,
                .message-responseRow--reactions,
                .comment,
                .comment-inner,
                .comment-main,
                .comment-content,
                .comment-contentWrapper,
                .comment-body,
                .comment-footer,
                .comment-actionBar,
                .actionBar,
                .reactionSummary,
                .comment-reactions
            ) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .message-responseRow,
                .message-responseRow--reactions,
                .comment,
                .comment-inner,
                .comment-body,
                .comment-footer,
                .reactionSummary,
                .comment-reactions
            ) {
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .comment-content,
                .comment-contentWrapper,
                .comment-main,
                .comment-actionBar,
                .actionBar
            ) {
                background-image: none !important;
            }

            body.br-personal-theme-enabled :is(
                .reactionsBar-link,
                .reactionSummary,
                .reactionSummary li,
                .comment-reactions,
                .comment-footer,
                .comment-actionBar
            ) {
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .reactionsBar-link:hover {
                color: var(--br-secondary) !important;
            }

            /* Account tab header, profile tabs and search tabs. */
            body.br-personal-theme-enabled :is(
                .menu-tabHeader,
                .block-tabHeader,
                .tabs,
                .hScroller,
                .hScroller-scroll
            ) {
                background-color: var(--br-surface) !important;
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .tabs-tab {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .tabs-tab.is-active,
                .tabs-tab[aria-selected="true"]
            ) {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border-color: var(--br-secondary) !important;
            }

            /* Side panel tabs and off-canvas mobile navigation. */
            body.br-personal-theme-enabled :is(
                .sidePanel__tab,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .offCanvasMenu-subList,
                .offCanvasMenu-subList > li,
                .offCanvasMenu-linkHolder
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .sidePanel__tab--active,
                .sidePanel__tab.is-active,
                .offCanvasMenu-link.is-active,
                .offCanvasMenu-linkHolder.is-selected > .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle.is-active
            ) {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border-color: var(--br-secondary) !important;
            }

            body.br-personal-theme-enabled :is(
                .offCanvasMenu-link:hover,
                .offCanvasMenu-link--splitToggle:hover,
                .sidePanel__tab:hover
            ) {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
            }

            body.br-personal-theme-enabled :is(
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .sidePanel__tab
            ) {
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            /* Forms: all preference rows, selects, checkboxes and notification settings. */
            body.br-personal-theme-enabled :is(
                .formRow,
                .formRow > dt,
                .formRow > dd,
                .formRow-labelWrapper,
                .formRow-label,
                .inputChoices,
                .inputChoices-choice,
                .inputChoices-dependencies,
                .inputChoices-option,
                .notificationChoices,
                .notificationChoices-choice,
                .formSubmitRow,
                .formSubmitRow-controls,
                .formSubmitRow-bar
            ) {
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .formRow,
                .inputChoices-choice,
                .notificationChoices-choice,
                .inputChoices-dependencies,
                .formSubmitRow
            ) {
                background-color: var(--br-surface) !important;
                border-radius: var(--br-small-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .formRow-label,
                .iconic-label,
                .inputChoices-explain,
                .formRow-explain,
                .notificationChoices-choice .iconic
            ) {
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled :is(
                .inputChoices-explain,
                .formRow-explain,
                .inputChoices-explain *,
                .formRow-explain *
            ) {
                color: var(--br-muted) !important;
            }

            body.br-personal-theme-enabled :is(
                .iconic,
                .iconic > i,
                .iconic > i::before,
                .iconic > i::after
            ) {
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .iconic > i {
                background-color: var(--br-surface) !important;
                border-radius: 5px !important;
            }

            body.br-personal-theme-enabled .iconic input:checked + i {
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border-color: var(--br-secondary) !important;
            }

            body.br-personal-theme-enabled :is(
                .iconic input,
                input[type="checkbox"],
                input[type="radio"]
            ) {
                accent-color: var(--br-primary) !important;
            }

            body.br-personal-theme-enabled :is(
                select.input,
                select.js-prefixSelect,
                .formRow select,
                .inputGroup-text,
                .inputGroup .inputGroup-text
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-small-radius) !important;
            }

            body.br-personal-theme-enabled select.input option,
            body.br-personal-theme-enabled select.input optgroup {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
            }

            body.br-personal-theme-enabled .formRowSep,
            body.br-personal-theme-enabled .formSubmitRow-bar {
                border-color: var(--br-border) !important;
                background-color: var(--br-border) !important;
            }

            /* Notification preference rows. */
            body.br-personal-theme-enabled :is(
                .notificationChoices,
                .notificationChoices-choice,
                .notificationChoices-choice--alert,
                .notificationChoices-choice--push
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
                border-radius: var(--br-small-radius) !important;
            }

            /* Save / submit row: ensure the button shell, not only its fill, is rounded. */
            body.br-personal-theme-enabled .formSubmitRow-controls :is(
                .button,
                button,
                input[type="submit"]
            ) {
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
            }

            /* Staff bar and dropdown menus. */
            body.br-personal-theme-enabled :is(
                .p-staffBar,
                .p-staffBar-inner,
                .p-staffBar .pageContent
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .p-staffBar-link {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border: 1px solid var(--br-secondary) !important;
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .menu,
                .menu-content,
                .menu-scroller,
                .menu-row,
                .menu-footer
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(.menu, .menu-content) {
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(.menu-linkRow, .menu-row) {
                border-radius: var(--br-small-radius) !important;
                color: var(--br-text) !important;
            }

            body.br-personal-theme-enabled .menu-linkRow:hover {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
            }

            /* Prefix picker: tint the controls but preserve semantic prefix colours. */
            body.br-personal-theme-enabled :is(
                .inputGroup-text,
                .menuTrigger--prefix,
                .js-activePrefix,
                .menu-scroller.js-prefixMenuContent,
                .menuPrefix,
                .menuPrefix--none
            ) {
                border-radius: var(--br-small-radius) !important;
                border-color: var(--br-border) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled .menuTrigger--prefix {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
            }

            body.br-personal-theme-enabled .menu-row .menuPrefix {
                display: inline-block;
                padding: 5px 9px;
                border: 1px solid rgba(255,255,255,.12) !important;
                /* Keep XenForo's red / green / yellow / blue status colours intact. */
            }

            body.br-personal-theme-enabled .menuPrefix--none {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
            }

            /* Member list / tooltip cards. */
            body.br-personal-theme-enabled :is(
                .memberTooltip,
                .memberTooltip-actions,
                .memberTooltip .buttonGroup,
                .memberOverviewBlock-seeMore,
                .fauxBlockLink-linkRow
            ) {
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
                background-color: var(--br-surface) !important;
            }

            body.br-personal-theme-enabled :is(
                .memberTooltip,
                .memberTooltip-actions,
                .memberOverviewBlock-seeMore
            ) {
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled .memberTooltip-actions .buttonGroup {
                background: transparent !important;
            }

            body.br-personal-theme-enabled .memberTooltip-actions :is(.button, .button--link) {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border: 1px solid var(--br-secondary) !important;
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled .memberOverviewBlock-seeMore a,
            body.br-personal-theme-enabled .fauxBlockLink-linkRow {
                color: var(--br-primary) !important;
            }

            body.br-personal-theme-enabled .memberOverviewBlock-seeMore a:hover,
            body.br-personal-theme-enabled .fauxBlockLink-linkRow:hover {
                color: var(--br-secondary) !important;
            }

            /* Forum footer links and social controls. */
            body.br-personal-theme-enabled :is(
                .p-footer-linkList,
                .p-footer-linkList li,
                .p-footer-choosers,
                .uix_socialMedia,
                .uix_socialMedia li
            ) {
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .p-footer-linkList a,
                .uix_socialMedia a
            ) {
                color: var(--br-text) !important;
                border-radius: var(--br-small-radius) !important;
            }

            body.br-personal-theme-enabled :is(
                .p-footer-linkList a:hover,
                .uix_socialMedia a:hover
            ) {
                color: var(--br-secondary) !important;
            }

            /* Ensure common nested layers do not paint square corners above rounded shells. */
            body.br-personal-theme-enabled :is(
                .block-container,
                .block-container--noStripRadius,
                .menu-content,
                .offCanvasMenu-content,
                .sidePanel__tabPanel,
                .comment,
                .message-responseRow,
                .memberTooltip,
                .p-search,
                .p-search-header
            ) > :is(.block-header, .block-minorHeader, .block-body, .menu-header, .menu-row, .comment-inner) {
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(
                .button,
                .button--link,
                .buttonGroup .button,
                .p-staffBar-link,
                .sidePanel__tab,
                .tabs-tab,
                .blockLink,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .menu-linkRow,
                .menuTrigger--prefix
            ) :is(span, i, b, strong, em, .button-text) {
                color: inherit !important;
                border-radius: inherit !important;
                background-color: transparent !important;
                background-image: none !important;
            }

            body.br-personal-theme-enabled :is(
                .p-staffBar-link:hover,
                .sidePanel__tab:hover,
                .blockLink:hover,
                .offCanvasMenu-link:hover,
                .tabs-tab:hover,
                .button--link:hover
            ) {
                filter: brightness(1.1) saturate(1.08) !important;
            }

            /* ============================================================
               BLACK RUSSIA STYLE 1.2.1 — consistent button geometry
               Apply the radius to the actual clickable element (not only
               its gradient/background layer), including XenForo ripple UI.
               ============================================================ */
            body.br-personal-theme-enabled :is(
                .button,
                [class^="button--"],
                [class*=" button--"],
                a[class*="button--"],
                button,
                input[type="button"],
                input[type="submit"],
                input[type="reset"],
                [role="button"],
                .rippleButton,
                .blockLink,
                .tabs-tab,
                .pageNav-page,
                .pageNav-jump,
                .menuTrigger,
                .menuTrigger--prefix,
                .menu-linkRow,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .p-sectionLinks-link,
                .p-staffBar-link,
                .sidePanel__tab,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle,
                .memberTooltip-actions a,
                .memberOverviewBlock-seeMore a
            ) {
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
                -webkit-mask-image: -webkit-radial-gradient(white, black) !important;
                isolation: isolate;
            }

            body.br-personal-theme-enabled :is(
                .button,
                [class^="button--"],
                [class*=" button--"],
                button,
                [role="button"],
                .rippleButton,
                .blockLink,
                .tabs-tab,
                .pageNav-page,
                .pageNav-jump,
                .menuTrigger,
                .menuTrigger--prefix,
                .menu-linkRow,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .p-sectionLinks-link,
                .p-staffBar-link,
                .sidePanel__tab,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            )::before,
            body.br-personal-theme-enabled :is(
                .button,
                [class^="button--"],
                [class*=" button--"],
                button,
                [role="button"],
                .rippleButton,
                .blockLink,
                .tabs-tab,
                .pageNav-page,
                .pageNav-jump,
                .menuTrigger,
                .menuTrigger--prefix,
                .menu-linkRow,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .p-sectionLinks-link,
                .p-staffBar-link,
                .sidePanel__tab,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            )::after {
                border-radius: inherit !important;
                clip-path: inset(0 round var(--br-control-radius)) !important;
            }

            body.br-personal-theme-enabled :is(
                .button,
                [class^="button--"],
                [class*=" button--"],
                button,
                [role="button"],
                .rippleButton,
                .blockLink,
                .tabs-tab,
                .pageNav-page,
                .pageNav-jump,
                .menuTrigger,
                .menuTrigger--prefix,
                .menu-linkRow,
                .p-navEl-link,
                .p-navEl-splitTrigger,
                .p-navgroup-link,
                .p-sectionLinks-link,
                .p-staffBar-link,
                .sidePanel__tab,
                .offCanvasMenu-link,
                .offCanvasMenu-link--splitToggle,
                .actionBar-action--menuTrigger,
                .filterBar-filterToggle,
                .block-filterBar-filterToggle
            ) > :is(.ripple-container, .button-text) {
                border-radius: inherit !important;
                overflow: hidden !important;
                background-clip: padding-box !important;
            }

            /* Ripple overlay is a separate child in XenForo themes; clip it to
               the clickable shell so it cannot leave square corners visible. */
            body.br-personal-theme-enabled :is(
                .button,
                [class^="button--"],
                [class*=" button--"],
                .blockLink,
                .offCanvasMenu-link,
                .tabs-tab
            ) .ripple-container {
                border-radius: inherit !important;
                overflow: hidden !important;
                clip-path: inset(0 round var(--br-control-radius)) !important;
            }

            /* Keep the same radius for the link-style buttons in user cards. */
            body.br-personal-theme-enabled .memberTooltip-actions :is(a.button, a.button--link, .button) {
                border-radius: var(--br-control-radius) !important;
                overflow: hidden !important;
            }

            /* Narrow screens: prevent the new side / footer surfaces from clipping content. */
            @media (max-width: 700px) {
                body.br-personal-theme-enabled :is(
                    .offCanvasMenu-content,
                    .p-body-sideNavContent,
                    .sidePanel__tabPanel
                ) {
                    max-width: 100% !important;
                }
                body.br-personal-theme-enabled .p-staffBar-inner {
                    border-radius: var(--br-control-radius) !important;
                }
            }

            /* Signature expand / collapse control. */
            body.br-personal-theme-enabled .uix_signatureExpand {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 6px !important;
                padding: 7px 12px !important;
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border: 1px solid var(--br-secondary) !important;
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
                font-weight: 600 !important;
                cursor: pointer !important;
                transition: filter .16s ease, transform .16s ease, box-shadow .16s ease !important;
            }

            body.br-personal-theme-enabled .uix_signatureExpand:hover {
                color: var(--br-button-text) !important;
                filter: brightness(1.12) saturate(1.08) !important;
                box-shadow: 0 4px 14px color-mix(in srgb, var(--br-primary) 28%, transparent) !important;
            }

            /* Froala editor: toolbar, editing surface and menus. */
            body.br-personal-theme-enabled :is(
                .fr-box,
                .fr-toolbar,
                .fr-second-toolbar,
                .fr-wrapper,
                .fr-element,
                .fr-popup,
                .fr-modal,
                .fr-dropdown-menu,
                .fr-dropdown-wrapper,
                .fr-dropdown-content,
                .fr-more-toolbar
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .fr-box {
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-control-radius) !important;
                background-clip: padding-box !important;
            }

            body.br-personal-theme-enabled :is(.fr-toolbar, .fr-second-toolbar) {
                border-color: var(--br-border) !important;
                box-shadow: none !important;
            }

            body.br-personal-theme-enabled .fr-toolbar .fr-btn-grp {
                border-color: var(--br-border) !important;
            }

            /* Neutral toolbar buttons; selected and hovered commands use the theme accent. */
            body.br-personal-theme-enabled .fr-toolbar .fr-btn {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                background-image: none !important;
                border-color: transparent !important;
                border-radius: var(--br-small-radius) !important;
                box-shadow: none !important;
                text-shadow: none !important;
            }

            body.br-personal-theme-enabled .fr-toolbar .fr-btn:hover,
            body.br-personal-theme-enabled .fr-toolbar .fr-btn:focus-visible,
            body.br-personal-theme-enabled .fr-toolbar .fr-btn.fr-active,
            body.br-personal-theme-enabled .fr-toolbar .fr-btn[aria-expanded="true"],
            body.br-personal-theme-enabled .fr-toolbar .fr-btn[aria-pressed="true"] {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border-color: var(--br-secondary) !important;
            }

            body.br-personal-theme-enabled .fr-toolbar .fr-btn.fr-disabled,
            body.br-personal-theme-enabled .fr-toolbar .fr-btn[aria-disabled="true"] {
                color: var(--br-muted) !important;
                opacity: .48 !important;
                background-image: none !important;
                cursor: not-allowed !important;
            }

            /* Froala dropdowns and command lists. */
            body.br-personal-theme-enabled :is(
                .fr-dropdown-menu,
                .fr-dropdown-wrapper,
                .fr-dropdown-content,
                .fr-popup,
                .fr-modal
            ) {
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-small-radius) !important;
                box-shadow: 0 8px 24px color-mix(in srgb, var(--br-page-background) 55%, transparent) !important;
            }

            body.br-personal-theme-enabled :is(
                .fr-dropdown-list,
                .fr-dropdown-list li,
                .fr-dropdown-list li a,
                .fr-dropdown-list .fr-command,
                .fr-popup .fr-command:not(.fr-color),
                .fr-modal .fr-command:not(.fr-color)
            ) {
                color: var(--br-text) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled :is(
                .fr-dropdown-list li a:hover,
                .fr-dropdown-list li a[aria-selected="true"],
                .fr-dropdown-list .fr-command:hover,
                .fr-popup .fr-command:not(.fr-color):hover,
                .fr-modal .fr-command:not(.fr-color):hover
            ) {
                color: var(--br-button-text) !important;
                background-color: var(--br-primary) !important;
                background-image: var(--br-button-image) !important;
                border-color: var(--br-secondary) !important;
            }

            /* Editable text, placeholder, popup fields and separators. */
            body.br-personal-theme-enabled .fr-wrapper {
                background-color: var(--br-surface) !important;
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .fr-element {
                color: var(--br-text) !important;
                caret-color: var(--br-primary) !important;
            }

            body.br-personal-theme-enabled .fr-placeholder {
                color: var(--br-muted) !important;
                opacity: .9 !important;
            }

            body.br-personal-theme-enabled :is(
                .fr-popup input:not([type="color"]),
                .fr-popup textarea,
                .fr-modal input:not([type="color"]),
                .fr-modal textarea
            ) {
                color: var(--br-text) !important;
                background-color: var(--br-surface) !important;
                border: 1px solid var(--br-border) !important;
                border-radius: var(--br-small-radius) !important;
            }

            body.br-personal-theme-enabled :is(
                .fr-separator,
                .fr-newline,
                .fr-popup .fr-input-line,
                .fr-modal .fr-input-line
            ) {
                border-color: var(--br-border) !important;
            }

            body.br-personal-theme-enabled .fr-element a {
                color: var(--br-primary) !important;
            }
            body.br-personal-theme-enabled .fr-element a:hover {
                color: var(--br-secondary) !important;
            }
        `;
        (document.head || document.documentElement).appendChild(styleElement);
    }

    function showStatus(message) {
        const status = shadow?.querySelector('[data-status]');
        if (!status) return;
        status.textContent = message;
        status.classList.add('visible');
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => status.classList.remove('visible'), 1800);
    }

    function panelMarkup() {
        const colorField = (key, label) => `
            <label class="color-row">
                <span>${label}</span>
                <input type="color" data-setting="${key}" aria-label="${label}">
            </label>`;

        return `
            <button class="launcher" type="button" data-action="toggle" aria-label="Открыть настройки оформления" aria-expanded="false">
                <span class="launcher-mark">BR</span><span class="launcher-label">STYLE</span>
            </button>
            <section class="panel" aria-label="Настройки оформления" aria-hidden="true">
                <header class="topbar">
                    <div class="brand">
                        <span class="brand-mark">BR</span>
                        <div><strong>BLACK RUSSIA</strong><small>PERSONAL STYLE</small></div>
                    </div>
                    <button class="icon-btn" type="button" data-action="close" aria-label="Закрыть">✕</button>
                </header>

                <nav class="tabs" aria-label="Разделы настроек">
                    <button type="button" class="tab active" data-tab="colors">Цвета</button>
                    <button type="button" class="tab" data-tab="layout">Интерфейс</button>
                </nav>

                <div class="panel-scroll">
                    <div class="view active" data-view="colors">
                        <div class="section-heading"><span>Цветовая схема</span><span class="hint">Мгновенный просмотр</span></div>
                        <div class="switch-row">
                            <div><strong>Моя тема</strong><small>Включить персональное оформление</small></div>
                            <label class="switch"><input type="checkbox" data-setting="enabled"><span></span></label>
                        </div>

                        <div class="section-heading"><span>Готовые сочетания</span></div>
                        <div class="presets">
                            ${Object.entries(PRESETS).map(([id, preset]) => `
                                <button type="button" class="preset" data-preset="${id}">
                                    <span class="swatches"><i style="background:${preset.primary}"></i><i style="background:${preset.secondary}"></i></span>
                                    <span>${preset.name}</span>
                                </button>`).join('')}
                        </div>

                        <div class="section-heading"><span>Кнопки и акценты</span></div>
                        <div class="color-grid">
                            ${colorField('primary', 'Основной цвет')}
                            ${colorField('secondary', 'Второй цвет')}
                        </div>
                        <div class="switch-row compact-row">
                            <div><strong>Градиент кнопок</strong><small>Окрашивает основные и дополнительные кнопки</small></div>
                            <label class="switch"><input type="checkbox" data-setting="buttonGradient"><span></span></label>
                        </div>

                        <div class="section-heading"><span>Фон и карточки</span></div>
                        <div class="color-grid">
                            ${colorField('pageBg', 'Фон страницы')}
                            ${colorField('pageBg2', 'Второй цвет фона')}
                            ${colorField('surface', 'Карточки и блоки')}
                            ${colorField('border', 'Границы')}
                        </div>
                        <div class="switch-row compact-row">
                            <div><strong>Градиент страницы</strong><small>Плавный переход между цветами фона</small></div>
                            <label class="switch"><input type="checkbox" data-setting="pageGradient"><span></span></label>
                        </div>

                        <div class="section-heading"><span>Текст</span></div>
                        <div class="color-grid">
                            ${colorField('text', 'Основной текст')}
                            ${colorField('muted', 'Вторичный текст')}
                        </div>
                    </div>

                    <div class="view" data-view="layout">
                        <div class="section-heading"><span>Размеры и форма</span></div>
                        <label class="range-row">
                            <span><strong>Закругление углов</strong><output data-output="radius"></output></span>
                            <input type="range" min="0" max="28" step="1" data-setting="radius">
                        </label>
                        <label class="range-row">
                            <span><strong>Размер текста</strong><output data-output="fontSize"></output></span>
                            <input type="range" min="12" max="20" step="1" data-setting="fontSize">
                        </label>
                        <label class="range-row">
                            <span><strong>Угол градиента</strong><output data-output="angle"></output></span>
                            <input type="range" min="0" max="360" step="5" data-setting="angle">
                        </label>
                        <div class="switch-row">
                            <div><strong>Компактный режим</strong><small>Уменьшает отступы между темами и сообщениями</small></div>
                            <label class="switch"><input type="checkbox" data-setting="compact"><span></span></label>
                        </div>
                        <div class="preview-wrap">
                            <span class="preview-title">Пример оформления</span>
                            <div class="preview-card">
                                <div class="preview-head"><i></i><span>BLACK RUSSIA</span></div>
                                <p>Так будут выглядеть карточки и кнопки</p>
                                <button type="button" class="preview-button">Пример кнопки</button>
                            </div>
                        </div>
                        <p class="note">Изменения затрагивают только отображение форума в этом браузере и не меняют публикации или настройки аккаунта.</p>
                    </div>
                </div>

                <footer class="footer">
                    <span class="status" data-status>Сохранено автоматически</span>
                    <div class="footer-actions">
                        <button type="button" class="secondary-btn" data-action="reset">Сбросить</button>
                        <button type="button" class="primary-btn" data-action="export">Экспорт</button>
                        <button type="button" class="secondary-btn" data-action="import">Импорт</button>
                        <input type="file" accept="application/json,.json" data-import-file hidden>
                    </div>
                </footer>
            </section>`;
    }

    function panelStyles() {
        return `
            :host { all: initial; position: fixed; inset: auto 0 0 auto; z-index: 2147483647; color-scheme: dark; }
            * { box-sizing: border-box; }
            button, input { font: inherit; }
            button { -webkit-tap-highlight-color: transparent; }
            .launcher {
                position: fixed; right: 20px; bottom: 20px; display: flex; align-items: center; gap: 9px;
                min-height: 48px; padding: 6px 15px 6px 7px; border: 1px solid rgba(255,255,255,.2);
                border-radius: 999px; color: #fff; background: linear-gradient(135deg,#7c3aed,#c026d3);
                box-shadow: 0 8px 26px rgba(0,0,0,.35), 0 0 24px rgba(139,92,246,.25);
                cursor: pointer; font-size: 12px; font-weight: 800; letter-spacing: .12em;
            }
            .launcher-mark, .brand-mark { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%;
                color: #fff; background: rgba(255,255,255,.18); border: 1px solid rgba(255,255,255,.3); font-weight: 900; letter-spacing: -.05em; }
            .launcher-label { padding-right: 1px; }
            .panel {
                position: fixed; right: 20px; bottom: 78px; display: none; flex-direction: column;
                width: 370px; max-width: calc(100vw - 24px); max-height: min(790px, calc(100dvh - 100px));
                overflow: hidden; border: 1px solid #393147; border-radius: 20px; color: #f5f3ff;
                background: linear-gradient(160deg,#171522 0%,#11111a 100%);
                box-shadow: 0 22px 70px rgba(0,0,0,.55), 0 0 32px rgba(139,92,246,.12);
                font: 14px/1.4 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            }
            .panel.open { display: flex; animation: br-enter .18s ease-out; }
            @keyframes br-enter { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
            .topbar { display: flex; align-items: center; justify-content: space-between; padding: 17px 17px 14px; border-bottom: 1px solid #30283b; }
            .brand { display: flex; align-items: center; gap: 11px; }
            .brand-mark { width: 39px; height: 39px; border-radius: 12px; background: linear-gradient(135deg,#7c3aed,#c026d3); border: 0; }
            .brand strong { display: block; font-size: 12px; letter-spacing: .12em; }
            .brand small { display: block; margin-top: 2px; color: #a99dbb; font-size: 9px; letter-spacing: .2em; }
            .icon-btn { width: 34px; height: 34px; border: 1px solid #393147; border-radius: 10px; color: #d7cde6; background: #211d2b; cursor: pointer; }
            .tabs { display: flex; gap: 6px; padding: 10px 14px 0; }
            .tab { flex: 1; padding: 9px 12px; border: 1px solid transparent; border-radius: 10px; color: #a99dbb; background: transparent; cursor: pointer; font-size: 12px; font-weight: 700; }
            .tab.active { color: #fff; border-color: #514067; background: linear-gradient(135deg,rgba(124,58,237,.35),rgba(192,38,211,.2)); }
            .panel-scroll { overflow: auto; overscroll-behavior: contain; padding: 4px 16px 12px; scrollbar-width: thin; scrollbar-color: #514067 transparent; }
            .view { display: none; }
            .view.active { display: block; }
            .section-heading { display: flex; justify-content: space-between; align-items: center; margin: 17px 0 10px; color: #ded5eb; font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
            .hint { color: #867b98; font-size: 9px; font-weight: 500; letter-spacing: 0; text-transform: none; }
            .switch-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; border: 1px solid #30283b; border-radius: 13px; background: rgba(255,255,255,.025); }
            .switch-row strong { display: block; color: #f4efff; font-size: 12px; }
            .switch-row small { display: block; margin-top: 3px; color: #92879f; font-size: 10px; line-height: 1.35; }
            .compact-row { margin-top: 9px; }
            .switch { position: relative; flex: 0 0 auto; width: 42px; height: 24px; }
            .switch input { position: absolute; width: 1px; height: 1px; opacity: 0; }
            .switch span { position: absolute; inset: 0; border-radius: 30px; background: #393344; border: 1px solid #51465f; cursor: pointer; transition: .18s; }
            .switch span::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #c9c0d3; transition: .18s; }
            .switch input:checked + span { background: linear-gradient(135deg,#7c3aed,#c026d3); border-color: #a77af8; }
            .switch input:checked + span::after { left: 21px; background: #fff; }
            .switch input:focus-visible + span { outline: 2px solid #e9d5ff; outline-offset: 3px; }
            .presets { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; }
            .preset { display: flex; flex-direction: column; align-items: flex-start; gap: 7px; min-width: 0; padding: 9px;
                border: 1px solid #332b40; border-radius: 12px; color: #cfc5dd; background: #1b1824; cursor: pointer; text-align: left; font-size: 10px; }
            .preset:hover, .preset:focus-visible { border-color: #9870d9; background: #252033; }
            .swatches { display: flex; gap: 5px; }
            .swatches i { display: block; width: 24px; height: 13px; border-radius: 5px; border: 1px solid rgba(255,255,255,.2); }
            .color-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
            .color-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; padding: 8px 9px; border: 1px solid #30283b; border-radius: 11px; color: #c9bfd7; background: rgba(255,255,255,.025); font-size: 10px; }
            .color-row input[type="color"] { width: 30px; height: 26px; padding: 2px; border: 1px solid #51465f; border-radius: 7px; background: #211d2b; cursor: pointer; }
            .range-row { display: block; margin: 12px 0; padding: 12px; border: 1px solid #30283b; border-radius: 12px; background: rgba(255,255,255,.025); }
            .range-row span { display: flex; align-items: center; justify-content: space-between; color: #ded5eb; font-size: 11px; }
            output { color: #c4a4ff; font-variant-numeric: tabular-nums; }
            input[type="range"] { display: block; width: 100%; margin: 13px 0 2px; accent-color: #a855f7; cursor: pointer; }
            .preview-wrap { margin-top: 18px; }
            .preview-title { display: block; margin-bottom: 8px; color: #92879f; font-size: 10px; }
            .preview-card { padding: 13px; border: 1px solid #393147; border-radius: 13px; background: #201b2b; }
            .preview-head { display: flex; align-items: center; gap: 8px; color: #f5f3ff; font-size: 10px; font-weight: 800; letter-spacing: .08em; }
            .preview-head i { width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg,#8b5cf6,#d946ef); }
            .preview-card p { color: #a99dbb; font-size: 10px; }
            .preview-button { padding: 8px 12px; border: 0; border-radius: 8px; color: #fff; background: linear-gradient(135deg,#8b5cf6,#d946ef); font-size: 10px; font-weight: 700; }
            .note { margin: 14px 1px 5px; color: #8e849c; font-size: 10px; line-height: 1.5; }
            .footer { padding: 10px 15px 13px; border-top: 1px solid #30283b; background: rgba(0,0,0,.12); }
            .status { display: block; min-height: 15px; margin-bottom: 8px; color: #8f84a0; text-align: center; font-size: 9px; opacity: .85; }
            .status.visible { color: #c4a4ff; }
            .footer-actions { display: flex; gap: 7px; }
            .footer-actions button { flex: 1; min-height: 34px; padding: 7px 8px; border-radius: 9px; cursor: pointer; font-size: 10px; font-weight: 700; }
            .primary-btn { border: 1px solid #a78bfa; color: #fff; background: linear-gradient(135deg,#7c3aed,#c026d3); }
            .secondary-btn { border: 1px solid #453950; color: #d8cde6; background: #211d2b; }
            button:focus-visible { outline: 2px solid #e9d5ff; outline-offset: 2px; }
            @media (max-width: 600px) {
                .launcher { right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); min-height: 46px; }
                .panel { right: 8px; bottom: calc(68px + env(safe-area-inset-bottom)); width: calc(100vw - 16px); max-width: 430px; max-height: calc(100dvh - 88px - env(safe-area-inset-bottom)); border-radius: 18px; }
                .topbar { padding: 13px 14px 11px; }
                .panel-scroll { padding-right: 13px; padding-left: 13px; }
                .footer { padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
            }
            @media (max-width: 360px) {
                .presets { grid-template-columns: repeat(2,minmax(0,1fr)); }
                .color-grid { grid-template-columns: 1fr; }
            }
            @media (prefers-reduced-motion: reduce) {
                *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
            }
        `;
    }

    function syncControls() {
        if (!shadow) return;
        for (const element of shadow.querySelectorAll('[data-setting]')) {
            const key = element.dataset.setting;
            if (!(key in settings)) continue;
            if (element.type === 'checkbox') element.checked = Boolean(settings[key]);
            else element.value = settings[key];
        }
        for (const element of shadow.querySelectorAll('[data-output]')) {
            const key = element.dataset.output;
            element.textContent = key === 'radius' ? `${settings[key]} px`
                : key === 'fontSize' ? `${settings[key]} px`
                    : `${settings[key]}°`;
        }
    }

    function setPanelOpen(open) {
        const panel = shadow.querySelector('.panel');
        const launcher = shadow.querySelector('.launcher');
        panel.classList.toggle('open', open);
        panel.setAttribute('aria-hidden', String(!open));
        launcher.setAttribute('aria-expanded', String(open));
    }

    function setTab(tabName) {
        shadow.querySelectorAll('[data-tab]').forEach(button => {
            button.classList.toggle('active', button.dataset.tab === tabName);
        });
        shadow.querySelectorAll('[data-view]').forEach(view => {
            view.classList.toggle('active', view.dataset.view === tabName);
        });
    }

    function updateSetting(key, value) {
        if (COLOR_KEYS.has(key)) {
            if (!isHexColor(value)) return;
            settings[key] = value.toUpperCase();
        } else if (typeof DEFAULTS[key] === 'boolean') {
            settings[key] = Boolean(value);
        } else if (typeof DEFAULTS[key] === 'number') {
            const number = Number(value);
            if (!Number.isFinite(number)) return;
            if (key === 'angle') settings[key] = Math.min(360, Math.max(0, number));
            if (key === 'radius') settings[key] = Math.min(28, Math.max(0, number));
            if (key === 'fontSize') settings[key] = Math.min(20, Math.max(12, number));
        }
        applyTheme();
        saveSettings();
        syncControls();
    }

    function applyPreset(presetId) {
        const preset = PRESETS[presetId];
        if (!preset) return;
        settings = normalizeSettings({ ...settings, ...preset });
        applyTheme();
        saveSettings();
        syncControls();
        showStatus(`Применена схема «${preset.name}»`);
    }

    function exportSettings() {
        const payload = JSON.stringify({ app: 'BLACK RUSSIA Personal Style', version: 1, settings }, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'black-russia-style-settings.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showStatus('Файл настроек подготовлен');
    }

    async function importSettings(file) {
        if (!file) return;
        try {
            const parsed = JSON.parse(await file.text());
            const incoming = parsed?.settings ?? parsed;
            settings = normalizeSettings(incoming);
            applyTheme();
            saveSettings();
            syncControls();
            showStatus('Настройки импортированы');
        } catch (error) {
            console.error('[BR Style] Ошибка импорта настроек:', error);
            showStatus('Ошибка: выбери корректный JSON-файл');
        }
    }

    function createPanel() {
        if (document.getElementById(ROOT_ID)) return;
        const host = document.createElement('div');
        host.id = ROOT_ID;
        document.body.appendChild(host);
        shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = `<style>${panelStyles()}</style>${panelMarkup()}`;
        syncControls();

        shadow.addEventListener('input', event => {
            const target = event.target;
            if (target.matches('[data-setting]')) {
                updateSetting(target.dataset.setting, target.type === 'checkbox' ? target.checked : target.value);
            }
        });

        shadow.addEventListener('change', event => {
            const target = event.target;
            if (target.matches('[data-setting]')) {
                updateSetting(target.dataset.setting, target.type === 'checkbox' ? target.checked : target.value);
            }
            if (target.matches('[data-import-file]')) importSettings(target.files?.[0]);
        });

        shadow.addEventListener('click', event => {
            const target = event.target.closest('button');
            if (!target) return;

            if (target.dataset.action === 'toggle') {
                setPanelOpen(!shadow.querySelector('.panel').classList.contains('open'));
            } else if (target.dataset.action === 'close') {
                setPanelOpen(false);
            } else if (target.dataset.tab) {
                setTab(target.dataset.tab);
            } else if (target.dataset.preset) {
                applyPreset(target.dataset.preset);
            } else if (target.dataset.action === 'reset') {
                settings = { ...DEFAULTS };
                applyTheme();
                saveSettings();
                syncControls();
                showStatus('Настройки сброшены');
            } else if (target.dataset.action === 'export') {
                exportSettings();
            } else if (target.dataset.action === 'import') {
                shadow.querySelector('[data-import-file]').click();
            }
        });

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && shadow.querySelector('.panel').classList.contains('open')) {
                setPanelOpen(false);
            }
        });
    }

    function init() {
        addForumStyles();
        applyTheme();
        createPanel();

        window.addEventListener('storage', event => {
            if (event.key !== STORAGE_KEY || !event.newValue) return;
            try {
                settings = normalizeSettings(JSON.parse(event.newValue));
                applyTheme();
                syncControls();
            } catch (error) {
                console.warn('[BR Style] Не удалось синхронизировать настройки:', error);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    /* BLACK RUSSIA — integrated moderation / reply-template controls. */
    const toolsStyle = document.createElement('style');
    toolsStyle.id = 'br-integrated-forum-tools-style';
    toolsStyle.textContent = `
        .br-answer-template-list {
            display: flex !important;
            flex-wrap: wrap !important;
            align-items: stretch !important;
            gap: 5px !important;
            row-gap: 5px !important;
            column-gap: 5px !important;
        }
        .br-answer-template-list .br-answer-template {
            margin: 0 !important;
        }
        .br-answer-template-list .br-answer-section {
            flex: 1 0 100% !important;
            display: block !important;
            width: 100% !important;
            box-sizing: border-box !important;
            margin: 8px 0 3px !important;
            padding: 6px 10px 8px !important;
            text-align: center !important;
            font-weight: 700 !important;
        }
        body.br-personal-theme-enabled .br-answer-action {
            margin: 3px !important;
            min-height: 36px !important;
            padding: 8px 14px !important;
            border-radius: var(--br-control-radius, 14px) !important;
            font-weight: 600 !important;
            letter-spacing: .01em;
        }
        body.br-personal-theme-enabled .select_answer,
        body.br-personal-theme-enabled .br-answer-template-list {
            display: flex;
            flex-wrap: wrap;
            align-items: stretch;
            gap: 5px !important;
            row-gap: 5px !important;
            column-gap: 5px !important;
            max-height: min(65vh, 620px);
            overflow-y: auto;
            padding: 8px;
            background: var(--br-surface) !important;
            color: var(--br-text) !important;
            border-radius: var(--br-radius) !important;
        }
        body.br-personal-theme-enabled .select_answer .br-answer-template {
            margin: 0 !important;
            min-height: 36px;
            border-radius: var(--br-control-radius) !important;
            flex: 0 0 auto;
        }
        body.br-personal-theme-enabled .select_answer .br-answer-section {
            flex: 1 0 100%;
            padding: 7px 10px;
            margin: 3px 0 1px !important;
            color: var(--br-secondary);
            border-bottom: 1px solid var(--br-border);
            font-weight: 700;
            text-align: center;
            background: transparent !important;
            cursor: default;
        }
        body.br-personal-theme-enabled .select_answer .br-answer-template[disabled] {
            opacity: .55 !important;
            cursor: default !important;
        }
        @media (max-width: 700px) {
            body.br-personal-theme-enabled .br-answer-action {
                margin: 2px !important;
                padding: 7px 10px !important;
                font-size: 12px !important;
            }
            body.br-personal-theme-enabled .select_answer .br-answer-template {
                flex: 1 1 100%;
                width: 100%;
            }
        }
    `;
    document.head.appendChild(toolsStyle);

})();


/* ============================================================
   Integrated complaint-response templates and thread actions
   Source template set: user-provided Script for complaining about players v3.5
   ============================================================ */
(function () {
'use strict';
'esversion 6' ;
const UNACCEPT_PREFIX = 4; // Prefix that will be set when thread closes
const ACCEPT_PREFIX = 8; // Prefix that will be set when thread accepted
const PIN_PREFIX = 2; // Prefix that will be set when thread pins
const COMMAND_PREFIX = 10; // Prefix that will be set when thread send to project team
const WATCHED_PREFIX = 9;
const CLOSE_PREFIX = 7; // Prefix that will be set when thread closes.
const TEX_PREFIX = 13;
const GA_PREFIX = 12;
const V_PREFIX = 1;
const buttons = [
{
title: 'Одобренные',
},
{
title: 'DM',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.19.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещен DM (DeathMatch) — убийство или нанесение урона без веской IC причины[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Jail 60 минут[/SIZE][/FONT][/COLOR]<br><br>" +
"[LIST]<br><br>" +
"[*][LEFT][FONT=book antiqua][COLOR=rgb(255, 0, 0)][SIZE=4]Примечание: [/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4]разрешен ответный DM в целях защиты, обязательно иметь видео доказательство в случае наказания администрации, нанесение урона по транспорту также является нарушением данного пункта правил.[/SIZE][/COLOR][/FONT][/LEFT]<br><br>" +
"[*][LEFT][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]нанесение урона с целью защиты особняка или его территории, а также нанесение урона после ДТП не является веской IC причиной, для войны семей предусмотрено отдельное системное мероприятие.[/SIZE][/FONT][/COLOR][/LEFT]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'MG',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.18. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещен MG (MetaGaming) — использование ООС информации, которую Ваш персонаж никак не мог получить в IC процессе[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Mute 30 минут[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]использование смайлов в виде символов «))», «=D» запрещено в IC чате.[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание:[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] телефонное общение также является IC чатом.[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание:[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] за написанный однократно вопросительный «?» или восклицательный «!» знак в IC чате, наказание не выдается.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'edit v svoix cgelyax',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.18. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено редактировать поданные объявления в личных целях заменяя текст объявления на несоответствующий отправленному игроком [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Ban 7 дней + ЧС организации[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'ТК',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]2.15.[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещен TK (Team Kill) — убийство члена своей или союзной фракции, организации без наличия какой-либо IC причины[/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua] | Jail 60 минут / Warn (за два и более убийства)[/FONT][/SIZE][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'SК',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]2.16. [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещен SK (Spawn Kill) — убийство или нанесение урона на титульной территории любой фракции / организации, на месте появления игрока, а также на выходе из закрытых интерьеров и около них[/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua] | Jail 60 минут / Warn (за два и более убийства) [/FONT][/SIZE][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Рынок в ГОСС',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]3.22. [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещено публиковать любые объявления в помещениях государственных организаций вне зависимости от чата (IC или OOC) [/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]| Mute 30 минут[/FONT][/SIZE][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Пример: [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua]в помещении центральной больницы писать в чат: «Продам эксклюзивную шапку дешево!!!»[/FONT][/SIZE][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'CAPS',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.02. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено использование верхнего регистра (CapsLock) при написании любого текста в любом чате[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Mute 30 минут [/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title:
'DB',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua]2.13. [/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua] Запрещен DB (DriveBy) — намеренное убийство / нанесение урона без веской IC причины на любом виде транспорта [/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua]| Jail 60 минут[/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение:[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] разрешается на территории проведения мероприятия по захвату упавшего семейного контейнера.[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'NRP обман',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]2.05.[/COLOR][COLOR=rgb(209, 213, 216)] Запрещены любые OOC обманы и их попытки, а также любые IC обманы с нарушением Role Play правил и логики[/COLOR][COLOR=rgb(255, 0, 0)] | PermBan[/COLOR][/SIZE][/FONT]<br><br>" +
'[LIST]<br><br>' +
"[*][FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]Примечание: [/COLOR][COLOR=rgb(209, 213, 216)]после IC договоренности получить денежные средства и сразу же выйти из игры с целью обмана игрока, или же, договорившись через OOC чат (/n), точно также получить денежные средства и сразу же выйти из игры и тому подобные ситуации.[/COLOR][/SIZE][/FONT]<br><br>" +
"[*][FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]Примечание: [/COLOR][COLOR=rgb(209, 213, 216)]разблокировка игрового аккаунта нарушителя будет возможна только в случае возврата полной суммы причиненного ущерба, либо непосредственно самого имущества, которое было украдено (по решению обманутой стороны).[/COLOR][/SIZE][/FONT]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'NRP поведение',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][COLOR=rgb(255, 0, 0)][FONT=book antiqua]2.01. [/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua] Запрещено поведение, нарушающее нормы процессов Role Play режима игры[/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua] | Jail 30 минут[/FONT][/COLOR][/SIZE]<br><br>" +
'[LIST]<br><br>' +
"[*][SIZE=4][COLOR=rgb(255, 0, 0)][FONT=book antiqua]Примечание: [/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua]ездить на крышах транспортных средств, бегать или ходить по столам в казино, целенаправленная провокация сотрудников правоохранительных органов с целью развлечения, целенаправленная помеха в проведении различных собеседований и так далее.[/FONT][/COLOR][/SIZE]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Уход от RP',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]2.02. [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещено целенаправленно уходить от Role Play процесса всеразличными способами [/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]| Jail 30 минут / Warn[/FONT][/SIZE][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечание: [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua]уходить в AFK при остановке транспортного средства правоохранительными органами, выходить из игры для избежания смерти, выходить из игры во время процесса задержания или ареста, полное игнорирование отыгровок другого игрока, которые так или иначе могут коснуться Вашего персонажа. Уходить в интерьер или зеленую зону во время перестрелки с целью избежать смерти или уйти от Role Play процесса и так далее.[/FONT][/SIZE][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'NRP Drive',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.03. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещен NonRP Drive — вождение любого транспортного средства в невозможных для него условиях, а также вождение в неправдоподобной манере[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Jail 30 минут[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание:[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] езда на скутере по горам, езда на любом транспортном средстве по встречным полосам, нарушая все правила дорожного движения без какой-либо причины, намеренное создание аварийных ситуаций на дорогах и так далее.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Аморал',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]2.08. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещена любая форма аморальных действий сексуального характера в сторону игроков[/COLOR][COLOR=rgb(255, 0, 0)] | Jail 30 минут / Warn[/COLOR][/FONT][/SIZE]<br><br>" +
'[LIST]<br><br>' +
"[*][SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]Исключение: [/COLOR][COLOR=rgb(209, 213, 216)]обоюдное согласие обеих сторон.[/COLOR][/FONT][/SIZE]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Слив склада',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]2.09.[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещено сливать склад фракции / семьи путем взятия большого количества ресурсов или превышая допустимый лимит, установленный лидером[/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua] | Ban 15 - 30 дней / PermBan[/FONT][/SIZE][/COLOR]<br><br>"+
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечания:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] в описании семьи должны быть указаны условия взаимодействия со складом. Если лидер семьи предоставил неограниченный доступ к складу и забыл снять его, администрация не несет ответственности за возможные последствия. Жалобы по данному пункту правил принимаются только от лидера семьи[/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечания:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] исключение всех или части игроков из состава семьи без ведома лидера также считается сливом[/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Mass DM',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]2.20. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещен Mass DM (Mass DeathMatch) — убийство или нанесение урона без веской IC причины трем игрокам и более[/COLOR][COLOR=rgb(255, 0, 0)] | Warn / Ban 3 - 7 дней[/COLOR] [/SIZE][/FONT]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Bagouse',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]2.21.[/COLOR][COLOR=rgb(209, 213, 216)] Запрещено пытаться обходить игровую систему или использовать любые баги сервера[/COLOR][COLOR=rgb(255, 0, 0)] | Ban 15 - 30 дней / PermBan[/COLOR][/FONT][/SIZE]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Bagouse Anim',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]2.55. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещается багоюз связанный с анимацией в любых проявлениях. [/COLOR][COLOR=rgb(255, 0, 0)]| Jail 60 / 120 минут[/COLOR][/FONT][/SIZE]<br><br>" +
'[LIST]<br><br>' +
"[*][SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]Пример: [/COLOR][COLOR=rgb(209, 213, 216)]если игрок, используя баг, убирает ограничение на использование оружия в зеленой зоне, сбивает темп стрельбы, либо быстро перемещается во время войны за бизнес или во время перестрелки на мероприятии с семейными контейнерами, последует наказание в виде Jail на 120 минут. Данное наказание используется в случаях, когда, используя ошибку, было получено преимущество перед другими игроками.[/COLOR][/FONT][/SIZE]<br><br>" +
"[*][SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]Пример: [/COLOR][COLOR=rgb(209, 213, 216)]если игрок использует баги, связанные с анимацией, и при этом не влияет на игровой процесс других игроков, а также не получает преимущество перед другими игроками, последует наказание в виде Jail на 60 минут.[/COLOR][/FONT][/SIZE]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'OOC оск',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]3.03. [/COLOR][COLOR=rgb(209, 213, 216)] Любые формы оскорблений, издевательств, расизма, дискриминации, религиозной враждебности, сексизма в OOC чате запрещены[/COLOR][COLOR=rgb(255, 0, 0)] | Mute 30 минут[/COLOR] [/SIZE][/FONT]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Упом род',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]3.04. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещено оскорбление или косвенное упоминание родных вне зависимости от чата (IC или OOC) [/COLOR][COLOR=rgb(255, 0, 0)]| Mute 120 минут / Ban 7 - 15 дней[/COLOR][/SIZE][/FONT]<br><br>" +
'[LIST]<br><br>' +
"[*][FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]Примечание:[/COLOR][COLOR=rgb(209, 213, 216)] термин «MQ» расценивается, как упоминание родных.[/COLOR][/SIZE][/FONT]<br><br>" +
"[*][FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]Исключение: [/COLOR][COLOR=rgb(209, 213, 216)]если упоминание родных было совершено в ходе Role Play процесса и не содержало в себе прямого или завуалированного оскорбления.[/COLOR][/SIZE][/FONT]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Flood',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.05.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещен флуд — 3 и более повторяющихся сообщений от одного и того же игрока[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Mute 30 минут[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Слив ГЧ',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.08. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещены любые формы «слива» посредством использования глобальных чатов [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| PermBan[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'ooc угрозы',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][FONT=book antiqua][COLOR=rgb(255, 0, 0)]2.37.[/COLOR][COLOR=rgb(209, 213, 216)] Запрещены OOC угрозы, в том числе и завуалированные [/COLOR][COLOR=rgb(255, 0, 0)]| Mute 120 минут / Ban 7 дней [/COLOR][/FONT][/SIZE]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Выдача за адм',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.10.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещена выдача себя за администратора, если таковым не являетесь [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Ban 7 - 15 дней[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Введение в заблуж',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.32.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено введение в заблуждение, обман администрации на всех ресурсах проекта [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Ban 7 - 15 дней[/SIZE][/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Пример:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] подделка доказательств, искажение информации в свою пользу, предоставление неполной информации о ситуации[/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечания:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] за подделку доказательств по решению руководства сервера может быть выдана перманентная блокировка, как на аккаунт, с которого совершен обман, так и на все аккаунты нарушителя. [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Permban.[/SIZE][/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечания:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] за предоставление услуг по прохождению обзвонов на различные должности, а также за услуги, облегчающие процесс обзвона, может быть выдан чёрный список проекта.[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| PermBan + ЧС проекта[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'польз уязв правил',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.33.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено пользоваться уязвимостью правил [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Ban 15 дней [/SIZE][/FONT][/COLOR]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]Примечания:[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] грок объясняет свою невиновность тем, что какой-либо пункт правил недостаточно расписан, но вина очевидна. Либо его действия формально не нарушают конкретного пункта, но всё же наносят ущерб другим игрокам или игровой системе.[/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'конфликты ooc и ic',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.35.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] На игровых серверах запрещено устраивать IC и OOC конфликты на почве разногласия о национальности и / или религии совершенно в любом формате[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Mute 120 минут / Ban 7 дней [/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'переносить конфликты',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.36.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено переносить конфликты из IC в OOC и наоборот[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Warn [/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]все межфракционные конфликты решаются главными следящими администраторами.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status:
false,
},
{
title: 'злоуп нарушениями',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.39.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Злоупотребление нарушениями правил сервера[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Ban 7 - 30 дней [/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'продажа промо',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.43.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещена продажа / обмен / покупка поощрительной составляющей от лица проекта, будь то бонус-код, либо промокод, который выдается безвозмездно игрокам в целях промоакций[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Mute 120 минут [/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'неув к адм и оск адм',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.54.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено неуважительное обращение, оскорбление, неадекватное поведение, угрозы в любом их проявлении по отношению к администрации[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Mute 180 минут [/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'помеха работе',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.01.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] 2.04. Запрещены любые действия способные привести к помехам в игровом процессе, а также выполнению работ, если они этого не предусматривают и если эти действия выходят за рамки игрового процесса данной работы.[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]|  Ban 10 дней / Обнуление аккаунта (при повторном нарушении) [/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Пример: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] таран дальнобойщиков, инкассаторов под разными предлогами. [/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Полит/религ пропаганда',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.18.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено политическое и религиозное пропагандирование [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Mute 120 минут / Ban 10 дней[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Транслит',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[SIZE=4][COLOR=rgb(255, 0, 0)][FONT=book antiqua]3.20.[/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua] Запрещено использование транслита в любом из чатов[/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua] | Mute 30 минут[/FONT][/COLOR][/SIZE]<br><br>" +
'[LIST]<br><br>' +
"[*][SIZE=4][COLOR=rgb(255, 0, 0)][FONT=book antiqua]Пример: [/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua]«Privet», «Kak dela», «Narmalna».[/FONT][/COLOR][/SIZE]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Реклама промо',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.21.[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещается реклама промокодов в игре, а также их упоминание в любом виде во всех чатах. [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Ban 30 дней[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]чаты семейные, строительных компаний, транспортных компаний, фракционные чаты, IC, OOC, VIP и так далее.[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]промокоды, предоставленные разработчиками, а также распространяемые через официальные ресурсы проекта.[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Пример: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]если игрок упомянет промокод, распространяемый через официальную публичную страницу ВКонтакте либо через официальный Discord в любом из чатов, наказание ему не выдается.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Сборка/Читы',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.22. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено хранить / использовать / распространять стороннее программное обеспечение или любые другие средства, позволяющие получить преимущество над другими игроками[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Ban 15 - 30 дней / PermBan[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]запрещено внесение любых изменений в оригинальные файлы игры.[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]разрешено изменение шрифта, его размера и длины чата (кол-во строк).[/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4]блокировка за включенный счетчик FPS не выдается.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Реклама',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]2.31. [/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещено рекламировать на серверах любые проекты, серверы, сайты, сторонние Discord-серверы, YouTube каналы и тому подобное[/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua] | Ban 7 дней / PermBan [/FONT][/SIZE][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'обман адм',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]2.32. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещено введение в заблуждениеи и обман на всех ресурсах проекта [/COLOR][COLOR=rgb(255, 0, 0)]| Ban 7 - 30 дней / PermBan[/COLOR][/SIZE][/FONT]<br><br>" +
'[LIST]<br><br>' +
"[*][FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]Пример: [/COLOR][COLOR=rgb(209, 213, 216)]подделка доказательств, искажение информации в свою пользу, оскорбление администрации в репорт, обвинение администраторов без доказательств и т.д.[/COLOR][/SIZE][/FONT]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title : 'Оск проекта' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]Здравствуйте, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту строгих правил серверов:[/SIZE][/FONT][/COLOR] [/I]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(255, 0, 0)]2.40. [/COLOR][COLOR=rgb(209, 213, 216)] Запрещены совершенно любые деструктивные действия по отношению к проекту: неконструктивная критика, призывы покинуть проект, попытки нарушить развитие проекта или любые другие действия, способные привести к помехам в игровом процессе [/COLOR][COLOR=rgb(255, 0, 0)]| Mute 300 минут / Ban 30 дней (Ban выдается по согласованию с главным администратором)[/COLOR][/SIZE][/FONT]<br><br> " +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb( 0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman ][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]' ,
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'ЕПП',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.46. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено ездить по полям на любом транспорте[/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4] | Jail 30 минут[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение:[/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] разрешено передвижение на кроссовых мотоциклах и внедорожниках.[/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'ЕПП Фура и инкос',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][COLOR=rgb(255, 0, 0)][SIZE=4]2.47. [/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4] Запрещено ездить по полям на грузовом транспорте, инкассаторских машинах (работа дальнобойщика, инкассатора)[/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4] | Jail 60 минут[/SIZE][/COLOR][/FONT]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Прогул Р/Д',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту правил государственных структур:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua]1.13.[/FONT][/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4][FONT=book antiqua] Запрещено находиться в форме внутри казино, а также устраиваться на сторонние работы в форме фракции[/FONT][/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4][FONT=book antiqua] | Jail 30 минут[/FONT][/SIZE][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'NRP В/Ч',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту правил нападения на военную часть:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] За нарушение правил нападения на Военную Часть выдаётся предупреждение [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Jail 30 минут (NonRP нападение) / Warn (Для сотрудников ОПГ)[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'NRP ограб/похищение',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по общим правилам ограблений и похищений.[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Тех. спецу',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][I][FONT=times new roman][SIZE=4]Ваша жалоба переадресована [/SIZE][/FONT][/I][/COLOR][COLOR=rgb(255, 102, 0)][I][FONT=times new roman][SIZE=4]Техническому Специалисту[/SIZE][/FONT][/I][/COLOR][COLOR=rgb(209, 213, 216)][I][FONT=times new roman][SIZE=4], ожидайте ответа в данной теме.[/SIZE][/FONT]<br><br>" +
"[FONT=times new roman][SIZE=4]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/SIZE][/FONT][/I][/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]',
prefix: TEX_PREFIX,
status: true,
},
{
title: 'Мат в вип',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]3.23. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещено использование нецензурных слов, в том числе завуалированных и литературных в VIP чате [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| Mute 30 минут[/SIZE][/FONT][/COLOR]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Покупка/продажа ИВ',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Игрок будете наказаны по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]2.28. [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] Запрещена покупка/продажа внутриигровой валюты в любых ее проявлениях за реальные деньги [/SIZE][/FONT][/COLOR][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]| PermBan с обнулением аккаунта + ЧС проекта[/SIZE][/FONT][/COLOR]<br><br>" +
'[LIST]<br><br>' +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] любые попытки покупки/продажи, попытки поинтересоваться о ней у другого игрока и прочее - наказуемы. [/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] нельзя обменивать донат валюту (например, рубли, пополненные через сайт) на игровые ценности и наоборот; [/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Пример: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] пополнение донат-счёта другого игрока в обмен на игровую валюту или другие ценности запрещено.; [/SIZE][/FONT][/COLOR]<br><br>" +
  "[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Примечание: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] продавать или обменивать игровые ценности, которые были куплены за донат-валюту, не запрещено.; [/SIZE][/FONT][/COLOR]<br><br>" +
"[*][COLOR=rgb(255, 0, 0)][FONT=book antiqua][SIZE=4]Исключение: [/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4] покупка игровой валюты или ценностей через официальный сайт разрешена.. [/SIZE][/FONT][/COLOR]<br><br>" +
"[/LIST]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Продажа должн казино',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Нарушитель буден наказан по следующему пункту общих правил серверов:[/SIZE][/FONT][/COLOR][/I]<br><br>" +
"[FONT=book antiqua][COLOR=rgb(255, 0, 0)][SIZE=4]2.01. [/SIZE][/COLOR][COLOR=rgb(209, 213, 216)][SIZE=4] Владельцу и менеджерам казино и ночного клуба запрещено принимать работников за денежные средства на должность охранника, крупье или механика.[/SIZE][/COLOR][COLOR=rgb(255, 0, 0)][SIZE=4] | Ban 3 - 5 дней.[/SIZE][/COLOR][/FONT]<br><br>" +
"[I][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4]Приятной игры на BLACK RUSSIA [/SIZE][/FONT][/COLOR][COLOR=rgb(0, 255, 255)][FONT=times new roman][SIZE=4][/SIZE][/FONT][/COLOR][COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4].[/SIZE][/FONT][/COLOR][/I]<br><br>" +
'[COLOR=rgb(51, 204, 51)][FONT=times new roman][SIZE=4][I]Одобрено.[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Отказы',
},
{
title: 'Не логируется',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]По данным доказательствам нельзя выдать наказание игроку. Все нарушения должны быть подтверждены через определенные ресурсы, а не только по предоставленным доказательствам.[/I][/SIZE][/FONT]<br><br>" +
"[I][FONT=times new roman][SIZE=4]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/SIZE][/FONT][/I][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Недостаточно док-в',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]Недостаточно доказательств для корректного рассмотрения вашей жалобы.[/I][/SIZE][/FONT]<br><br>" +
"[I][FONT=times new roman][SIZE=4]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/SIZE][/FONT][/I][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Отсутствуют док-ва',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Отсутствуют доказательства - следовательно, рассмотрению не подлежит. Загрузите доказательства на фото-видео хостинги YouTube, Imgur, Yapx и так далее.[/I][/FONT][/SIZE]<br><br>" +
"[I][FONT=times new roman][SIZE=4]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/SIZE][/FONT][/I][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Док-ва в соц. сетях',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Доказательства в социальных сетях и т.д. не принимаются. Загрузите доказательства на фото-видео хостинги YouTube,Imgur, Yapx и так далее.[/I][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Нарушений нет',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]Нарушений со стороны игрока не было замечено.<br><br>" +
"Внимательно изучите общие правила серверов - [/I][URL='https://forum.blackrussia.online/index.php?threads/Общие-правила-серверов.312571/']*Нажмите сюда*[/URL]<br><br>" +
"[I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Нет time',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]На доказательствах отсутствуют дата и время [/I]([/SIZE][/FONT][FONT=courier new][SIZE=4]/time[/SIZE][/FONT][FONT=times new roman][SIZE=4])[I] - следовательно, рассмотрению не подлежит.<br><br>" +
"Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][COLOR=rgb(209, 213, 216)].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Док-ва отредакт',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]Доказательства были подвергнуты редактированию - следовательно, рассмотрению не подлежит.<br><br>" +
"Загрузите оригиналы видеозаписи/скриншотов, создав новую тему в данном разделе.<br><br>" +
"Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Док-ва обрываются',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]Ваша видеозапись обрывается. Загрузите полную видеозапись на видео-хостинг YouTube.<br><br>" +
"Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Некорректный текст оск мат' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]В вашей жалобе присутствует некорректный текст.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=times new roman][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Нет таймкодов' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба отказана, т.к в ней нету таймкодов. Если видео длится больше 3-ех минут - Вы должны указать таймкоды нарушений.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=times new roman][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'прошло 3 дня' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE ][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба отказана, т.к с момента нарушения прошло более 72-ух часов.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'от 3-его лица' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба отказана, т.к она написана от 3-его лица.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=times new roman][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'уже был ответ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба отказана, т.к ранее уже был дан ответ.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=times new roman][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'уже был наказан' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба отказана, т.к нарушитель уже был наказан ранее.[/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты этой темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br> <br>" +
"[FONT=times new roman][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]' ,
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Не по форме',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваша жалоба составлена не по форме. Внимательно прочитайте правила подачи жалоб на игроков, закрепленные в этом разделе.[/I][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Нет доступа',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Ваши доказательства не доступны к просмотру. Загрузите доказательства на фото-видео хостинги YouTube,Imgur, Yapx и так далее.[/I][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Жб на сотрудников',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Напишите вашу жалобу в раздел 'Жалобы на сотрудников'. [/I][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'В ЖБ на адм',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Вы ошиблись разделом, обратитесь в раздел жалоб на администрацию - [/I][URL='https://forum.blackrussia.online/index.php?forums/%D0%96%D0%B0%D0%BB%D0%BE%D0%B1%D1%8B-%D0%BD%D0%B0-%D0%B0%D0%B4%D0%BC%D0%B8%D0%BD%D0%B8%D1%81%D1%82%D1%80%D0%B0%D1%86%D0%B8%D1%8E.952/']*Нажмите сюда*[/URL][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы в этом разделе, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Нужен фрапс',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][SIZE=4][FONT=times new roman][I]Для рассмотрения вашей жалобы нужно видео-доказательство. [/I][/FONT][/SIZE]<br><br>" +
"[FONT=times new roman][SIZE=4][I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'Долг через трейд',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]Нарушений со стороны игрока не было замечено, т.к. долги даются только через банк.<br><br>" +
"Внимательно изучите общие правила серверов - [/I][URL='https://forum.blackrussia.online/index.php?threads/Общие-правила-серверов.312571/']*Нажмите сюда*[/URL]<br><br>" +
"[I]Просьба не создавать дубликаты данной темы, иначе ваш форумный аккаунт может быть заблокирован.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
"[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[COLOR=rgb(255, 0, 0)][SIZE=4][FONT=times new roman][I]Отказано.[/I][/FONT][/SIZE][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'RolePlay биографии',
},
{
title: 'Одобрена',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография одобрена.[/COLOR][/I][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title: 'Отказана',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/SIZE][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана.[/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/I][/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Заголовок не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к заголовок оформлен неправильно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к она составлена не по форме. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Не дополнил' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к вы ее не дополнили. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Неграмотная' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к она оформлена неграмотно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'От 3-его лица' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к она написана от 3-его лица. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Уже одобрена' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к она уже была одобрена. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Супергерой' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к вы приписали суперспособности своему персонажу. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Копипаст' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к вы ее скопировали у другого человека. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
 },
{
title : 'нонрп ник' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к у вас NonRP NickName. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'ник англ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к ваш NickName должен быть написан на русском языке. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'дата рождения с годом' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к дата рождения не совпадает с возрастом. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'семья не полнос.' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к ваша семья расписана не полностью. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'дата рождения не полнос.' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - биография отказана т.к ваша дата рождения расписана не полностью. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - биографий закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'На доработке',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]В вашей RolePlay - биографии недостаточно информации.<br><br>" +
"Даю вам 24 часа на ее дополнение.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: PIN_PREFIX,
status: true,
},
{
title: 'RP организации'
},
{
title: 'одобрено',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация одобрена.[/COLOR][/I][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,

},
{
title : 'не туда' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к вы не туда попали. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к она составлена не по форме. [/COLOR]<br><br>"+
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'отказ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'На доработке',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]В вашей RolePlay - организации недостаточно информации.<br><br>" +
"Даю вам 24 часа на ее дополнение.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: PIN_PREFIX,
status: true,
},
{
title : 'ник англ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к ваш все никнеймы должны быть написаны на русском языке. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - организаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Неграмотная' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организаций отказана т.к она оформлена неграмотно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - организаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Копипаст' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к вы ее скопировали у другого человека. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - организаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Не дополнил' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к вы ее не дополнили. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - организаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Заголовок не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - организация отказана т.к заголовок оформлен неправильно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - организаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title: 'RP ситуации'
},
{
title: 'одобрено',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация одобрена.[/COLOR][/I][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: ACCEPT_PREFIX,
status: false,
},
{
title : 'не туда' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к вы не туда попали. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к она составлена не по форме. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'отказ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана. [/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix:
UNACCEPT_PREFIX,
status: false,
},
{
title: 'На доработке',
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[COLOR=rgb(209, 213, 216)][FONT=times new roman][SIZE=4][I]В вашей RolePlay - ситуации недостаточно информации.<br><br>" +
"Даю вам 24 часа на ее дополнение.[/I][/SIZE][/FONT][/COLOR]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: PIN_PREFIX,
status: true,
},
{
title : 'ник англ' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к ваш все никнеймы должны быть написаны на русском языке. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - ситуаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Неграмотная' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к она оформлена неграмотно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - ситуаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Копипаст' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к вы ее скопировали у другого человека. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - ситуаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)[/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Не дополнил' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к вы ее не дополнили. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - ситуаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
{
title : 'Заголовок не по форме' ,
content:
'[COLOR=rgb(255, 0, 0)][FONT=times new roman][SIZE=4][I]{{ greeting }}, уважаемый {{ user.mention }}.[/I][/FONT][/COLOR]<br><br>' +
"[SIZE=4][FONT=times new roman][I][COLOR=rgb(209, 213, 216)]Ваша RolePlay - ситуация отказана т.к заголовок оформлен неправильно. [/COLOR]<br><br>" +
"[COLOR=rgb(209, 213, 216)]Внимательно прочитайте правила создания RP - ситуаций закрепленные в данном разделе [/COLOR][/I][COLOR=rgb(209, 213, 216)][/COLOR][/FONT][/SIZE]<br><br>" +
'[FONT=book antiqua][SIZE=4][COLOR=rgb(209, 213, 216)][I]Приятной игры на BLACK RUSSIA [/I][/COLOR][I][COLOR=rgb(0, 255, 255)][/COLOR][/I][/SIZE][/FONT][COLOR=rgb(209, 213, 216)][FONT=book antiqua][SIZE=4][I].[/SIZE][/FONT][/COLOR]',
prefix: UNACCEPT_PREFIX,
status: false,
},
];


let answerThreadData = null;

$(document).ready(() => {
    if (!/\/threads\//i.test(location.pathname)) return;
    if (document.getElementById('selectAnswer')) return;

    answerThreadData = getThreadData();

    // Event delegation is important: XF.alert inserts its contents after the
    // call returns, so binding directly to #answers-N immediately misses them.
    document.addEventListener('click', handleAnswerTemplateClick);

    addButton('На рассмотрение', 'pin');
    addButton('Одобрено', 'accepted');
    addButton('Отказано', 'unaccept');
    addButton('Ответы', 'selectAnswer');

    $('button#pin').on('click', () => editThreadData(PIN_PREFIX, true));
    $('button#accepted').on('click', () => editThreadData(ACCEPT_PREFIX, false));
    $('button#Ga').on('click', () => editThreadData(GA_PREFIX, true));
    $('button#teamProject').on('click', () => editThreadData(COMMAND_PREFIX, true));
    $('button#unaccept').on('click', () => editThreadData(UNACCEPT_PREFIX, false));
    $('button#Texy').on('click', () => editThreadData(TEX_PREFIX, false));
    $('button#Zakrito').on('click', () => editThreadData(CLOSE_PREFIX, false));

    $('button#selectAnswer').on('click', () => {
        if (!window.XF || typeof XF.alert !== 'function') {
            console.error('[BR Tools] XenForo alert API is unavailable.');
            return;
        }
        XF.alert(buttonsMarkup(buttons), null, 'Выберите ответ:');
    });
});

function addButton(name, id) {
    const replyButton = document.querySelector('.button--icon--reply');
    if (!replyButton || document.getElementById(id)) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button rippleButton br-answer-action';
    button.id = id;
    button.textContent = name;
    button.style.margin = '3px';
    replyButton.parentNode.insertBefore(button, replyButton);
}

function buttonsMarkup(items) {
    return `<div class="select_answer br-answer-template-list">${items.map((btn, i) => btn.content
        ? `<button type="button" id="answers-${i}" data-template-index="${i}" class="button button--primary rippleButton br-answer-template"><span class="button-text">${escapeAnswerHtml(btn.title)}</span></button>`
        : `<div class="br-answer-section">${escapeAnswerHtml(btn.title)}</div>`
    ).join('')}</div>`;
}

function escapeAnswerHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function handleAnswerTemplateClick(event) {
    const button = event.target && event.target.closest
        ? event.target.closest('.br-answer-template[data-template-index]')
        : null;
    if (!button) return;

    event.preventDefault();
    const index = Number(button.getAttribute('data-template-index'));
    const selected = buttons[index];
    if (!selected || !selected.content) return;

    const rendered = formatAnswerContent(renderAnswerTemplate(selected.content, answerThreadData || getThreadData()));
    closeAnswerPicker(button);
    insertAnswerIntoEditorWhenReady(rendered);

    // Keep the original template behavior (prefix / sticky update), but do not
    // reload the page: an immediate reload used to discard the editor update.
    if (selected.prefix !== undefined && selected.prefix !== null) {
        editThreadData(selected.prefix, Boolean(selected.status), false).catch(error => {
            console.error('[BR Tools] Не удалось обновить префикс темы:', error);
        });
    }
}

function renderAnswerTemplate(template, data) {
    return String(template).replace(/\{\{\{?\s*([\w.]+)\s*\}\}\}?/g, (_match, path) => {
        const value = path.split('.').reduce((current, key) => {
            return current == null ? undefined : current[key];
        }, data);
        const resolved = typeof value === 'function' ? value() : value;
        return resolved == null ? '' : String(resolved);
    });
}

function formatAnswerContent(content) {
    // Normalize every imported template to one consistent typography/alignment.
    // Strip existing FONT/italic/alignment tags first to avoid nested conflicts.
    const normalized = String(content)
        .replace(/\[\/?\s*FONT(?:\s*=[^\]]*)?\s*\]/gi, '')
        .replace(/\[\/?\s*I\s*\]/gi, '')
        .replace(/\[\/?\s*(?:LEFT|RIGHT|CENTER)\s*\]/gi, '');

    return `[FONT=Georgia][CENTER]${normalized}[/CENTER][/FONT]`;
}

function closeAnswerPicker(button) {
    const overlay = button.closest('.overlay');
    const closer = (overlay && overlay.querySelector('.overlay-titleCloser'))
        || document.querySelector('.overlay-titleCloser');
    if (closer) closer.click();
}

function findReplyEditor() {
    const editors = Array.from(document.querySelectorAll('.fr-element.fr-view[contenteditable="true"]'));
    return editors.find(editor => {
        const rect = editor.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }) || null;
}

function insertAnswerIntoEditorWhenReady(content) {
    let attempts = 0;
    const tryInsert = () => {
        const editor = findReplyEditor();
        if (editor) {
            insertAnswerIntoEditor(editor, content);
            return;
        }

        if (attempts === 0) {
            const openReply = document.querySelector('.button--icon--reply');
            if (openReply) openReply.click();
        }

        attempts += 1;
        if (attempts < 30) {
            window.setTimeout(tryInsert, 100);
        } else {
            const message = 'Не удалось найти поле ответа. Откройте редактор ответа и выберите шаблон ещё раз.';
            if (window.XF && typeof XF.alert === 'function') XF.alert(message, null, 'BLACK RUSSIA');
            else console.warn('[BR Tools] ' + message);
        }
    };
    tryInsert();
}

function answerToEditorHtml(content) {
    return String(content).split(/(<br\s*\/?\s*>)/gi).map(part => {
        return /^<br\s*\/?\s*>$/i.test(part) ? '<br>' : escapeAnswerHtml(part);
    }).join('');
}

function answerToFragment(content) {
    const fragment = document.createDocumentFragment();
    String(content).split(/(<br\s*\/?\s*>)/gi).forEach(part => {
        if (/^<br\s*\/?\s*>$/i.test(part)) fragment.appendChild(document.createElement('br'));
        else if (part) fragment.appendChild(document.createTextNode(part));
    });
    return fragment;
}

function insertAnswerIntoEditor(editor, content) {
    // Use Froala's API when XenForo exposes the instance; this keeps the
    // editor model and XenForo's form state in sync.
    let froala = null;
    try {
        if (window.jQuery) {
            const $ = window.jQuery;
            const box = editor.closest('.fr-box');
            const hosts = [editor, box];
            if (box) {
                hosts.push(box.querySelector('textarea'));
                hosts.push(box.querySelector('input[type="hidden"]'));
            }
            for (const host of hosts) {
                if (!host) continue;
                froala = $(host).data('froala.editor');
                if (froala) break;
            }
        }
    } catch (error) {
        console.debug('[BR Tools] Froala instance lookup failed; using DOM fallback.', error);
    }

    if (froala && froala.html && typeof froala.html.insert === 'function') {
        if (froala.selection && typeof froala.selection.setAtEnd === 'function') {
            froala.selection.setAtEnd();
        }
        froala.html.insert(answerToEditorHtml(content));
        if (froala.events && typeof froala.events.trigger === 'function') {
            froala.events.trigger('contentChanged');
        }
    } else {
        let paragraph = editor.querySelector('p:last-child');
        if (!paragraph) {
            paragraph = document.createElement('p');
            editor.appendChild(paragraph);
        }
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        range.collapse(false);
        range.insertNode(answerToFragment(content));
    }

    editor.closest('.fr-wrapper')?.classList.remove('show-placeholder');
    // Notify XenForo/Froala listeners that the editable content changed.
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
    editor.focus();
}

function getThreadData() {
    const authorLink = document.querySelector('a.username[data-user-id]') || document.querySelector('a.username');
    const authorID = authorLink ? (authorLink.getAttribute('data-user-id') || '') : '';
    const authorName = authorLink ? authorLink.textContent.trim() : 'пользователь';
    const hours = new Date().getHours();
    return {
        user: {
            id: authorID,
            name: authorName,
            mention: authorID ? `[USER=${authorID}]${authorName}[/USER]` : authorName,
        },
        greeting: () => hours >= 6 && hours < 11
            ? 'Доброе утро'
            : hours >= 11 && hours < 18
                ? 'Добрый день'
                : 'Добрый вечер',
    };
}

function editThreadData(prefix, pin = false, reload = true) {
    if (prefix === undefined || prefix === null || !window.XF || !XF.config) {
        return Promise.resolve(null);
    }

    const titleElement = document.querySelector('.p-title-value');
    const threadTitle = titleElement
        ? (titleElement.lastChild && titleElement.lastChild.textContent || titleElement.textContent).trim()
        : '';
    if (!threadTitle) return Promise.reject(new Error('Не удалось определить заголовок темы.'));

    const baseUrl = XF.config.url && XF.config.url.fullBase;
    const requestUri = baseUrl && document.URL.indexOf(baseUrl) === 0
        ? document.URL.slice(baseUrl.length)
        : location.pathname + location.search;
    const formData = getFormData({
        prefix_id: prefix,
        title: threadTitle,
        _xfToken: XF.config.csrf,
        _xfRequestUri: requestUri,
        _xfWithData: 1,
        _xfResponseType: 'json',
    });
    if (pin) formData.append('sticky', 1);

    return fetch(`${document.URL}edit`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        if (reload) location.reload();
        return response;
    });
}

function getFormData(data) {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => formData.append(key, value));
    return formData;
}
})();
