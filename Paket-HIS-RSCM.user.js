// ==UserScript==
// @name         Script HIS RSCM
// @namespace    https://github.com/gilbertlazarus61/his-rscm-scripts
// @version      1.1.1
// @description  Panel CPOE Laboratorium PK, CPOE Resep Rajal dan CPOE Instruksi Farmakologis Ranap.
// @author       Gilbert Lazarus
// @homepageURL  https://github.com/gilbertlazarus61/script-his-rscm
// @match        http://hisfs.rscm.co.id/*
// @match        https://hisfs.rscm.co.id/*
// @run-at       document-idle
// @noframes
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      docs.google.com
// @connect      googleusercontent.com
// ==/UserScript==

// Copyright (c) 2026 Gilbert Lazarus. Lihat LICENSE.md.
// Jangan modifikasi halaman ini, perubahan pada halaman ini dapat membuat script tidak dapat berjalan sebagaimana mestinya

if (document.body) {
    mountSupportPanel();
} else {
    document.addEventListener('DOMContentLoaded', mountSupportPanel, { once: true });
}

const isHisModulePage = location.pathname.startsWith('/his/');

// Allow native Copy in #dv_tindakan before its jQuery handler can cancel it.
const tindakanRegion = (node) =>
    (node?.nodeType === 1 ? node : node?.parentElement)?.closest('#dv_tindakan');

window.addEventListener('copy', (event) => {
    if (tindakanRegion(event.target)) {
        event.stopImmediatePropagation();
        return;
    }

    // Some copy actions target the page rather than the selected text.
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const region = tindakanRegion(selection.anchorNode);
    if (region && region === tindakanRegion(selection.focusNode)) {
        event.stopImmediatePropagation();
    }
}, true);

// Let the browser cut selected text in editable Tindakan fields.
window.addEventListener('cut', (event) => {
    const target = event.target;
    if (target?.nodeType !== 1 || !tindakanRegion(target)) return;

    if (target.matches('textarea, input')) {
        if (!target.matches(':disabled') && !target.readOnly &&
            target.type !== 'password' && target.selectionStart < target.selectionEnd) {
            event.stopImmediatePropagation();
        }
        return;
    }

    if (target.isContentEditable) {
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed &&
            target.contains(selection.anchorNode) && target.contains(selection.focusNode)) {
            event.stopImmediatePropagation();
        }
    }
}, true);

// Intercept paste and insertFromPaste input inside the editor.
const allowPaste = (e) => {
    if (e.target && e.target.closest('#dv_editor_all')) {
        if (e.type === 'paste' || e.inputType === 'insertFromPaste') {
            e.stopImmediatePropagation();
        }
    }
};

document.addEventListener('paste', allowPaste, true);
document.addEventListener('input', allowPaste, true);

// Strip inline attributes from editor fields when forms are inserted.
const cleanAttributes = (root) => {
    const fields = root.querySelectorAll('input[type="text"], textarea');
    fields.forEach((el) => {
        el.removeAttribute('onpaste');
        el.removeAttribute('ondragstart');
        el.removeAttribute('ondrop');
        el.removeAttribute('onselectstart');
        el.onpaste = null;
    });
};

const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.target.closest('#dv_editor_all')) {
            mutation.target.removeAttribute('onpaste');
            mutation.target.onpaste = null;
            continue;
        }

        for (const node of mutation.addedNodes) {
            if (node.nodeType === 1) {
                if (node.id === 'dv_editor_all' || node.closest('#dv_editor_all')) {
                    cleanAttributes(document.getElementById('dv_editor_all') || node);
                } else if (node.querySelector && node.querySelector('#dv_editor_all')) {
                    cleanAttributes(node.querySelector('#dv_editor_all'));
                }
            }
        }
    }
});

const startObserver = () => {
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['onpaste', 'ondragstart', 'ondrop', 'onselectstart']
    });
};

if (document.body) {
    startObserver();
} else {
    window.addEventListener('DOMContentLoaded', startObserver);
}

// Lab PK
(() => {
    'use strict';
    if (!isHisModulePage) return;
    const pageParameter = 'XP_his-cpoe-laboratory-pathology-clinic_menu';
    const tariffName = 'New Reguler Laboratorium 2026 [LA]';
    const sheetURL = 'https://docs.google.com/spreadsheets/d/1rSQ2N4aRcuGt4kNLxaxVNuSQTksBmwDL6vAaEnqAQq8/export?format=csv&gid=510587131';
    const cacheKey = 'rscm-lab-pk-template-csv-v1';
    const defaultItems = [
        {
            "code": "DPL2",
            "name": "Pemeriksaan Hematologi Lengkap Tanpa LED (Hb, Leuko, Trombo, Jumlah Eri, Ht, MCV, MCH, MCHC, Hitung Jenis Leukosit)"
        },
        {
            "code": "ELECTG",
            "name": "Pemeriksaan Elektrolit Darah (Na, K, Cl)"
        },
        {
            "code": "APTT",
            "name": "Pemeriksaan Activated Partial Thromboplastine Time (APTT) / Partial Thromboplastin Time with Kaolin (PTTK)"
        },
        {
            "code": "PTINR",
            "name": "Pemeriksaan PT dan INR"
        },
        {
            "code": "SEWAKG",
            "name": "Pemeriksaan Glukosa Sewaktu"
        },
        {
            "code": "BILIG",
            "name": "Pemeriksaan Bilirubin Total, Direk, dan Indirek"
        },
        {
            "code": "EGFRAG",
            "name": "Pemeriksaan Kreatinin Darah"
        },
        {
            "code": "SGOTG",
            "name": "Pemeriksaan SGOT (AST)"
        },
        {
            "code": "SGPTG",
            "name": "Pemeriksaan SGPT (ALT)"
        },
        {
            "code": "UREG",
            "name": "Pemeriksaan Ureum Darah/ BUN Darah"
        }
    ];
    const normalize = (text) => String(text ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase();
    const visible = (el) => Boolean(el?.getClientRects().length && getComputedStyle(el).visibility === 'visible');

    function parseCSV(text) {
        const rows = [];
        let row = [], cell = '', quoted = false;
        text = text.replace(/^\uFEFF/, '');
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (quoted) {
                if (char === '"' && text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else if (char === '"') quoted = false;
                else cell += char;
            } else if (char === '"' && !cell) {
                quoted = true;
            } else if (char === ',') {
                row.push(cell);
                cell = '';
            } else if (char === '\r' || char === '\n') {
                if (char === '\r' && text[i + 1] === '\n') i++;
                rows.push([...row, cell]);
                row = [];
                cell = '';
            } else {
                cell += char;
            }
        }
        if (quoted) throw new Error('CSV terpotong di dalam kolom teks.');
        if (cell || row.length) rows.push([...row, cell]);
        return rows;
    }

    function parseTemplates(csv) {
        const [header = [], ...rows] = parseCSV(csv);
        const column = ['Nama Template', 'Kode Pemeriksaan', 'Nama Pemeriksaan']
            .map((label) => header.findIndex((name) => normalize(name) === normalize(label)));
        if (column.some((index) => index < 0)) throw new Error('Header tab Template Laboratorium tidak lengkap.');
        const groups = new Map();
        for (const [index, row] of rows.entries()) {
            const [label, code, name] = column.map((index) => (row[index] ?? '').trim());
            if (!label && !code && !name) continue;
            if (!label || !/^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/.test(code) || !name) {
                throw new Error('Baris ' + (index + 2) + ' perlu nama template, kode, dan nama pemeriksaan.');
            }
            if (!groups.has(label)) groups.set(label, new Map());
            const items = groups.get(label);
            if (items.has(normalize(code))) throw new Error('Kode ' + code + ' ganda di template ' + label + '.');
            items.set(normalize(code), { code, name });
        }
        if (!groups.size) throw new Error('Tab Template Laboratorium kosong.');
        return [...groups].map(([label, items]) => ({ label, items: [...items.values()] }));
    }

    function fetchSheet() {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url: sheetURL, timeout: 20000,
                headers: { 'Cache-Control': 'no-cache' },
                onload: ({ status, responseText }) => {
                    if (status !== 200 || /^\s*</.test(responseText)) {
                        reject(new Error('Google Sheets tidak mengirim CSV. Buka Sheet dengan akun yang punya akses atau gunakan Impor CSV.'));
                    } else resolve(responseText);
                },
                onerror: () => reject(new Error('Google Sheets tidak dapat diakses. Periksa izin Tampermonkey atau gunakan Impor CSV.')),
                ontimeout: () => reject(new Error('Google Sheets belum merespons.')),
                onabort: () => reject(new Error('Permintaan Sync dibatalkan.')),
            });
        });
    }

    function activeStep() {
        const overlay = document.getElementById('plc-modal-overlay');
        const step = overlay?.querySelector('.plc-step2-wrapper');
        const selected = step?.querySelector('#plc-selected-list');
        if (!visible(overlay) || !visible(step) || !selected ||
            !overlay.querySelector('.plc-step-active[data-step="2"]')) return null;
        return step;
    }

    function selectedItems(step) {
        return [...step.querySelectorAll('input.plc-lab-item-checkbox:checked')];
    }

    function resetSelections(step) {
        const boxes = selectedItems(step);
        if (boxes.some((box) => box.matches(':disabled'))) {
            throw new Error('Ada pemeriksaan terpilih yang dikunci HIS. Periksa daftar Item Dipilih.');
        }
        for (const box of boxes) {
            if (activeStep() !== step || !step.contains(box)) {
                throw new Error('Formulir berubah saat reset. Periksa pilihan yang masih tersisa.');
            }
            // Use the native change handlers to update Item Dipilih and its total.
            if (box.checked) box.click();
            if (box.checked) throw new Error('HIS belum menghapus salah satu pilihan.');
        }
        if (activeStep() !== step || selectedItems(step).length) {
            throw new Error('Reset belum selesai. Periksa daftar Item Dipilih.');
        }
        return boxes.length;
    }

    function findTariffTab(step) {
        const matches = [...step.querySelectorAll('.plc-tab-btn[data-panel-index]')]
            .filter((button) => normalize(button.textContent) === normalize(tariffName));
        return matches.length === 1 ? matches[0] : null;
    }

    function findPackage(panel, items) {
        const byName = new Map();
        for (const label of panel.querySelectorAll('label.plc-lab-item')) {
            const name = normalize(label.querySelector('.plc-lab-item-name')?.textContent);
            const checkbox = label.querySelector('input.plc-lab-item-checkbox[type="checkbox"]');
            if (!name || !checkbox?.value) continue;
            if (!byName.has(name)) byName.set(name, []);
            byName.get(name).push(checkbox);
        }
        const missing = items.filter(({ name }) => byName.get(normalize(name))?.length !== 1);
        if (missing.length) {
            throw new Error('Nama pemeriksaan tidak ditemukan atau ambigu di ' + tariffName + ': ' +
                missing.map(({ code }) => code).join(', ') + '.');
        }
        const boxes = items.map(({ name }) => byName.get(normalize(name))[0]);
        if (new Set(boxes.map((box) => box.value)).size !== items.length) {
            throw new Error('Beberapa baris template merujuk ke pemeriksaan HIS yang sama.');
        }
        return boxes;
    }

    async function openTariffPanel(step) {
        const tab = findTariffTab(step);
        if (!tab || tab.disabled) throw new Error('Tab ' + tariffName + ' tidak tersedia.');
        const index = tab.dataset.panelIndex;
        const checkedElsewhere = selectedItems(step)
            .some((box) => box.closest('.plc-panel-content')?.dataset.panelIndex !== index);
        if (checkedElsewhere) throw new Error('Ada item terpilih di panel tarif lain. Tinjau pilihan itu dahulu.');
        if (activeStep() !== step) throw new Error('Formulir aktif berubah.');
        if (!tab.classList.contains('plc-tab-active')) tab.click();
        const deadline = performance.now() + 4500;
        do {
            if (activeStep() !== step) throw new Error('Formulir aktif berubah.');
            const currentTab = findTariffTab(step);
            const panel = [...step.querySelectorAll('.plc-panel-content[data-panel-index]')]
                .find((entry) => entry.dataset.panelIndex === currentTab?.dataset.panelIndex);
            if (currentTab?.classList.contains('plc-tab-active') && visible(panel) &&
                panel.querySelector('input.plc-lab-item-checkbox')) return panel;
            await new Promise((resolve) => setTimeout(resolve, 75));
        } while (performance.now() < deadline);
        throw new Error('Tunggu daftar pemeriksaan ' + tariffName + ' siap, lalu coba kembali.');
    }

    async function loadTemplate(step, { items }) {
        const panel = await openTariffPanel(step);
        const boxes = findPackage(panel, items);
        if (boxes.some((box) => box.disabled)) throw new Error('Ada item template yang dinonaktifkan oleh HIS.');
        let added = 0;
        for (const box of boxes) {
            const tab = findTariffTab(step);
            if (activeStep() !== step || !tab?.classList.contains('plc-tab-active') ||
                !visible(panel) || !panel.contains(box) || box.disabled) {
                throw new Error('Formulir atau panel tarif berubah saat memilih item.');
            }
            if (!box.checked) {
                box.click();
                if (!box.checked) throw new Error('HIS menolak salah satu pilihan. Periksa daftar Item Dipilih.');
                added++;
            }
        }
        return added + ' baru dipilih, ' + (boxes.length - added) + ' sudah dipilih. Review Item Dipilih, lalu klik Submit di HIS.';
    }

    function enableDrag(host, header) {
        let drag = null;

        function move(left, top) {
            const { width, height } = host.getBoundingClientRect();
            host.style.left = Math.max(0, Math.min(left, innerWidth - width)) + 'px';
            host.style.top = Math.max(0, Math.min(top, innerHeight - height)) + 'px';
            host.style.right = 'auto';
            host.style.bottom = 'auto';
        }

        function dock() {
            host.style.removeProperty('left');
            host.style.removeProperty('top');
            host.style.removeProperty('right');
            host.style.removeProperty('bottom');
            host.dataset.docked = 'true';
        }

        header.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
            const { left, top } = header.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
            header.setPointerCapture(event.pointerId);
            host.dataset.docked = 'false';
            move(left, top);
            event.preventDefault();
        });
        header.addEventListener('pointermove', (event) => {
            if (drag?.id === event.pointerId) move(event.clientX - drag.x, event.clientY - drag.y);
        });
        header.addEventListener('pointerup', (event) => {
            if (drag?.id !== event.pointerId) return;
            const { right, bottom } = host.getBoundingClientRect();
            if (innerWidth - right <= 18 && innerHeight - bottom <= 18) dock();
            drag = null;
        });
        header.addEventListener('pointercancel', () => { drag = null; });
        header.addEventListener('lostpointercapture', () => { drag = null; });
        function keepOnScreen() {
            if (!host.style.left) return;
            const { left, top } = host.getBoundingClientRect();
            move(left, top);
        }
        window.addEventListener('resize', keepOnScreen);
        new ResizeObserver(keepOnScreen).observe(host);
        return dock;
    }

    function mount() {
        if (document.getElementById('rscm-lab-pk-template')) return;
        const host = document.createElement('div');
        host.id = 'rscm-lab-pk-template';
        host.dataset.docked = 'false';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = [
            '<style>',
            ':host{all:initial;position:fixed;right:12px;bottom:12px;z-index:2147483647;display:block;',
            'font:13px/1.4 system-ui,sans-serif;color:#153457}',
            ':host([data-docked="true"]){right:0;bottom:16px}',
            '.shell{position:relative}[hidden],.tab{display:none}',
            'section{box-sizing:border-box;width:min(318px,calc(100vw - 42px));background:#f5faff;',
            'border:1px solid #6391c5;border-radius:8px;overflow:hidden;box-shadow:0 4px 14px #0003}',
            'header{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#185699;color:white;',
            'cursor:grab;user-select:none;touch-action:none}header:active{cursor:grabbing}header strong{flex:1}',
            'button,select{font:inherit;color:#153457;border:1px solid #6391c5;border-radius:4px;background:white;padding:4px 8px}',
            'button{cursor:pointer}button:disabled{opacity:.55;cursor:default}header button{padding:0 8px}',
            'button:focus-visible,select:focus-visible{outline:2px solid #15509b;outline-offset:2px}',
            '[data-load]:not(:disabled){background:#e2efff}select{display:block;width:100%;margin:4px 0 8px}',
            '.body{padding:9px;max-height:55vh;overflow:auto}.status,[data-cache]{margin-top:6px}',
            ':host([data-docked="true"]) .tab{display:block;padding:12px 7px;background:#185699;color:white;border-radius:6px 0 0 6px}',
            ':host([data-docked="true"]) section{display:none;position:absolute;right:100%;bottom:0}',
            ':host([data-docked="true"]) .shell:hover section,',
            ':host([data-docked="true"]) .shell:focus-within section{display:block}</style>',
            '<div class="shell"><button type="button" class="tab" aria-label="Buka panel Lab PK">&lsaquo;</button>',
            '<section aria-label="Template Laboratorium PK"><header><strong>Template Laboratorium PK</strong>',
            '<button type="button" data-min aria-label="Minimalkan panel" aria-controls="lab-body" aria-expanded="true">&minus;</button>',
            '<button type="button" data-hide aria-label="Sembunyikan ke kanan bawah">&rsaquo;</button></header>',
            '<div class="body" id="lab-body"><label>Template pemeriksaan<select></select></label>',
            '<button type="button" data-load>Load</button> ',
            '<button type="button" data-sync>Sync</button> ',
            '<button type="button" data-reset>Reset form</button> ',
            '<button type="button" data-import hidden>Impor CSV</button>',
            '<input type="file" accept=".csv,text/csv" hidden>',
            '<div data-cache hidden></div><div class="status" role="status" aria-live="polite"></div></div></section></div>',
        ].join('\n');
        const get = (selector) => root.querySelector(selector);
        const picker = get('select');
        const load = get('[data-load]');
        const sync = get('[data-sync]');
        const reset = get('[data-reset]');
        const importer = get('[data-import]');
        const file = get('input[type="file"]');
        const status = get('[role="status"]');
        const cache = get('[data-cache]');
        const minimize = get('[data-min]');
        const body = get('.body');
        const initialMessage = 'Buka Tambah Formulir, lalu lanjut ke Pilih Pemeriksaan.';
        let templates = [{ label: 'Pasbar Poli', items: defaultItems }];
        let busy = false;

        function displayTemplates(next, savedAt) {
            templates = next;
            const selected = picker.value;
            picker.replaceChildren(...next.map(({ label, items }) => new Option(label + ' (' + items.length + ')', label)));
            if (next.some(({ label }) => label === selected)) picker.value = selected;
            cache.hidden = !savedAt;
            if (savedAt) cache.textContent = 'Sync terakhir ' +
                new Date(savedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB';
        }

        function refresh() {
            const step = activeStep();
            load.disabled = busy || !step;
            reset.disabled = busy || !step || !selectedItems(step).length;
            picker.disabled = sync.disabled = importer.disabled = busy;
        }

        async function syncFrom(read) {
            if (busy) return;
            busy = true;
            refresh();
            status.textContent = 'Membaca Template Laboratorium…';
            try {
                const csv = await read();
                const next = parseTemplates(csv);
                const savedAt = Date.now();
                GM_setValue(cacheKey, { csv, savedAt });
                displayTemplates(next, savedAt);
                status.textContent = next.length + ' template tersedia.';
            } catch (error) {
                importer.hidden = false;
                status.textContent = 'Sync gagal. ' + error.message + ' Template sebelumnya masih tersedia.';
            } finally {
                busy = false;
                refresh();
            }
        }

        load.onclick = async () => {
            const step = activeStep();
            const template = templates.find(({ label }) => label === picker.value);
            if (!step || !template || busy) return;
            busy = true;
            refresh();
            status.textContent = 'Membuka ' + tariffName + '.';
            try { status.textContent = await loadTemplate(step, template); }
            catch (error) { status.textContent = error.message; }
            finally { busy = false; refresh(); }
        };
        sync.onclick = () => syncFrom(fetchSheet);
        reset.onclick = () => {
            const step = activeStep();
            if (!step || busy) return;
            try {
                const count = resetSelections(step);
                status.textContent = count + ' pilihan dihapus. Item Dipilih kosong.';
            } catch (error) {
                status.textContent = error.message;
            } finally {
                refresh();
            }
        };
        importer.onclick = () => file.click();
        file.onchange = () => {
            const picked = file.files[0];
            if (picked) syncFrom(() => picked.text());
            file.value = '';
        };

        document.body.append(host);
        const dock = enableDrag(host, get('header'));
        get('[data-hide]').onclick = (event) => { event.currentTarget.blur(); dock(); };
        get('.tab').onclick = () => { host.dataset.docked = 'false'; minimize.focus(); };
        minimize.onclick = () => {
            body.hidden = !body.hidden;
            minimize.textContent = body.hidden ? '+' : '\u2212';
            minimize.setAttribute('aria-label', body.hidden ? 'Besarkan panel' : 'Minimalkan panel');
            minimize.setAttribute('aria-expanded', String(!body.hidden));
        };
        displayTemplates(templates);
        try {
            const cached = GM_getValue(cacheKey, null);
            if (cached?.csv) displayTemplates(parseTemplates(cached.csv), cached.savedAt);
        } catch {
            importer.hidden = false;
        }
        status.textContent = activeStep() ? 'Pilih template pemeriksaan.' : initialMessage;
        refresh();
        document.addEventListener('change', (event) => {
            if (event.target.matches?.('input.plc-lab-item-checkbox') &&
                event.target.closest('#plc-modal-overlay')) refresh();
        });
        const observer = new MutationObserver((records) => {
            if (records.some(({ target }) => target.id === 'plc-modal-overlay' ||
                target.closest?.('#plc-modal-overlay') ||
                target === document.body)) refresh();
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    }

    function start() {
        const isLabPage = () => new URLSearchParams(location.search).has(pageParameter) ||
            Boolean(document.getElementById('btn-plc-new'));
        if (isLabPage()) {
            mount();
            return;
        }
        // HIS can render the module after its navigation shell is already loaded.
        const observer = new MutationObserver(() => {
            if (!isLabPage()) return;
            observer.disconnect();
            mount();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
})();

// Instruksi Farmakologi Ranap
(() => {
    'use strict';
    if (!isHisModulePage) return;
    if (!new URLSearchParams(location.search).has('XP_intruksi-farmakologi')) return;

    const page = unsafeWindow;
    const sheetURL = 'https://docs.google.com/spreadsheets/d/1rSQ2N4aRcuGt4kNLxaxVNuSQTksBmwDL6vAaEnqAQq8/export?format=csv&gid=0';
    const cacheKey = 'rscm-ranap-templates-csv-v1';
    const normalize = (text) => String(text ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
    const normalizeLabel = (text) => normalize(text).replace(/\.+$/, '');
    const visible = (el) => Boolean(el?.getClientRects().length && getComputedStyle(el).visibility === 'visible');

    function parseCSV(text) {
        const rows = [];
        let row = [], cell = '', quoted = false;
        text = text.replace(/^\uFEFF/, '');
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (quoted) {
                if (char === '"' && text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else if (char === '"') quoted = false;
                else cell += char;
            } else if (char === '"' && !cell) {
                quoted = true;
            } else if (char === ',') {
                row.push(cell);
                cell = '';
            } else if (char === '\r' || char === '\n') {
                if (char === '\r' && text[i + 1] === '\n') i++;
                rows.push([...row, cell]);
                row = [];
                cell = '';
            } else {
                cell += char;
            }
        }
        if (quoted) throw new Error('CSV terpotong di dalam kolom teks.');
        if (cell || row.length) rows.push([...row, cell]);
        return rows;
    }

    function parseTemplates(csv) {
        const [headers = [], ...rows] = parseCSV(csv);
        const columns = new Map(headers.map((header, index) => [normalize(header), index]));
        const required = ['Nama Template', 'Kode Obat', 'Numero', 'Frekuensi', 'Dosis', 'Rute'];
        if (!required.every((name) => columns.has(normalize(name)))) {
            throw new Error('Header Sheet1 tidak lengkap. Pastikan kolom Rute sudah ada.');
        }
        // Sheet1 also keeps a standalone route list in column G.
        const templateColumns = [
            'Nama Template', 'Kode Obat', 'Nama Obat', 'Numero', 'Frekuensi', 'Dosis',
            'Instruksi Tambahan', 'Instruksi Lain', 'Bila Perlu', 'Alasan Lain', 'Catatan',
        ];
        const groups = new Map();
        for (const [index, row] of rows.entries()) {
            const value = (name) => (row[columns.get(normalize(name))] ?? '').trim();
            const label = value('Nama Template');
            const code = value('Kode Obat');
            if (!templateColumns.some((name) => value(name))) continue;
            const fail = (message) => { throw new Error('Baris ' + (index + 2) + ' - ' + message); };
            if (!label || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/.test(code)) fail('Nama Template atau Kode Obat tidak valid.');
            const number = (name) => {
                const raw = value(name).replace(',', '.');
                if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(Number(raw)) || Number(raw) <= 0) {
                    fail(name + ' harus berupa angka positif.');
                }
                return raw;
            };
            const frequency = value('Frekuensi');
            if (!frequency) fail('Frekuensi kosong.');
            const optional = (name) => {
                const text = value(name);
                return /^-\s*pilih/i.test(text) ? '' : text;
            };
            const instruction = optional('Instruksi Tambahan');
            const reason = optional('Bila Perlu');
            const instructionOther = value('Instruksi Lain');
            const reasonOther = value('Alasan Lain');
            const prn = normalizeLabel(frequency) === 'BILA PERLU' || frequency === '18';
            if (prn ? instruction || instructionOther : reason || reasonOther) {
                fail('Kolom instruksi atau alasan tidak cocok dengan frekuensi.');
            }
            const extra = prn ? reason : instruction;
            const other = prn ? reasonOther : instructionOther;
            const otherLabel = prn ? 'ALASAN LAIN' : 'INSTRUKSI LAIN';
            if ((normalizeLabel(extra) === otherLabel || extra === '99') !== Boolean(other)) {
                fail('Pilihan "lain" perlu diisi bersama teks keterangannya.');
            }
            if (!groups.has(label)) groups.set(label, new Map());
            const items = groups.get(label);
            if (items.has(normalize(code))) fail('Kode Obat ganda dalam template ini.');
            items.set(normalize(code), {
                code, numero: number('Numero'), dose: number('Dosis'), frequency,
                route: optional('Rute'), note: value('Catatan'), extra, other,
            });
        }
        if (!groups.size) throw new Error('Tidak ada template Ranap di Sheet1.');
        return [...groups].map(([label, items]) => ({ label, items: [...items.values()] }));
    }

    function fetchSheet() {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url: sheetURL, timeout: 20000,
                headers: { 'Cache-Control': 'no-cache' },
                onload: ({ status, responseText }) => {
                    if (status !== 200 || /^\s*</.test(responseText)) {
                        reject(new Error('Google Sheets tidak mengirim CSV. Buka Sheet dengan akun yang punya akses atau gunakan Impor CSV.'));
                    } else resolve(responseText);
                },
                onerror: () => reject(new Error('Google Sheets tidak dapat diakses. Periksa izin Tampermonkey atau gunakan Impor CSV.')),
                ontimeout: () => reject(new Error('Google Sheets belum merespons.')),
                onabort: () => reject(new Error('Permintaan Sync dibatalkan.')),
            });
        });
    }

    function activeForm() {
        const owner = document.getElementById('tmp_pp');
        const approval = owner?.querySelector('#approve_cd');
        const add = owner?.querySelector('#btn_non_racikan');
        const items = owner?.querySelector('.input_multi');
        const admission = owner?.querySelector('#his_admission_dttm');
        if (!approval || !visible(add) || add.disabled || !visible(items) || !admission) return null;
        return { approval, add, items, admission, visit: admission.textContent.trim() };
    }

    function requireForm(form) {
        const current = activeForm();
        if (current?.items !== form.items || current.admission !== form.admission || current.visit !== form.visit) {
            throw new Error('Form atau kunjungan pasien berubah.');
        }
        return current;
    }

    function draftRows(form) {
        return [...form.items.querySelectorAll('.tbl_input_multi')].map((root) => {
            const field = root.querySelector('input[id^="qpat_"]');
            const id = field?.id.match(/^qpat_(\d+)$/)?.[1];
            if (!id) throw new Error('Form berisi racikan atau cairan. Buka form non racikan.');
            return { root, field, id };
        });
    }

    function control(row, prefix) {
        return row.root.querySelector('#' + prefix + '_' + row.id);
    }

    function findCode(row) {
        return normalize(control(row, 'drugs_id')?.value);
    }

    function selectOption(select, expected, label) {
        const widget = select?.selectize;
        if (!widget) throw new Error(label + ' belum siap.');
        const options = Object.values(widget.options);
        let choice = options.find((option) => String(option.value) === expected);
        if (!choice) {
            const matches = options.filter((option) => normalizeLabel(option.text) === normalizeLabel(expected));
            // Some HIS routes display the same label twice. For a locked field,
            // only accept an exact label on the option HIS already selected.
            choice = matches.length === 1 ? matches[0] : (widget.isDisabled || select.disabled)
                ? matches.find((option) => String(option.value) === String(widget.getValue()))
                : null;
            if (!choice) throw new Error(label + ' "' + expected + '" tidak tersedia atau ambigu.');
        }
        const value = String(choice.value);
        if (String(widget.getValue()) !== value) {
            if (widget.isDisabled || select.disabled) throw new Error(label + ' dikunci oleh HIS.');
            widget.setValue(value, false);
        }
        if (String(widget.getValue()) !== value) throw new Error(label + ' gagal diisi.');
        return value;
    }

    function setField(field, value, label) {
        if (!field || field.disabled || field.readOnly) throw new Error(label + ' tidak dapat diisi.');
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        if (field.value !== value) throw new Error(label + ' berubah setelah diisi.');
    }

    async function waitFor(check, message, timeout = 12000) {
        const end = performance.now() + timeout;
        do {
            const value = check();
            if (value) return value;
            await new Promise((resolve) => setTimeout(resolve, 75));
        } while (performance.now() < end);
        throw new Error(message);
    }

    function findHisDialog() {
        return [...document.querySelectorAll('.swal2-popup')].find(visible);
    }

    function hasHisDialog() {
        return Boolean(findHisDialog());
    }

    const initializedPhoneApprovals = new WeakMap();

    function applyPhoneApproval(form) {
        if (!form || hasHisDialog()) return;
        const { approval, admission, visit } = form;
        const prior = initializedPhoneApprovals.get(approval);
        if (prior?.admission === admission && prior.visit === visit) return;

        const widget = approval.selectize;
        const phoneOption = widget?.options?.by_phone;
        if (!phoneOption || approval.disabled || widget.isDisabled || widget.isLocked || phoneOption.disabled) return;
        const labelField = widget.settings?.labelField ?? 'text';
        if (normalizeLabel(phoneOption[labelField]) !== 'BY PHONE DPJP') return;

        const alreadySelected = String(widget.getValue()) === 'by_phone';
        initializedPhoneApprovals.set(approval, { admission, visit });
        if (alreadySelected) return;

        // Keep the native change event so HIS updates its dependent fields.
        selectOption(approval, 'by_phone', 'Approve By');
        const popup = findHisDialog();
        if (!popup) return;

        // Acknowledge only the exact informational notice opened by this change.
        const content = normalize(popup.querySelector('#swal2-content')?.textContent);
        const title = normalize(popup.querySelector('.swal2-title')?.textContent);
        const confirm = popup.querySelector('.swal2-actions .swal2-confirm');
        const notice = 'JIKA APPROVE BY PHONE ATAU BY KONSULEN, MAKA OBAT AKAN TERKIRIM LANGSUNG KE FARMASI';
        if (activeForm()?.approval === approval && String(widget.getValue()) === 'by_phone' &&
            title === 'INFO' && content === notice && popup.querySelector('.swal2-icon.swal2-info') &&
            !visible(popup.querySelector('.swal2-actions .swal2-cancel')) &&
            visible(confirm) && !confirm.disabled && normalize(confirm.textContent) === 'OK') {
            confirm.click();
        }
    }

    async function addRow(form) {
        requireForm(form);
        const old = new Set(draftRows(form).map((row) => row.root));
        form.add.click();
        return waitFor(() => {
            requireForm(form);
            if (hasHisDialog()) throw new Error('HIS membuka dialog. Tinjau dialog sebelum melanjutkan.');
            return draftRows(form).find((row) => !old.has(row.root) && typeof row.field._send_query === 'function');
        }, 'Baris non racikan baru belum muncul.');
    }

    async function searchAndSelect(form, row, code) {
        const field = row.field;
        await waitFor(() => {
            requireForm(form);
            return field.isConnected && typeof field._send_query === 'function' && typeof field._success === 'function';
        }, 'Pencarian HIS belum siap.');
        const popup = () => document.getElementById(field.id + '_subres');
        const previous = new Set([...(popup()?.children ?? [])]);
        field.focus();
        field.value = code;
        const raw = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Pencarian HIS tidak merespons.')), 12000);
            try {
                field._send_query(code, (result) => { clearTimeout(timer); resolve(result); });
            } catch (error) {
                clearTimeout(timer);
                reject(error);
            }
        });
        requireForm(form);
        if (!field.isConnected || normalize(field.value) !== normalize(code)) throw new Error('Kolom pencarian berubah.');
        if (typeof raw !== 'string' || !raw || raw.startsWith('BARCODE')) throw new Error('Hasil pencarian HIS tidak dapat diperiksa.');
        field._success(raw);
        const option = await waitFor(() => {
            requireForm(form);
            if (!field.isConnected || normalize(field.value) !== normalize(code)) throw new Error('Kolom pencarian berubah.');
            const matches = [...(popup()?.children ?? [])].filter((entry) =>
                !previous.has(entry) && visible(entry) && entry.hasAttribute('onclick') &&
                [...entry.querySelectorAll('td, td span, td div')].some((cell) => normalize(cell.textContent) === normalize(code)),
            );
            if (matches.length > 1) throw new Error('Ada lebih dari satu hasil untuk kode yang sama.');
            return matches[0];
        }, 'HIS tidak menampilkan pilihan dengan kode persis.', 3000);
        requireForm(form);
        option.click();
        await waitFor(() => {
            requireForm(form);
            if (hasHisDialog()) throw new Error('HIS meminta peninjauan. Selesaikan dialog secara manual.');
            if (!row.root.isConnected) throw new Error('Baris obat berubah.');
            const selected = findCode(row);
            if (selected && selected !== normalize(code)) throw new Error('Kode yang dipilih tidak cocok.');
            return selected === normalize(code);
        }, 'HIS belum menambahkan obat.');
    }

    async function fillRow(form, row, item) {
        requireForm(form);
        if (!row.root.isConnected || findCode(row) !== normalize(item.code)) throw new Error('Baris obat berubah.');
        const frequency = control(row, 'frequency');
        const route = control(row, 'route');
        if (item.route) selectOption(route, item.route, 'Rute');
        const frequencyID = selectOption(frequency, item.frequency, 'Frekuensi');
        const reason = await waitFor(() => {
            requireForm(form);
            const select = control(row, 'reason');
            return select?.selectize && frequency.classList.contains(frequencyID === '18' ? 'reason' : 'inst_add') && select;
        }, 'Pilihan Instruksi Tambahan belum siap.');
        if (item.extra) {
            const id = selectOption(reason, item.extra, 'Instruksi atau alasan');
            if (item.other && id !== '99') throw new Error('Pilihan keterangan lain di HIS tidak cocok.');
            if (item.other) setField(control(row, 'reason_txt'), item.other, 'Keterangan lain');
        }
        setField(control(row, 'numero'), item.numero, 'Numero');
        setField(row.root.querySelector('input[name="dose[]"]'), item.dose, 'Dosis');
        if (item.note) setField(control(row, 'notes'), item.note, 'Catatan');
        const pending = [];
        if (!item.route) pending.push('rute bawaan HIS perlu dicek');
        if (control(row, 'notes')?.classList.contains('required') && !control(row, 'notes').value.trim()) {
            pending.push('catatan wajib masih kosong');
        }
        if (reason.classList.contains('required') && !reason.selectize.getValue()) pending.push('alasan wajib masih kosong');
        const antibiotic = control(row, 'antibiotics');
        if (antibiotic?.classList.contains('required') && !antibiotic?.selectize?.getValue()) pending.push('kategori antibiotik masih kosong');
        return pending;
    }

    function removeRow(form, row) {
        requireForm(form);
        const button = [...row.root.querySelectorAll('.icon_cancel_drug[onclick]')].find((icon) =>
            icon.getAttribute('onclick').match(/^cancel_input_farmakologi\(this,event,['"](\d+)['"]\)/)?.[1] === row.id,
        );
        if (!visible(button)) throw new Error('Tombol hapus baris ' + row.id + ' tidak tersedia.');
        button.click();
        if (row.root.isConnected) throw new Error('HIS belum menghapus baris ' + row.id + '.');
    }

    function enableDrag(host, header) {
        let drag = null;

        function move(left, top) {
            const { width, height } = host.getBoundingClientRect();
            host.style.left = Math.max(0, Math.min(left, innerWidth - width)) + 'px';
            host.style.top = Math.max(0, Math.min(top, innerHeight - height)) + 'px';
            host.style.right = 'auto';
            host.style.bottom = 'auto';
        }

        function dock() {
            host.style.removeProperty('left');
            host.style.removeProperty('top');
            host.style.removeProperty('right');
            host.style.removeProperty('bottom');
            host.dataset.docked = 'true';
        }

        header.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
            const { left, top } = header.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
            header.setPointerCapture(event.pointerId);
            host.dataset.docked = 'false';
            move(left, top);
            event.preventDefault();
        });
        header.addEventListener('pointermove', (event) => {
            if (drag?.id === event.pointerId) move(event.clientX - drag.x, event.clientY - drag.y);
        });
        header.addEventListener('pointerup', (event) => {
            if (drag?.id !== event.pointerId) return;
            const { right, bottom } = host.getBoundingClientRect();
            if (innerWidth - right <= 18 && innerHeight - bottom <= 18) dock();
            drag = null;
        });
        header.addEventListener('pointercancel', () => { drag = null; });
        header.addEventListener('lostpointercapture', () => { drag = null; });
        function keepOnScreen() {
            if (!host.style.left) return;
            const { left, top } = host.getBoundingClientRect();
            move(left, top);
        }
        window.addEventListener('resize', keepOnScreen);
        new ResizeObserver(keepOnScreen).observe(host);
        return dock;
    }

    function mount() {
        if (document.getElementById('rscm-ranap-template')) return;
        const host = document.createElement('div');
        host.id = 'rscm-ranap-template';
        host.dataset.docked = 'false';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = [
            '<style>',
            ':host{all:initial;position:fixed;right:12px;bottom:12px;z-index:10000;display:block;',
            'font:13px/1.4 system-ui,sans-serif;color:#40220e}',
            ':host([data-docked="true"]){right:0;bottom:16px}',
            '.shell{position:relative}[hidden],.tab{display:none}',
            'section{box-sizing:border-box;width:min(340px,calc(100vw - 42px));background:#fffaf5;',
            'border:1px solid #c57b3c;border-radius:8px;overflow:hidden;box-shadow:0 4px 14px #0003}',
            'header{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#b54b08;color:white;',
            'cursor:grab;user-select:none;touch-action:none}header:active{cursor:grabbing}header strong{flex:1}',
            'button,select{font:inherit;color:#40220e;border:1px solid #c57b3c;border-radius:4px;background:white;padding:4px 8px}',
            'button:focus-visible,select:focus-visible{outline:2px solid #7a3104;outline-offset:2px}',
            'button{cursor:pointer}button:disabled{opacity:.55;cursor:default}header button{padding:0 8px}',
            '[data-load]:not(:disabled){background:#ffebd6}[data-reset]:not(:disabled){color:#9d1f27}',
            'select{display:block;width:100%;margin:4px 0 8px}',
            '.body{padding:9px;max-height:55vh;overflow:auto}.status{margin-top:6px;white-space:pre-wrap}',
            '[data-cache]{margin-top:6px;color:#68401f}',
            ':host([data-docked="true"]) .tab{display:block;padding:12px 7px;background:#b54b08;color:white;border-radius:6px 0 0 6px}',
            ':host([data-docked="true"]) section{display:none;position:absolute;right:100%;bottom:0}',
            ':host([data-docked="true"]) .shell:hover section,',
            ':host([data-docked="true"]) .shell:focus-within section{display:block}</style>',
            '<div class="shell"><button type="button" class="tab" aria-label="Buka panel Ranap">‹</button>',
            '<section aria-label="Template Ranap"><header><strong>Template Ranap</strong>',
            '<button type="button" data-min aria-label="Minimalkan" aria-controls="ranap-body" aria-expanded="true">−</button>',
            '<button type="button" data-hide aria-label="Sembunyikan ke kanan bawah">›</button></header>',
            '<div class="body" id="ranap-body"><label>Template resep<select></select></label>',
            '<button type="button" data-load>Load</button> ',
            '<button type="button" data-sync>Sync</button> ',
            '<button type="button" data-reset>X Reset form</button>',
            '<button type="button" data-import hidden>Impor CSV</button>',
            '<input type="file" accept=".csv,text/csv" hidden>',
            '<div data-cache hidden></div><div class="status" role="status" aria-live="polite"></div></div></section></div>',
        ].join('\n');
        const get = (selector) => root.querySelector(selector);
        const picker = get('select');
        const load = get('[data-load]');
        const sync = get('[data-sync]');
        const reset = get('[data-reset]');
        const importer = get('[data-import]');
        const file = get('input[type="file"]');
        const cacheStatus = get('[data-cache]');
        const status = get('[role="status"]');
        const minimize = get('[data-min]');
        const body = get('.body');
        let busy = false;
        let templates = [];

        function displayTemplates(next, savedAt) {
            templates = next;
            const selected = picker.value;
            picker.replaceChildren(...next.map(({ label, items }) => new Option(label + ' (' + items.length + ')', label)));
            if (next.some(({ label }) => label === selected)) picker.value = selected;
            cacheStatus.hidden = !savedAt;
            if (savedAt) {
                cacheStatus.textContent = 'Template disimpan ' + new Date(savedAt).toLocaleString('id-ID', {
                    timeZone: 'Asia/Jakarta',
                }) + ' WIB';
            }
        }

        function refresh() {
            const form = activeForm();
            load.disabled = busy || !form || !templates.length;
            reset.disabled = busy || !form || !form.items.querySelector('.tbl_input_multi');
            picker.disabled = sync.disabled = importer.disabled = busy;
            if (!busy) {
                try { applyPhoneApproval(form); }
                catch (error) { status.textContent = error.message; }
            }
        }

        async function run(work) {
            if (busy) return;
            busy = true;
            refresh();
            try { await work(); }
            catch (error) { status.textContent = error.message; }
            finally { busy = false; refresh(); }
        }

        async function syncFrom(read) {
            status.textContent = 'Membaca Sheet1…';
            try {
                const csv = await read();
                const next = parseTemplates(csv);
                const savedAt = Date.now();
                GM_setValue(cacheKey, { csv, savedAt });
                displayTemplates(next, savedAt);
                status.textContent = next.length + ' template tersedia.';
            } catch (error) {
                importer.hidden = false;
                throw new Error('Sync gagal. ' + error.message);
            }
        }

        sync.onclick = () => run(() => syncFrom(fetchSheet));
        importer.onclick = () => file.click();
        file.onchange = () => {
            const selectedFile = file.files[0];
            if (selectedFile) run(() => syncFrom(() => selectedFile.text()));
            file.value = '';
        };

        load.onclick = () => run(async () => {
            const form = activeForm();
            const template = templates.find(({ label }) => label === picker.value);
            if (!form || !template) throw new Error('Buka form Ranap dan pilih template.');
            draftRows(form);
            if (hasHisDialog()) throw new Error('Tinjau dialog HIS secara manual sebelum melanjutkan.');
            let completed = 0;
            const pending = [];
            for (const item of template.items) {
                status.textContent = 'Memuat ' + item.code + '…';
                try {
                    requireForm(form);
                    const rows = draftRows(form);
                    const existing = rows.find((row) => findCode(row) === normalize(item.code));
                    const row = existing ?? rows.find((row) => !findCode(row) && visible(row.field) && !row.field.value.trim()) ?? await addRow(form);
                    if (!existing) await searchAndSelect(form, row, item.code);
                    const checks = await fillRow(form, row, item);
                    if (checks.length) pending.push(item.code + ' — ' + checks.join(', '));
                    completed++;
                } catch (error) {
                    throw new Error(completed + ' item selesai. ' + item.code + ' — ' + error.message + '\nPeriksa baris terakhir di form.');
                }
            }
            requireForm(form);
            status.textContent = completed + ' item dimuat. Periksa pasien, DPJP, depo, dan instruksi sebelum Kirim.' +
                (pending.length ? '\n' + pending.join('\n') : '');
        });

        reset.onclick = () => run(async () => {
            const form = activeForm();
            if (!form) throw new Error('Form Ranap belum siap.');
            const rows = draftRows(form);
            if (!rows.length || !window.confirm('Kosongkan ' + rows.length + ' baris non racikan di form aktif?')) return;
            let removed = 0;
            try {
                for (const row of rows.reverse()) {
                    removeRow(form, row);
                    removed++;
                }
                status.textContent = removed + ' baris form dikosongkan.';
            } catch (error) {
                throw new Error(removed + ' baris dihapus. ' + error.message);
            }
        });

        document.body.append(host);
        const dock = enableDrag(host, get('header'));
        get('[data-hide]').onclick = (event) => { event.currentTarget.blur(); dock(); };
        get('.tab').onclick = () => { host.dataset.docked = 'false'; minimize.focus(); };
        minimize.onclick = () => {
            body.hidden = !body.hidden;
            minimize.textContent = body.hidden ? '+' : '−';
            minimize.setAttribute('aria-label', body.hidden ? 'Besarkan panel' : 'Minimalkan panel');
            minimize.title = body.hidden ? 'Besarkan panel' : 'Minimalkan panel';
            minimize.setAttribute('aria-expanded', String(!body.hidden));
        };
        try {
            const cached = GM_getValue(cacheKey, null);
            const csv = typeof cached === 'string' ? cached : cached?.csv;
            if (csv) displayTemplates(parseTemplates(csv), cached?.savedAt);
        } catch {
            importer.hidden = false;
        }
        status.textContent = templates.length ? 'Pilih template dan buka form non racikan.' : 'Klik Sync untuk mengambil template.';
        refresh();
        const rxPage = document.getElementById('pad_saver') ?? document.body;
        new MutationObserver(refresh).observe(rxPage, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'style', 'class'] });
    }

    mount();
})();

// Resep Rajal
(() => {
    'use strict';
    if (!isHisModulePage) return;

    const defaultTemplate = {
        label: 'Pasbar Poli',
        items: [
            { code: 'MDVx001137', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
            { code: 'MDVx016963', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
            { code: 'MDVx002087', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
            { code: 'MDVx031285', numero: 2, unit: 'UNT', frequency: '2', dose: 1, doseUnit: 'UNT', note: '' },
            { code: 'MDVx001930', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
            { code: 'MDVx002099', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
            { code: 'MDVx001128', numero: 2, unit: 'UNT', frequency: '1', dose: 2, doseUnit: 'UNT', note: '' },
        ],
    };
    const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
    const sheetURL = 'https://docs.google.com/spreadsheets/d/1rSQ2N4aRcuGt4kNLxaxVNuSQTksBmwDL6vAaEnqAQq8/export?format=csv&gid=0';
    const cacheKey = 'rscm-prescription-templates-csv-v1';
    const panelId = 'rscm-tm-paket-resep';
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const normalize = (text) => text.trim().toUpperCase();
    const normalizeLabel = (text) => normalize(text).replace(/[.\s]+/g, ' ').trim();
    const frequencyLabels = [
        '', '1 kali per hari', '2 kali per hari', '3 kali per hari', '4 kali per hari',
        'tiap jam', 'tiap 2 jam', 'tiap 3 jam', 'tiap 4 jam', 'tiap 6 jam',
        'tiap 8 jam', 'tiap 12 jam', 'tiap 24 jam', 'selang sehari', '1 kali per minggu',
        'setiap 2 minggu', 'setiap 28 hari', 'setiap 30 hari', 'bila perlu', '1 kali',
        '5 kali per hari', '6 kali per hari', '', 'tiap 72 jam',
    ];
    const visible = (element) => Boolean(
        element?.getClientRects().length &&
        getComputedStyle(element).visibility === 'visible',
    );
    let running = false;

    function parseCSV(text) {
        const rows = [];
        let row = [], cell = '', quoted = false;
        text = text.replace(/^\uFEFF/, '');
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (quoted) {
                if (char === '"' && text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else if (char === '"') quoted = false;
                else cell += char;
            } else if (char === '"' && !cell) {
                quoted = true;
            } else if (char === ',') {
                row.push(cell);
                cell = '';
            } else if (char === '\r' || char === '\n') {
                if (char === '\r' && text[i + 1] === '\n') i++;
                rows.push([...row, cell]);
                row = [];
                cell = '';
            } else {
                cell += char;
            }
        }
        if (quoted) throw new Error('CSV terpotong di dalam kolom teks.');
        if (cell || row.length) rows.push([...row, cell]);
        return rows;
    }

    function parseTemplates(csv) {
        const [headers = [], ...rows] = parseCSV(csv);
        const columns = new Map(headers.map((header, i) => [normalizeLabel(header), i]));
        const expected = ['Nama Template', 'Kode Obat', 'Numero', 'Frekuensi', 'Dosis',
            'Instruksi Tambahan', 'Instruksi Lain', 'Bila Perlu', 'Alasan Lain'];
        if (!expected.every((name) => columns.has(normalizeLabel(name)))) {
            throw new Error('Header template tidak ditemukan. Pastikan akun Google dapat membaca Sheet1.');
        }
        const groups = new Map();
        for (const [index, row] of rows.entries()) {
            const value = (name) => (row[columns.get(normalizeLabel(name))] ?? '').trim();
            if (!expected.some((name) => value(name))) continue;
            const fail = (message) => { throw new Error('Baris ' + (index + 2) + ' — ' + message); };
            const label = value('Nama Template');
            const code = value('Kode Obat');
            if (!label || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/.test(code)) fail('Nama Template atau Kode Obat tidak valid.');
            const quantity = (name) => {
                const raw = value(name).replace(',', '.');
                const number = Number(raw);
                if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(number) || number <= 0) fail(name + ' harus berupa angka positif.');
                return number;
            };
            const freq = normalizeLabel(value('Frekuensi'));
            const frequency = frequencyLabels.findIndex((label) => label && normalizeLabel(label) === freq);
            if (frequency < 1) fail('Frekuensi tidak cocok dengan pilihan HIS.');
            const instruction = value('Instruksi Tambahan').startsWith('- Pilih') ? '' : value('Instruksi Tambahan');
            const reason = value('Bila Perlu').startsWith('- Pilih') ? '' : value('Bila Perlu');
            const instructionOther = value('Instruksi Lain');
            const reasonOther = value('Alasan Lain');
            if (frequency === 18 ? instruction || instructionOther : reason || reasonOther) {
                fail('Gunakan kolom Bila Perlu hanya untuk frekuensi Bila perlu. HIS menyembunyikan Instruksi Tambahan pada frekuensi tersebut.');
            }
            for (const [selected, other, label] of [
                [instruction, instructionOther, 'Instruksi Lain'], [reason, reasonOther, 'Alasan Lain'],
            ]) {
                if ((normalizeLabel(selected) === normalizeLabel(label)) !== Boolean(other)) {
                    fail(label + ' harus diisi bersama pilihan "' + label + '".');
                }
            }
            if (!groups.has(label)) groups.set(label, { label, items: [], seen: new Set(), notes: new Set() });
            const group = groups.get(label);
            if (group.seen.has(normalize(code))) fail('Kode Obat ganda dalam template ' + label + '.');
            group.seen.add(normalize(code));
            const note = value('Catatan').replace(/\r\n?/g, '\n');
            if (note) group.notes.add(note);
            group.items.push({
                code, numero: quantity('Numero'), dose: quantity('Dosis'), frequency: String(frequency),
                instruction, instructionOther, reason, reasonOther,
            });
        }
        if (!groups.size) throw new Error('Tidak ada template yang berisi obat.');
        return [...groups.values()].map(({ label, items, notes }) => ({ label, items, notes: [...notes] }));
    }

    function fetchSheet() {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url: sheetURL, timeout: 20000,
                headers: { 'Cache-Control': 'no-cache' },
                onload: ({ status, responseText }) => {
                    if (status !== 200 || /^\s*</.test(responseText)) {
                        reject(new Error('Google Sheets tidak mengirim CSV. Buka Sheet dengan akun yang punya akses atau gunakan Impor CSV.'));
                    } else resolve(responseText);
                },
                onerror: () => reject(new Error('Google Sheets tidak dapat diakses. Periksa izin Tampermonkey atau gunakan Impor CSV.')),
                ontimeout: () => reject(new Error('Google Sheets belum merespons.')),
                onabort: () => reject(new Error('Permintaan Sync dibatalkan.')),
            });
        });
    }

    function activeDraft() {
        const fields = [...document.querySelectorAll('input[id="searchDrug"]')]
            .filter((field) => visible(field) && !field.disabled && !field.readOnly);
        if (fields.length !== 1) return null;

        const field = fields[0];
        const draft = field.closest('[id^="presc_"]');
        const number = draft?.id.match(/^presc_(\d+)$/)?.[1];
        if (!number) return null;

        const state = draft.querySelector('#pres_status_' + number);
        const items = draft.querySelector('[id="itemcontent"]');
        if (state?.textContent.trim().toLowerCase() !== 'normal' || !visible(items)) {
            return null;
        }
        return { draft, field, items };
    }

    function requireDraft(draftId) {
        const context = activeDraft();
        if (context?.draft.id !== draftId) {
            throw new Error('Draf aktif berubah atau formulir Obat ditutup.');
        }
        return context;
    }

    function requireEditor(draftId) {
        const context = requireDraft(draftId);
        if ('presc_' + page.editor?.prescription_id !== draftId) {
            throw new Error('Editor HIS belum siap atau nomor draf berubah.');
        }
        return context;
    }

    function findItem(items, code) {
        const cell = [...items.querySelectorAll('[id^="item_"] table.presc_item tr > td:nth-child(2)')].find(
            (cell) => normalize(cell.textContent) === normalize(code),
        );
        const row = cell?.closest('[id^="item_"]');
        return /^item_\d+$/.test(row?.id ?? '') ? row : null;
    }

    function itemIDs(items) {
        return [...items.querySelectorAll('div[id^="item_"]')]
            .map((row) => row.id.match(/^item_(\d+)$/)?.[1])
            .filter(Boolean)
            .sort((a, b) => Number(b) - Number(a));
    }

    async function deleteItem(draftId, itemId) {
        const { items } = requireEditor(draftId);
        const row = items.querySelector('#item_' + itemId);
        if (!row) return;
        const confirmSelector = 'input[type="button"][value="Ya (hapus)"][onclick="do_delete_item();"]';
        let confirm = row.querySelector(confirmSelector);
        if (!visible(confirm)) {
            const trigger = [...row.querySelectorAll('img[onclick]')].find((image) =>
                image.getAttribute('onclick')?.match(/^delete_item\(["'](\d+)["']/)?.[1] === itemId,
            );
            if (!visible(trigger)) throw new Error('Kontrol hapus untuk item #' + itemId + ' tidak tersedia.');
            trigger.click();
            confirm = await waitFor(() => {
                requireEditor(draftId);
                const button = row.querySelector(confirmSelector);
                return visible(button) ? button : null;
            }, 2500, 'Konfirmasi hapus item #' + itemId + ' tidak muncul.');
        }
        requireEditor(draftId);
        if (String(page.curdeldv?.item_id) !== itemId) {
            throw new Error('HIS membuka konfirmasi untuk item yang berbeda.');
        }
        confirm.click();
        await waitFor(
            () => !requireEditor(draftId).items.querySelector('#item_' + itemId),
            12000,
            'HIS belum menghapus item #' + itemId + '. Periksa draf sebelum menjalankan reset lagi.',
        );
    }

    function searchPopup(field) {
        return field.parentElement.querySelector('[id="searchDrug_subres"]') ??
            document.getElementById('searchDrug_subres');
    }

    function resultRows(popup) {
        if (!popup) return [];
        return [...popup.children].filter(
            (row) => row.matches('div[onclick]') && row.querySelector('table.xsr'),
        );
    }

    function resultCode(row) {
        return normalize(row.querySelector('table.xsr tr > td:last-child')?.textContent ?? '');
    }

    function callHis(method, args, failure) {
        if (typeof page[method] !== 'function') throw new Error('Fungsi HIS belum siap: ' + method);
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(failure)), 12000);
            try {
                page[method](...args, (response) => {
                    clearTimeout(timer);
                    resolve(response);
                });
            } catch (error) {
                clearTimeout(timer);
                reject(error);
            }
        });
    }

    async function waitFor(check, timeoutMs, message) {
        const deadline = performance.now() + timeoutMs;
        while (performance.now() < deadline) {
            const result = check();
            if (result) return result;
            await sleep(75);
        }
        throw new Error(message);
    }

    async function addItem(draftId, code) {
        const { field } = requireEditor(draftId);
        if (typeof field._success !== 'function') throw new Error('Autocomplete HIS belum siap.');

        // Use the same search as the native editor, and verify the rendered code
        // before clicking the native option. Barcode responses can auto-add.
        field.focus();
        field.value = code;
        const response = await callHis('prescjx_app_searchDrug', [code], 'Pencarian HIS tidak merespons.');
        const current = requireEditor(draftId);
        if (current.field !== field || normalize(field.value) !== normalize(code)) {
            throw new Error('Kolom pencarian berubah selama pengisian.');
        }
        if (typeof response !== 'string' || !response || response.startsWith('BARCODE')) {
            throw new Error('HIS tidak mengembalikan daftar kode yang dapat diperiksa.');
        }
        const previous = new Set(resultRows(searchPopup(field)));
        field._success(response);
        const option = await waitFor(
            () => {
                if (requireEditor(draftId).field !== field || normalize(field.value) !== normalize(code)) {
                    throw new Error('Kolom pencarian berubah selama pengisian.');
                }
                const matches = resultRows(searchPopup(field)).filter(
                    (candidate) => visible(candidate) && resultCode(candidate) === normalize(code),
                );
                if (matches.length > 1) throw new Error('Ada lebih dari satu hasil dengan kode persis.');
                return matches[0] && !previous.has(matches[0]) ? matches[0] : null;
            },
            2500,
            'Daftar hasil HIS tidak memuat kode persis yang baru.',
        );

        const existing = findItem(requireEditor(draftId).items, code);
        if (existing) return { row: existing, added: false };
        option.click();
        const row = await waitFor(
            () => findItem(requireEditor(draftId).items, code),
            12000,
            'HIS belum menampilkan item di draf. Periksa apakah ada dialog atau pesan dari HIS.',
        );
        return { row, added: true };
    }

    function itemSettings(row) {
        const id = row.id.slice('item_'.length);
        const control = (prefix) => row.querySelector('#' + prefix + '_' + id);
        const settings = {
            id,
            numero: control('i_obj_qty'), dose: control('x_qty'),
            unit: control('h_unit_cd'), doseUnit: control('h_x_unit_cd'), frequency: control('h_freq_cd'),
            unitText: control('sp_unit'), doseUnitText: control('sp_x_unit'),
            frequencyText: control('sp_freq'), note: control('item_note'),
        };
        if (Object.values(settings).some((value) => !value) ||
            settings.numero.disabled || settings.dose.disabled ||
            settings.numero.readOnly || settings.dose.readOnly) {
            throw new Error('Kontrol Numero, satuan, frekuensi, atau dosis HIS belum bisa diedit.');
        }
        return { ...settings, control };
    }

    function allowedOption(settings, optionName, handler, value) {
        const options = settings.control(optionName)?.querySelectorAll('div[onclick]') ?? [];
        const option = [...options].find((node) => {
            const args = node.getAttribute('onclick')?.match(
                /^(\w+)\(\s*["'](\d+)["']\s*,\s*["']([^"']+)["']/,
            );
            return args?.[1] === handler && args[2] === settings.id && args[3] === value;
        });
        if (!option) throw new Error('Pilihan HIS tidak tersedia: ' + value + ' (' + handler + ').');
        return option;
    }

    async function setExtra(draftId, settings, type, label, other) {
        if (!label) return false;
        const select = settings.control('slctbx_item_' + type);
        if (!visible(select) || select.disabled) throw new Error('Pilihan ' + label + ' tidak tersedia di item ini.');
        const option = [...select.options].find((choice) => normalizeLabel(choice.textContent) === normalizeLabel(label));
        if (!option) throw new Error('Pilihan "' + label + '" tidak ditemukan di HIS.');
        const existingText = settings.control('lbl_' + type + '_other');
        if (select.value === option.value && (!other || existingText?.textContent.trim() === other)) return false;

        requireEditor(draftId);
        if (select.value !== option.value || (other && !existingText)) {
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (other && visible(existingText)) {
            existingText.click();
        }
        if (other) {
            const input = settings.control('inp_' + type + '_other');
            const save = settings.control('btn_save_' + type + '_other');
            if (!visible(input) || !visible(save)) throw new Error('Kontrol isian atau Simpan untuk "' + label + '" tidak tersedia.');
            input.value = other;
            requireEditor(draftId);
            save.click();
            await waitFor(() => {
                requireEditor(draftId);
                const saved = settings.control('lbl_' + type + '_other');
                return visible(saved) && saved.textContent.trim() === other;
            }, 2500, 'HIS belum menampilkan isian "' + label + '" setelah Simpan.');
        }
        return true;
    }

    async function setItem(draftId, item, row) {
        const settings = itemSettings(row);
        const prescriptionId = draftId.slice('presc_'.length);
        const { id, numero, dose, unit, doseUnit, frequency, note } = settings;
        const numeroUnit = item.unit ?? unit.value;
        const clinicalUnit = item.doseUnit ?? doseUnit.value;
        const quantities = [String(item.numero), String(item.dose)];
        let changed = false;

        if (Number(numero.value) !== item.numero || Number(dose.value) !== item.dose ||
            unit.value !== numeroUnit || doseUnit.value !== clinicalUnit ||
            frequency.value !== item.frequency) {
            const unitOption = allowedOption(settings, 'dvopt_unit', 'do_chunit', numeroUnit);
            const doseUnitOption = allowedOption(settings, 'dvopt_x_unit', 'do_chxunit', clinicalUnit);
            const frequencyOption = allowedOption(settings, 'dvopt_freq', 'do_chfreq', item.frequency);
            requireEditor(draftId);
            const response = await callHis('prescjx_app_saveItem', [
                prescriptionId, id, item.frequency, quantities[0], numeroUnit, quantities[1], clinicalUnit, null,
            ], 'HIS belum mengonfirmasi penyimpanan pengaturan item. Periksa draf sebelum mencoba lagi.');
            requireEditor(draftId);
            if (!row.isConnected) throw new Error('Baris item berubah saat HIS menyimpan.');
            const result = page.recjsarray(response);
            if (!result?.[0]) throw new Error('Respons simpan pengaturan item tidak dikenali.');
            if (result[0] === 'N') throw new Error('HIS menolak pengaturan item, termasuk kemungkinan restriksi Numero.');

            numero.value = quantities[0];
            dose.value = quantities[1];
            unit.value = settings.unitText.textContent = numeroUnit;
            doseUnit.value = settings.doseUnitText.textContent = clinicalUnit;
            frequency.value = item.frequency;
            settings.frequencyText.textContent = frequencyOption.textContent.trim();
            for (const option of [unitOption, doseUnitOption, frequencyOption]) {
                for (const sibling of option.parentElement.children) {
                    sibling.style.backgroundColor = sibling === option ? '#aaaaff' : '';
                }
            }
            page.show_item_reason?.(id, item.frequency);
            page.show_item_instruction?.(id, item.frequency);
            changed = true;
        }

        const requestedNote = item.note?.trim();
        if (requestedNote && note.textContent.trim() !== requestedNote) {
            if (/[<>]/.test(requestedNote)) throw new Error('Gunakan teks biasa untuk keterangan.');
            requireEditor(draftId);
            await callHis('prescjx_app_saveXNote', [page.urlencode(requestedNote), prescriptionId, id],
                'HIS belum mengonfirmasi penyimpanan keterangan.');
            requireEditor(draftId);
            if (!row.isConnected) throw new Error('Baris item berubah saat HIS menyimpan keterangan.');
            note.textContent = requestedNote;
            changed = true;
        }
        const extraChanged = item.frequency === '18'
            ? await setExtra(draftId, settings, 'reason', item.reason, item.reasonOther)
            : await setExtra(draftId, settings, 'instruction', item.instruction, item.instructionOther);
        return changed || extraChanged;
    }

    async function loadItem(draftId, item) {
        const existing = findItem(requireEditor(draftId).items, item.code);
        const { row, added } = existing ? { row: existing, added: false } : await addItem(draftId, item.code);
        const changed = await setItem(draftId, item, row);
        return added ? 'added' : changed ? 'updated' : 'unchanged';
    }

    function containsNote(existing, note) {
        const lines = (text) => text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim());
        return ('\n' + lines(existing).join('\n') + '\n').includes('\n' + lines(note).join('\n') + '\n');
    }

    async function savePrescriptionNotes(draftId, notes) {
        if (!notes?.length) return '';
        const control = (id) => requireEditor(draftId).draft.querySelector('#' + id);
        const editor = () => {
            const field = control('presc_note');
            const save = control('save_note_button');
            return visible(field) && !field.disabled && !field.readOnly && visible(save) && !save.disabled
                ? { field, save } : null;
        };
        let opened = false;
        if (!editor()) {
            const edit = control('edit_note_button');
            if (!visible(edit) || edit.disabled) throw new Error('Tombol Edit Catatan tidak tersedia.');
            edit.click();
            opened = true;
        }
        const { field, save } = await waitFor(editor, 2500, 'Kolom Catatan dan tombol Simpan tidak muncul.');

        let combined = field.value;
        let added = 0;
        for (const note of notes) {
            // HIS displays this textarea value as HTML. Escape template text before saving.
            const escaped = note.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
            if (containsNote(combined, note) || containsNote(combined, escaped)) continue;
            const separator = combined.trim() && !combined.endsWith('\n') ? '\n' : '';
            combined = combined.trim() ? combined + separator + escaped : escaped;
            added++;
        }
        if (!added) {
            const cancel = control('cancel_edit_note_button');
            if (opened && visible(cancel) && !cancel.disabled) cancel.click();
            return ' Catatan resep sudah sesuai.';
        }

        if (editor()?.field !== field) throw new Error('Editor catatan berubah sebelum disimpan.');
        field.value = combined;
        save.click();
        await waitFor(() => {
            const textarea = control('presc_note');
            return visible(control('edit_note_button')) && !visible(textarea);
        }, 15000, 'HIS belum menyelesaikan penyimpanan catatan. Periksa catatan sebelum mencoba lagi.');
        return ' Catatan resep tersimpan.';
    }

    function enableDrag(host, header) {
        let drag = null;

        function move(left, top) {
            const { width, height } = host.getBoundingClientRect();
            host.style.left = Math.max(0, Math.min(left, innerWidth - width)) + 'px';
            host.style.top = Math.max(0, Math.min(top, innerHeight - height)) + 'px';
            host.style.right = 'auto';
            host.style.bottom = 'auto';
        }

        function dock() {
            host.style.removeProperty('left');
            host.style.removeProperty('top');
            host.style.removeProperty('right');
            host.style.removeProperty('bottom');
            host.dataset.docked = 'true';
        }

        header.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
            const { left, top } = header.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
            header.setPointerCapture(event.pointerId);
            host.dataset.docked = 'false';
            move(left, top);
            event.preventDefault();
        });
        header.addEventListener('pointermove', (event) => {
            if (drag?.id === event.pointerId) move(event.clientX - drag.x, event.clientY - drag.y);
        });
        header.addEventListener('pointerup', (event) => {
            if (drag?.id !== event.pointerId) return;
            const { right, bottom } = host.getBoundingClientRect();
            if (innerWidth - right <= 18 && innerHeight - bottom <= 18) dock();
            drag = null;
        });
        header.addEventListener('lostpointercapture', () => { drag = null; });
        function keepOnScreen() {
            if (!host.style.left) return;
            const { left, top } = host.getBoundingClientRect();
            move(left, top);
        }
        window.addEventListener('resize', keepOnScreen);
        new ResizeObserver(keepOnScreen).observe(host);
        return dock;
    }

    function mountPanel() {
        const list = document.getElementById('dftr');
        if (!list || !document.getElementById('btn_new_prescription')) return false;
        if (document.getElementById(panelId)) return true;

        const host = document.createElement('div');
        host.id = panelId;
        host.dataset.docked = 'false';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = [
            '<style>',
            ':host { all: initial; position: fixed; right: 12px; bottom: 12px; z-index: 10000;',
            '  display: block; max-width: calc(100vw - 24px); font: 13px/1.4 system-ui, sans-serif;',
            '  color: #182330; }',
            ':host([data-docked="true"]) { right: 0; bottom: 16px; }',
            '[hidden], .tab { display: none; }',
            '.shell { position: relative; }',
            'section { box-sizing: border-box; width: min(300px, calc(100vw - 38px));',
            '  background: #fff; border: 1px solid #8192a5; border-radius: 8px;',
            '  box-shadow: 0 4px 14px #0003; overflow: hidden; }',
            'header { display: flex; align-items: center; gap: 6px; padding: 6px 8px;',
            '  background: #eaf1f8; cursor: grab; user-select: none; touch-action: none; }',
            'header:active { cursor: grabbing; }',
            'header strong { flex: 1; }',
            'button { font: inherit; color: inherit; background: #fff; border: 1px solid #8192a5;',
            '  border-radius: 4px; padding: 4px 8px; cursor: pointer; }',
            'button:focus-visible, select:focus-visible { outline: 2px solid #245b91; }',
            'button:disabled { opacity: .55; cursor: default; }',
            'header button { padding: 0 8px; }',
            '.body { padding: 9px; max-height: min(60vh, 400px); overflow: auto; }',
            '.status { margin-top: 7px; overflow-wrap: anywhere; }',
            '.toolbar { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }',
            'select { display: block; width: 100%; font: inherit; margin-top: 4px; }',
            '[data-reset]:not(:disabled) { color: #9d1f27; }',
            '[data-cache] { color: #46576b; margin-top: 6px; }',
            ':host([data-docked="true"]) .tab { display: block; padding: 12px 7px;',
            '  background: #eaf1f8; border-radius: 6px 0 0 6px; }',
            ':host([data-docked="true"]) section { display: none; position: absolute;',
            '  right: 100%; bottom: 0; }',
            ':host([data-docked="true"]) .shell:hover section,',
            ':host([data-docked="true"]) .shell:focus-within section { display: block; }',
            '</style>',
            '<div class="shell">',
            '  <button type="button" class="tab" aria-label="Buka panel Paket Resep" title="Buka panel Paket Resep">‹</button>',
            '  <section aria-label="Paket Resep">',
            '    <header><strong>Paket Resep</strong>',
            '      <button type="button" data-minimize aria-controls="actions" aria-expanded="true" aria-label="Minimalkan panel" title="Minimalkan panel">−</button>',
            '      <button type="button" data-hide aria-label="Sembunyikan ke tepi kanan bawah" title="Sembunyikan ke tepi kanan bawah">›</button>',
            '    </header>',
            '    <div class="body" id="actions">',
            '      <label>Template resep <select data-template></select></label>',
            '      <div class="toolbar">',
            '        <button type="button" data-load>Load</button>',
            '        <button type="button" data-sync>Sync</button>',
            '        <button type="button" data-reset>X Reset form</button>',
            '        <button type="button" data-import hidden>Impor CSV</button>',
            '        <input type="file" accept=".csv,text/csv" data-file hidden>',
            '      </div>',
            '      <div data-cache></div>',
            '      <div class="status" role="status" aria-live="polite"></div>',
            '    </div>',
            '  </section>',
            '</div>',
        ].join('\n');

        const tab = root.querySelector('.tab');
        const header = root.querySelector('header');
        const minimize = root.querySelector('[data-minimize]');
        const hide = root.querySelector('[data-hide]');
        const body = root.querySelector('#actions');
        const load = root.querySelector('[data-load]');
        const picker = root.querySelector('[data-template]');
        const sync = root.querySelector('[data-sync]');
        const reset = root.querySelector('[data-reset]');
        const importCSV = root.querySelector('[data-import]');
        const fileInput = root.querySelector('[data-file]');
        const cacheStatus = root.querySelector('[data-cache]');
        const status = root.querySelector('[role="status"]');
        const waiting = 'Buka Resep Baru lalu klik Lanjut sampai kolom Obat muncul.';
        const ready = 'Draf siap diisi.';
        let templates = [defaultTemplate];

        function showTemplates() {
            const selected = picker.value;
            picker.replaceChildren(...templates.map(({ label, items }) => {
                const option = document.createElement('option');
                option.value = label;
                option.textContent = label + ' (' + items.length + ' item)';
                return option;
            }));
            if (templates.some(({ label }) => label === selected)) picker.value = selected;
        }

        function updateCacheStatus(record) {
            cacheStatus.textContent = record?.savedAt
                ? 'Template disimpan: ' + new Date(record.savedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB'
                : 'Pasbar Poli tersedia. Klik Sync untuk membaca Google Sheets.';
        }

        try {
            const cached = GM_getValue(cacheKey, null);
            if (cached?.csv) templates = parseTemplates(cached.csv);
            updateCacheStatus(cached);
        } catch {
            updateCacheStatus(null);
        }
        showTemplates();

        const dock = enableDrag(host, header);
        minimize.addEventListener('click', () => {
            body.hidden = !body.hidden;
            const label = body.hidden ? 'Besarkan panel' : 'Minimalkan panel';
            minimize.textContent = body.hidden ? '+' : '−';
            minimize.setAttribute('aria-expanded', String(!body.hidden));
            minimize.setAttribute('aria-label', label);
            minimize.title = label;
        });
        hide.addEventListener('click', () => {
            hide.blur();
            dock();
        });
        tab.addEventListener('click', () => {
            host.dataset.docked = 'false';
            minimize.focus();
        });
        let lastDraftId;
        function refreshDraft() {
            const context = activeDraft();
            const draftId = context?.draft.id ?? null;
            load.disabled = running || !draftId;
            reset.disabled = running || !context || !itemIDs(context.items).length;
            picker.disabled = sync.disabled = importCSV.disabled = running;
            if (!running && draftId !== lastDraftId) {
                status.textContent = draftId ? ready : waiting;
                lastDraftId = draftId;
            }
        }

        function finish() {
            running = false;
            lastDraftId = activeDraft()?.draft.id ?? null;
            refreshDraft();
        }

        async function syncTemplates(getCSV) {
            if (running) return;
            running = true;
            refreshDraft();
            status.textContent = 'Membaca template…';
            try {
                const csv = await getCSV();
                const next = parseTemplates(csv);
                const record = { csv, savedAt: Date.now() };
                GM_setValue(cacheKey, record);
                templates = next;
                showTemplates();
                updateCacheStatus(record);
                status.textContent = next.length + ' template siap dimuat.';
            } catch (error) {
                importCSV.hidden = false;
                status.textContent = 'Sync gagal. ' + error.message + ' Template sebelumnya masih tersedia.';
            } finally {
                finish();
            }
        }
        sync.addEventListener('click', () => syncTemplates(fetchSheet));
        importCSV.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', () => {
            const file = fileInput.files[0];
            if (file) syncTemplates(() => file.text());
            fileInput.value = '';
        });

        reset.addEventListener('click', async () => {
            if (running) return;
            const context = activeDraft();
            if (!context) return;
            const ids = itemIDs(context.items);
            if (!ids.length || !window.confirm('Hapus ' + ids.length + ' item dari draf resep aktif?')) return;
            const draftId = context.draft.id;
            let removed = 0;
            running = true;
            refreshDraft();
            try {
                for (const id of ids) {
                    status.textContent = 'Menghapus item ' + (removed + 1) + ' dari ' + ids.length + '…';
                    await deleteItem(draftId, id);
                    removed++;
                }
                const { items } = requireEditor(draftId);
                if (itemIDs(items).length) throw new Error('Masih ada item di draf. Periksa sebelum reset ulang.');
                const empty = items.querySelector('#empty_item');
                if (empty) empty.style.display = '';
                status.textContent = removed + ' item dihapus. Draf resep kosong.';
            } catch (error) {
                status.textContent = 'Reset berhenti setelah ' + removed + ' item. ' + error.message;
            } finally {
                finish();
            }
        });

        load.addEventListener('click', async () => {
            if (running) return;
            const context = activeDraft();
            if (!context) {
                refreshDraft();
                return;
            }
            const counts = { added: 0, updated: 0, unchanged: 0 };
            const summary = () => counts.added + ' ditambahkan, ' + counts.updated +
                ' disesuaikan, ' + counts.unchanged + ' sudah sesuai.';
            let code = '';
            running = true;
            refreshDraft();
            try {
                const selected = templates.find(({ label }) => label === picker.value);
                if (!selected) throw new Error('Pilih template resep.');
                const draftId = context.draft.id;
                requireEditor(draftId);
                for (const item of selected.items) {
                    code = item.code;
                    status.textContent = 'Memuat ' + code + '.';
                    counts[await loadItem(draftId, item)] += 1;
                }
                code = '';
                if (selected.notes?.length) status.textContent = 'Menyimpan catatan resep.';
                const noteStatus = await savePrescriptionNotes(draftId, selected.notes);
                status.textContent = summary() + noteStatus + ' Review pengaturan dan stok sebelum Kirim.';
            } catch (error) {
                const message = code ? code + ' — ' + error.message : error.message;
                status.textContent = 'Berhenti. ' + message + ' ' + summary() + ' Periksa draf sebelum melanjutkan.';
            } finally {
                finish();
            }
        });

        document.body.append(host);
        refreshDraft();
        // Observe draft changes while keeping the panel outside the HIS form.
        new MutationObserver(refreshDraft).observe(list, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['style', 'class', 'hidden', 'disabled', 'readonly'],
        });
        return true;
    }

    if (!mountPanel()) {
        const waitForPrescription = new MutationObserver(() => {
            if (mountPanel()) waitForPrescription.disconnect();
        });
        waitForPrescription.observe(document.body, { childList: true, subtree: true });
    }
})();

function mountSupportPanel() {
    if (!document.body || document.getElementById('rscm-support-panel')) return;

    const host = document.createElement('aside');
    host.id = 'rscm-support-panel';
    host.setAttribute('aria-label', 'Dukung pengembang');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
        <style>
            :host {
                all: initial;
                display: block;
                position: fixed;
                right: 12px;
                bottom: 12px;
                z-index: 999999;
                width: min(300px, calc(100vw - 24px));
                color: #183650;
                font: 13px/1.48 system-ui, sans-serif;
            }
            :host([data-docked]) { right: 0; bottom: 0; width: auto; }
            section {
                position: relative;
                box-sizing: border-box;
                padding: 13px;
                border: 1px solid #bacbd9;
                border-radius: 10px;
                background: #fff;
                box-shadow: 0 4px 16px #19375026;
            }
            section header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
            p { margin: 8px 0 0; }
            a { color: #09538f; font-weight: 600; }
            button {
                min-height: 30px;
                padding: 3px 9px;
                border: 1px solid #bacbd9;
                border-radius: 5px;
                background: #eef6fc;
                color: inherit;
                font: inherit;
                cursor: pointer;
            }
            button:focus-visible, a:focus-visible { outline: 2px solid #09538f; outline-offset: 2px; }
            .tab { display: none; border-radius: 7px 0 0 0; }
            :host([data-docked]) .tab { display: block; }
            :host([data-docked]) section {
                display: none;
                position: absolute;
                right: 0;
                bottom: 100%;
                width: min(300px, calc(100vw - 12px));
            }
            :host([data-docked][data-preview]) section { display: block; }
            :host([data-docked]) .hide { display: none; }
        </style>
        <button type="button" class="tab" aria-controls="support-content" aria-expanded="true">Dukung pengembang</button>
        <section id="support-content">
            <header>
                <strong>Dukung pengembang</strong>
                <button type="button" class="hide">-</button>
            </header>
            <p>Dukung pengembang via <a href="https://trakteer.id/gilbert_lazarus/gift" target="_blank" rel="noopener noreferrer">Trakteer</a> jika Anda menyukai konten ini.</p>
        </section>
    `;
    const tab = root.querySelector('.tab');
    const hide = root.querySelector('.hide');
    const link = root.querySelector('a');
    let ignoreHoverUntilExit = false;

    function showPreview(visible) {
        host.toggleAttribute('data-preview', visible);
        tab.setAttribute('aria-expanded', String(visible || !host.hasAttribute('data-docked')));
    }

    hide.addEventListener('click', event => {
        ignoreHoverUntilExit = event.detail !== 0;
        host.setAttribute('data-docked', '');
        showPreview(false);
        tab.focus();
    });
    host.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch' && !ignoreHoverUntilExit && host.hasAttribute('data-docked')) showPreview(true);
    });
    host.addEventListener('pointerleave', () => {
        ignoreHoverUntilExit = false;
        if (host.hasAttribute('data-docked') && root.activeElement !== link) showPreview(false);
    });
    root.addEventListener('focusout', () => {
        queueMicrotask(() => {
            if (host.hasAttribute('data-docked') && !root.activeElement && !host.matches(':hover')) showPreview(false);
        });
    });
    tab.addEventListener('click', () => {
        host.removeAttribute('data-docked');
        showPreview(false);
        hide.focus();
    });

    // Keep CPOE controls above the support panel at their default positions.
    const spacing = document.createElement('style');
    document.body.append(host, spacing);
    new ResizeObserver(([entry]) => {
        const bottom = Math.ceil(entry.borderBoxSize[0].blockSize)
            + (host.hasAttribute('data-docked') ? 8 : 20);
        spacing.textContent = `
            #rscm-lab-pk-template, #rscm-ranap-template, #rscm-tm-paket-resep {
                bottom: ${bottom}px;
            }
        `;
    }).observe(host, { box: 'border-box' });
}
