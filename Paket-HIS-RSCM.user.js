// ==UserScript==
// @name         Paket HIS RSCM
// @namespace    https://github.com/gilbertlazarus61/his-rscm-scripts
// @version      1.0.1
// @description  Panel Lab PK, Farmakologi Ranap, Resep Rajal, EMR dan Transfusi Darah.
// @author       Gilbert Lazarus
// @match        http://hisfs.rscm.co.id/his/*
// @match        https://hisfs.rscm.co.id/his/*
// @run-at       document-idle
// @noframes
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.setClipboard
// @grant        GM_registerMenuCommand
// @connect      docs.google.com
// @connect      googleusercontent.com
// ==/UserScript==

// Copyright (c) 2026 Gilbert Lazarus. Lihat LICENSE.md.

// Lab PK
(() => {
    'use strict';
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
            '<button type="button" data-load>Muat template</button> ',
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
            '<button type="button" data-load>Muat template</button> ',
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
            '        <button type="button" data-load>Muat template</button>',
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

// EMR / Quick Find
(() => {
  'use strict';
  console.warn('[RSCM Koding 4.4] Skrip mulai');

  const PANEL_ID = 'rscm-quick-koding';
  const PATIENT_NAME = '#patient_fullname';
  const PATIENT_AGE = '#patient_age';
  const OPENER = '#btn_filter_form';
  const MODAL = '#myModal_form';
  const FORM_OPTION = 'input[type="checkbox"][name="filter_form"]';
  const SOAP = '1405';
  const LAB = 'LAB';
  const RADIOLOGY = 'RAD';
  const NRM = /^\d{3}-\d{2}-\d{2}$/;
  const text = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  function formatTariff(raw) {
    const value = raw.replace(/^Rp\.?\s*/i, '').trim();
    if (value === '-' || value === '–' || value === '—') return 'Rp -';
    if (!/^[+-]?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,(?:\d+|-))?$/.test(value)) {
      throw Error('Format nominal tidak dikenali.');
    }

    const [whole, cents] = value.split(',');
    const digits = whole.replace(/\./g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const suffix = cents && !/^0+$/.test(cents) ? cents : '-';
    return 'Rp. ' + digits + ',' + suffix;
  }

  function formatAge(raw) {
    if (!raw) throw Error('Usia tidak ditemukan di HIS.');
    const match = raw.toUpperCase().match(/^(?:(\d+) TAHUN)?(?:\s*(\d+) BULAN)?(?:\s*(\d+) HARI)?$/);
    if (!match || +match[1] > 120 || +match[2] > 11 || +match[3] > 31) {
      throw Error('Format usia tidak dikenali.');
    }
    return ['TAHUN', 'BULAN', 'HARI']
      .flatMap((unit, index) => {
        const value = match[index + 1];
        return value === undefined ? [] : [Number(value) + ' ' + unit];
      })
      .join(' ');
  }

  function tariff(label) {
    const cells = [...document.querySelectorAll('#pagu_pasien td')]
      .filter(cell => text(cell.querySelector('i')) === label);
    const value = cells.length === 1 && cells[0].querySelector('b');
    if (!value) throw Error('Kolom tarif tidak ditemukan. ' + label);
    return formatTariff(text(value));
  }

  function currentPatient() {
    const nameNode = document.querySelector(PATIENT_NAME);
    const label = [...(nameNode?.parentElement?.querySelectorAll('span') || [])]
      .find(node => text(node) === 'NRM');
    const field = label?.nextElementSibling;
    return {
      nameNode,
      name: text(nameNode),
      rm: field?.matches('[data-mask]') ? field : field?.querySelector('[data-mask]'),
      age: text(document.querySelector(PATIENT_AGE))
    };
  }

  function samePatient(first, second) {
    return first.nameNode === second.nameNode && first.name === second.name &&
      first.rm === second.rm && first.age === second.age;
  }

  const NOTE_HEADER = 'table[id^="tbl_hasil_form_"]';

  function firstDoctorSoap(results) {
    return [...results.querySelectorAll(NOTE_HEADER)].find(header =>
      header.getClientRects().length && (header.id.endsWith('_' + SOAP) ||
        [...header.querySelectorAll('td > b, td > strong')].some(title =>
          /^soap\s*[-–—]?\s*dokter$/i.test(text(title))))
    );
  }

  function assessmentField(header) {
    const group = header.closest('.group_kategori');
    const blocks = [header];
    for (let block = header.parentElement?.nextElementSibling; block; block = block.nextElementSibling) {
      if (!group || block.closest('.group_kategori') !== group ||
          block.matches(NOTE_HEADER) || block.querySelector(NOTE_HEADER)) break;
      blocks.push(block);
    }

    for (const block of blocks) {
      for (const label of block.querySelectorAll('.buttonxx, .col-sm-3 > b, .col-sm-3 > strong')) {
        if (!/^(?:assessment|as{1,2}esmen|a\s*\/?)\s*:?$/i.test(text(label))) continue;
        const row = label.closest('.row');
        const field = row && block.contains(row) && [...row.children].find(child =>
          child.matches('.col-sm-8, .col-md-8, .col-lg-8'));
        if (field) return field;
      }
    }
    return null;
  }

  function problemLines(field) {
    const body = field.cloneNode(true);
    body.querySelectorAll('label, script, style, [hidden]').forEach(node => node.remove());
    body.querySelectorAll('br').forEach(node => node.replaceWith('\n'));
    const numberMarker = /^(?:\d+\.\s+|\d+\)\s*|\(\d+\)\s*)/;
    const listMarker = /^(?:[-–—•▪●]\s*|\d+\.\s+|\d+\)\s*|\(\d+\)\s*)/;

    body.querySelectorAll('p, div, li').forEach(node => {
      let prefix = '\n';
      if (node.tagName === 'LI' && !listMarker.test(text(node))) {
        const list = node.parentElement;
        if (list?.tagName === 'OL') {
          const siblings = [...list.children].filter(child => child.tagName === 'LI');
          prefix += (siblings.indexOf(node) + 1) + '. ';
        } else {
          prefix += '- ';
        }
      }
      node.prepend(prefix);
      node.append('\n');
    });

    const lines = body.textContent.split(/\r?\n/)
      .map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const headingPattern = /^(?:daftar\s+masalah|problem\s+list)(?:\s*:\s*|\s*(?=[-–—•▪●]|\d+[.)]\s)|$)/i;
    const heading = lines.findIndex(line => headingPattern.test(line));
    if (heading < 0 && !lines.every(line => listMarker.test(line))) return [];

    const firstItem = heading >= 0 ? lines[heading].replace(headingPattern, '').trim() : '';
    const candidates = [firstItem, ...lines.slice(heading + 1)].filter(Boolean);
    const items = [];
    for (const line of candidates) {
      const description = line.replace(listMarker, '').trim();
      if (description === line || !description) break;
      if (/^undefined$/i.test(description)) return [];
      const prefix = numberMarker.test(line) ? line.slice(0, line.length - description.length).trim() : '-';
      items.push(prefix + ' ' + description);
    }
    return items;
  }

  async function readProblems(patient, report) {
    const results = document.getElementById('dv_content_nav');
    if (!results) return {items: [], message: 'Dasbor catatan HIS tidak ditemukan.'};

    const deadline = Date.now() + 7000;
    let lastHeight = -1;
    let lastProgress = Date.now();

    do {
      if (!samePatient(patient, currentPatient()) || !results.isConnected) {
        throw Error('Pasien atau dasbor berubah. Ulangi pengambilan.');
      }

      const header = firstDoctorSoap(results);
      const field = header && assessmentField(header);
      if (field && text(field)) {
        field.scrollIntoView({block: 'center'});
        const items = problemLines(field);
        return {items, message: items.length ? '' : 'ASSESSMENT ditemukan, tetapi format Daftar Masalah belum dikenali.'};
      }

      const height = results.scrollHeight;
      if (height !== lastHeight) {
        lastHeight = height;
        lastProgress = Date.now();
        if (!header) {
          report('Mencari SOAP - Dokter di dasbor…');
          // HIS loads the next batch when its dashboard reaches the bottom.
          const bottom = Math.max(0, height - results.clientHeight);
          if (bottom > 0 && results.scrollTop >= bottom - 1) {
            results.scrollTop = Math.max(0, bottom - 48);
            await wait(80);
            if (!samePatient(patient, currentPatient()) || !results.isConnected) {
              throw Error('Pasien atau dasbor berubah. Ulangi pengambilan.');
            }
          }
          results.scrollTop = bottom;
        }
      }

      const loading = results.querySelector('.loader, .loader_adm, .loading_first');
      if (!loading && Date.now() - lastProgress >= 1500) break;
      await wait(100);
    } while (Date.now() < deadline);

    const header = firstDoctorSoap(results);
    if (header) header.scrollIntoView({block: 'center'});
    return {
      items: [],
      message: header ? 'SOAP - Dokter ditemukan, tetapi ASSESSMENT belum terbaca.' :
        'SOAP - Dokter belum ditemukan di catatan yang sudah dimuat.'
    };
  }

  async function readCodingData(report) {
    const patient = currentPatient();
    if (!patient.name) throw Error('Nama pasien tidak ditemukan.');
    if (!patient.rm) throw Error('Kolom NRM tidak ditemukan.');

    let number = text(patient.rm);
    if (!NRM.test(number)) {
      report('Membuka NRM melalui HIS…');
      patient.rm.click();
      for (let attempt = 0; attempt < 30; attempt++) {
        await wait(120);
        if (!samePatient(patient, currentPatient())) throw Error('Pasien berubah. Ulangi pengambilan.');
        number = text(patient.rm);
        if (NRM.test(number)) break;
      }
    }
    if (!NRM.test(number)) throw Error('NRM masih disensor. Buka NRM di HIS lalu ulangi.');

    const problems = await readProblems(patient, report);
    return {
      patient,
      number,
      message: problems.message,
      output: [
        [patient.name.toUpperCase(), formatAge(patient.age), number].join(' / '),
        '',
        'Daftar Masalah:',
        ...(problems.items.length ? problems.items : ['-']),
        '',
        'Tarif Simulasi INACBG: ' + tariff('Tarif Simulasi INACBG:'),
        'Tagihan RS: ' + tariff('Tagihan RS:')
      ].join('\n')
    };
  }

  function modalIsOpen(modal) {
    return modal && modal.getClientRects().length > 0 &&
      getComputedStyle(modal).visibility !== 'hidden';
  }

  async function applyPreset(values, maxAttempts = 80) {
    const opener = document.querySelector(OPENER);
    if (!opener) throw Error('Quick Find tidak ditemukan. Buka dasbor pasien.');
    const patient = currentPatient();
    if (!modalIsOpen(document.querySelector(MODAL))) opener.click();

    // HIS membuka modal sebelum daftar pilihan selesai dimuat ulang.
    for (let attempt = 0; attempt <= maxAttempts; attempt++) {
      const modal = document.querySelector(MODAL);
      if (!samePatient(patient, currentPatient())) throw Error('Pasien berubah. Pilih ulang filter.');

      if (modalIsOpen(modal)) {
        const apply = modal.querySelector('input.search_filter[value="Terapkan"]');
        const options = [...modal.querySelectorAll(FORM_OPTION)];
        const targets = values.map(value => options.filter(option => option.value === value));
        if (apply && !apply.disabled &&
            targets.every(matches => matches.length === 1 && !matches[0].disabled)) {
          const selected = new Set(targets.flat());

          // HIS membaca pilihan jenis catatan dari seluruh halaman saat Terapkan ditekan.
          for (const option of document.querySelectorAll(FORM_OPTION)) {
            option.checked = selected.has(option);
          }
          for (const option of modal.querySelectorAll('input[type="checkbox"][onclick]')) {
            if (/checkAll(?:Form|Panel|Penunjang)/i.test(option.getAttribute('onclick'))) option.checked = false;
          }
          apply.click();
          return;
        }
      }

      if (attempt < maxAttempts) await wait(100);
    }

    throw Error('Quick Find belum siap. Periksa daftar filter, lalu coba lagi.');
  }

  function resultFilterIsSelected(value) {
    const choices = [...(document.querySelector(MODAL)?.querySelectorAll(FORM_OPTION) || [])]
      .filter(option => option.checked);
    return choices.length === 1 && choices[0].value === value;
  }

  function expandLoadedLabs(results) {
    const panels = [...results.querySelectorAll(
      '[id^="div_hasil_"] > [id^="header_det_lab_"]'
    )].map(header => {
      const id = header.id.slice('header_det_lab_'.length);
      const detail = [...header.children].find(node => node.id === 'hasil_det_lab_' + id);
      const link = header.querySelector('.xlnk[onclick*="showHasilDet("]');
      return {header, detail, link};
    }).filter(({detail, link}) => detail?.querySelector('table.tbl_laporan') && link);

    const groups = new Set(panels.map(({header}) => header.parentElement));
    if ([...groups].some(group => !group.getClientRects().length)) {
      for (const link of results.querySelectorAll('.xlnk[onclick*="showHasil("]')) {
        const call = link.getAttribute('onclick').match(/^\s*showHasil\(\s*["'](\d+)["']\s*\)/);
        const group = call && document.getElementById('div_hasil_' + call[1]);
        if (groups.has(group) && !group.getClientRects().length && link.getClientRects().length) {
          link.click();
        }
      }
    }

    return panels.filter(({header, detail, link}) => {
      if (!header.getClientRects().length) return false;
      if (!detail.getClientRects().length) link.click();
      return detail.getClientRects().length > 0;
    }).length;
  }

  function expandLoadedRadiology(results) {
    const groups = new Set();
    for (const link of results.querySelectorAll('[onclick*="showHasil"]')) {
      const call = link.getAttribute('onclick').match(/^\s*showHasil\(\s*(['"])([\w-]+)\1\s*\)\s*;?\s*$/);
      if (!call || !link.getClientRects().length) continue;

      const group = document.getElementById('div_hasil_' + call[2]);
      if (!group || !results.contains(group) || group.querySelector('[id^="header_det_lab_"]')) continue;
      if (!group.getClientRects().length) link.click();
      if (group.getClientRects().length) groups.add(group);
    }
    return groups.size;
  }

  function element(tag, label, parent, className) {
    const node = document.createElement(tag);
    if (label) node.textContent = label;
    if (className) node.className = className;
    if (tag === 'button') node.type = 'button';
    parent.append(node);
    return node;
  }

  function mount() {
    const host = document.createElement('div');
    host.id = PANEL_ID;
    const root = host.attachShadow({mode: 'open'});
    element('style', [
      ':host{all:initial;position:fixed;left:8px;bottom:8px;z-index:999998;font:12px Arial,sans-serif;color:#16312b;max-width:calc(100vw - 12px)}',
      '*{box-sizing:border-box} [hidden]{display:none!important}',
      'section{width:208px;max-width:100%;max-height:calc(100vh - 12px);overflow:auto;background:#fff;border:1px solid #9dbbb3;border-radius:7px;box-shadow:0 2px 9px #0002}',
      'header{display:flex;align-items:center;gap:4px;padding:3px 5px 3px 7px;background:#e8f3ef;cursor:grab;touch-action:none;user-select:none}',
      'strong{flex:1;font-size:12px} button{font:inherit;color:inherit;cursor:pointer;border:1px solid #a7c3bb;border-radius:4px;background:#fff;padding:3px 5px;min-height:23px}',
      'button:hover{background:#e4f1ed} button:focus-visible{outline:2px solid #146957;outline-offset:-2px} button:disabled{opacity:.55;cursor:wait}',
      '.body{padding:5px;display:grid;grid-template-columns:1fr 1fr;gap:4px}',
      '.wide{grid-column:1/-1} .coding{background:#146957;color:#fff;border-color:#146957} .coding:hover{background:#0f5143}',
      '.status,.output{margin:0;padding:3px;line-height:1.35;overflow-wrap:anywhere}.output{background:#f0f6f4;white-space:pre-wrap;user-select:text}',
      ':host([data-docked]){top:auto!important;left:0!important;bottom:6px!important}',
      ':host([data-docked]) .tab{display:block} .tab{display:none;background:#146957;color:#fff;border-radius:0 5px 5px 0;min-width:27px}',
      ':host([data-docked]) section{display:none}',
      ':host([data-docked]:hover) section,:host([data-docked]:focus-within) section{display:block}',
      ':host([data-docked][data-suppress]) section{display:none}'
    ].join('\n'), root);

    const tab = element('button', '›', root, 'tab');
    tab.setAttribute('aria-label', 'Tampilkan panel Quick Find dan Koding');
    const panel = element('section', '', root);
    panel.setAttribute('aria-label', 'Quick Find dan Koding');
    const header = element('header', '', panel);
    element('strong', 'Quick Find · Koding', header);
    const minimize = element('button', '−', header);
    const hide = element('button', '‹', header);
    const body = element('div', '', panel, 'body');
    body.id = 'actions';
    minimize.setAttribute('aria-controls', body.id);
    minimize.setAttribute('aria-expanded', 'true');
    minimize.title = 'Minimalkan panel';
    hide.title = 'Sembunyikan panel';

    const lab = element('button', 'Laboratorium', body);
    const radiology = element('button', 'Radiologi', body);
    const soap = element('button', 'SOAP Dokter', body, 'wide');
    const coding = element('button', 'Ambil data koding', body, 'wide coding');
    const status = element('div', '', body, 'wide status');
    status.setAttribute('role', 'status');
    const output = element('div', '', body, 'wide output');
    output.setAttribute('role', 'status');
    status.hidden = output.hidden = true;
    document.body.append(host);

    let drag;
    let displayed;
    let positioned = false;
    const controls = [soap, lab, radiology, coding];

    function position(left, top) {
      const bounds = host.getBoundingClientRect();
      host.style.left = Math.max(0, Math.min(left, innerWidth - bounds.width)) + 'px';
      host.style.top = Math.max(0, Math.min(top, innerHeight - bounds.height)) + 'px';
      host.style.bottom = 'auto';
      positioned = true;
    }

    function clampPosition() {
      if (host.hasAttribute('data-docked') || !positioned) return;
      const bounds = host.getBoundingClientRect();
      position(bounds.left, bounds.top);
    }

    function report(message) {
      status.textContent = message;
      status.hidden = !message;
      clampPosition();
    }

    function clearOutput() {
      displayed = undefined;
      output.textContent = '';
      output.hidden = true;
    }

    function setDocked(docked) {
      host.toggleAttribute('data-docked', docked);
      hide.textContent = docked ? '↗' : '‹';
      hide.title = docked ? 'Keluarkan panel dari sudut' : 'Sembunyikan panel';
      if (docked) {
        host.style.removeProperty('left');
        host.style.removeProperty('top');
        host.style.removeProperty('bottom');
        positioned = false;
        host.setAttribute('data-suppress', '');
        root.activeElement?.blur();
      } else {
        host.removeAttribute('data-suppress');
      }
    }

    minimize.onclick = () => {
      body.hidden = !body.hidden;
      minimize.textContent = body.hidden ? '+' : '−';
      minimize.title = body.hidden ? 'Buka panel' : 'Minimalkan panel';
      minimize.setAttribute('aria-expanded', String(!body.hidden));
      clampPosition();
    };
    hide.onclick = () => setDocked(!host.hasAttribute('data-docked'));
    tab.onclick = () => {
      setDocked(false);
      hide.focus();
    };
    host.addEventListener('pointerleave', () => host.removeAttribute('data-suppress'));
    tab.addEventListener('pointerenter', () => host.removeAttribute('data-suppress'));
    tab.addEventListener('focus', () => host.removeAttribute('data-suppress'));
    host.addEventListener('pointerleave', () => {
      if (host.hasAttribute('data-docked')) root.activeElement?.blur();
    });

    header.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
      const bounds = panel.getBoundingClientRect();
      setDocked(false);
      position(bounds.left, bounds.top);
      drag = {id: event.pointerId, x: event.clientX - bounds.left, y: event.clientY - bounds.top};
      header.setPointerCapture(event.pointerId);
      header.style.cursor = 'grabbing';
      event.preventDefault();
    });
    header.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) position(event.clientX - drag.x, event.clientY - drag.y);
    });
    function stopDrag(event) {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      header.style.cursor = '';
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      header.addEventListener(event, stopDrag);
    }
    window.addEventListener('resize', clampPosition);

    async function run(action) {
      controls.forEach(button => { button.disabled = true; });
      report('');
      try {
        await action();
      } catch (error) {
        report(error.message);
      } finally {
        controls.forEach(button => { button.disabled = false; });
        clampPosition();
      }
    }

    let activeResultFilter;
    soap.onclick = () => run(async () => {
      report('Menunggu Quick Find siap…');
      await applyPreset([SOAP]);
      activeResultFilter = undefined;
      report('Preset dikirim ke Quick Find.');
    });

    function bindResultFilter(button, value, label, expand) {
      button.onclick = () => run(async () => {
        const patient = currentPatient();
        const isRepeat = activeResultFilter?.value === value &&
          samePatient(activeResultFilter.patient, patient);
        if (!isRepeat || !resultFilterIsSelected(value)) {
          report('Menunggu Quick Find siap…');
          await applyPreset([value]);
          activeResultFilter = {value, patient};
          report('Filter ' + label + ' diterapkan. Klik ' + label + ' lagi untuk membuka hasil.');
          return;
        }

        report('Menunggu hasil ' + label + '…');
        for (let attempt = 0; attempt <= 80; attempt++) {
          if (!samePatient(patient, currentPatient())) throw Error('Pasien berubah. Pilih ulang filter.');
          const results = document.getElementById('dv_content_nav');
          if (!modalIsOpen(document.querySelector(MODAL)) && results) {
            if (!resultFilterIsSelected(value)) throw Error('Filter berubah. Pilih ulang ' + label + '.');
            const count = expand(results);
            if (count) {
              report(count + ' hasil ' + label + ' terbuka.');
              return;
            }
          }
          if (attempt < 80) await wait(100);
        }
        report('Belum ada hasil ' + label + ' yang bisa dibuka di halaman ini.');
      });
    }

    bindResultFilter(lab, LAB, 'Laboratorium', expandLoadedLabs);
    bindResultFilter(radiology, RADIOLOGY, 'Radiologi', expandLoadedRadiology);
    coding.onclick = () => run(async () => {
      clearOutput();
      displayed = await readCodingData(report);
      const result = displayed;
      const patient = currentPatient();
      if (!samePatient(result.patient, patient) || text(patient.rm) !== result.number) {
        clearOutput();
        throw Error('Pasien berubah. Ulangi pengambilan.');
      }
      output.textContent = result.output;
      output.hidden = false;
      try {
        await GM.setClipboard(result.output, 'text');
        if (displayed === result) report(['Hasil disalin ke clipboard.', result.message].filter(Boolean).join(' '));
      } catch {
        if (displayed === result) report(['Salin otomatis gagal. Salin teks dari panel.', result.message].filter(Boolean).join(' '));
      }
    });

    return () => {
      if (!displayed) return;
      const patient = currentPatient();
      if (!samePatient(displayed.patient, patient) || text(patient.rm) !== displayed.number) clearOutput();
    };
  }

  let update;
  let lastMountError;
  function syncPanel() {
    if (!document.getElementById(PANEL_ID)) {
      const hasEmr = document.querySelector(PATIENT_NAME + ', ' + OPENER + ', #dv_content_nav');
      if (document.body && hasEmr) {
        try {
          update = mount();
          lastMountError = undefined;
          console.warn('[RSCM Koding 4.4] Panel berhasil dibuat');
        } catch (error) {
          const reason = error?.message || String(error);
          if (reason !== lastMountError) {
            lastMountError = reason;
            console.error('[RSCM Koding 4.4] Panel gagal dibuat:', reason);
          }
        }
      }
    }
    update?.();
  }

  new MutationObserver(syncPanel).observe(document, {
    childList: true, characterData: true, subtree: true,
    attributes: true, attributeFilter: ['id']
  });
  syncPanel();
})();

// Transfusi Darah
(() => {
    'use strict';

    const page = unsafeWindow;
    let activePanel;
    function normalize(label) {
        return String(label ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    }

    function selectize(field) {
        return field.selectize || page.jQuery?.(field).data('selectize');
    }

    function setSelect(field, value, silent = true) {
        const widget = selectize(field);
        if (widget) widget.setValue(value, silent);
        else {
            field.value = value;
            if (!silent) field.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    function matchingOptions(field, label) {
        const widget = selectize(field);
        const labelKey = widget?.settings?.labelField || 'text';
        const options = widget
            ? Object.entries(widget.options).map(([value, option]) => [value, option[labelKey]])
            : Array.from(field.options, (option) => [option.value, option.text]);
        return options.filter(([, text]) => normalize(text) === normalize(label));
    }

    const pasteLabels = new Map([
        ['diagnosis (naratif)', 'diagnosis'],
        ['hb', 'hb'],
        ['trombosit', 'platelets'],
        ['berat badan (kg)', 'weight'],
        ['nama dpjp', 'doctor'],
    ]);

    function parsePaste(text) {
        const fields = new Map();
        let key;

        for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
            const header = line.match(/^[ \t]*([^:]+):[ \t]*(.*)$/);
            const next = header && pasteLabels.get(normalize(header[1]));
            if (next) {
                if (fields.has(next)) throw new Error('Label ganda: ' + header[1].trim());
                key = next;
                fields.set(key, header[2]);
            } else if (key === 'diagnosis') {
                fields.set(key, fields.get(key) + '\n' + line);
            } else if (line.trim()) {
                throw new Error('Baris tidak dikenali: periksa label atau format teks.');
            }
        }

        function required(label, id) {
            const value = fields.get(id)?.trim();
            if (!value) throw new Error('Kolom belum ada: ' + label);
            return value;
        }

        function decimal(label, id, pattern) {
            const value = required(label, id).match(pattern)?.[1];
            const number = Number(value?.replace(',', '.'));
            if (!Number.isFinite(number) || number <= 0) throw new Error('Angka tidak valid: ' + label);
            return number;
        }

        const diagnosis = required('Diagnosis (Naratif)', 'diagnosis');
        const hb = decimal('Hb', 'hb', /^(\d+(?:[.,]\d+)?)\s*(?:g\s*\/\s*dL)?$/i);
        const weight = decimal('Berat Badan (kg)', 'weight', /^(\d+(?:[.,]\d+)?)\s*(?:kg)?$/i);
        if (weight < 1) throw new Error('Berat Badan harus minimal 1 kg sesuai validasi HIS.');
        const plateletText = required('Trombosit', 'platelets');
        const plateletMatch = plateletText.match(/^(\d+|\d{1,3}(?:[., \u00a0]\d{3})+)\s*(?:\/\s*(?:[µμu]L|mm[³3]))?$/i);
        const platelets = Number(plateletMatch?.[1].replace(/[., \u00a0]/g, ''));
        if (!Number.isSafeInteger(platelets)) throw new Error('Trombosit harus berupa jumlah absolut, misalnya 16000.');

        const doctor = required('Nama DPJP', 'doctor');
        return { diagnosis, hb, platelets, weight, doctor };
    }

    function applyPaste(form, text) {
        const data = parsePaste(text);
        const fields = [
            ['#panelitem_1548_13_46886', data.hb],
            ['#panelitem_1548_12_46887', data.platelets],
            ['#panelitem_1548_16_30404', data.weight],
            ['textarea[name="panelitem_1548_21_31492"]', data.diagnosis]
        ].map(([selector, value]) => [form.querySelector(selector), String(value)]);

        if (fields.some(([field]) => !field || field.disabled || field.readOnly)) {
            throw new Error('Ada field formulir yang tidak tersedia atau tidak dapat diedit.');
        }

        const doctor = form.querySelector('#panelitem_1548_24_31536');
        const matches = doctor && !doctor.disabled ? matchingOptions(doctor, data.doctor) : [];
        if (matches.length !== 1) {
            throw new Error('Nama DPJP belum cocok secara unik. Samakan dengan nama lengkap di dropdown HIS.');
        }

        const [doctorValue] = matches[0];
        if (doctor.value !== doctorValue) {
            setSelect(doctor, doctorValue, false);
            if (doctor.value !== doctorValue) throw new Error('Dropdown HIS gagal memilih DPJP.');
        }

        for (const [field, value] of fields) field.value = value;
        for (const [field] of fields) {
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    function makeFloatingPanel() {
        const panel = document.createElement('aside');
        const expandedWidth = 'min(390px, calc(100vw - 24px))';
        panel.style.cssText = [
            'position:fixed', 'left:12px', 'bottom:12px', 'z-index:2147483000',
            'width:' + expandedWidth, 'max-height:calc(100vh - 24px)',
            'box-sizing:border-box', 'display:flex', 'flex-direction:column',
            'background:#fff', 'color:#172554', 'border:1px solid #1d4ed8',
            'border-radius:8px', 'box-shadow:0 3px 14px #0003', 'font:14px system-ui'
        ].join(';');

        const header = document.createElement('div');
        header.style.cssText = 'padding:8px 10px;background:#1e40af;color:#fff;cursor:move;touch-action:none;display:flex;justify-content:space-between;align-items:center;border-radius:7px 7px 0 0;';
        const title = document.createElement('strong');
        title.textContent = 'Prefill Transfusi';

        const controls = document.createElement('div');
        controls.style.cssText = 'display:flex;gap:6px;';
        const minimize = document.createElement('button');
        minimize.type = 'button';
        minimize.title = 'Minimalkan panel';
        minimize.setAttribute('aria-label', 'Minimalkan panel');

        const hide = document.createElement('button');
        hide.type = 'button';
        hide.textContent = 'Sembunyikan';
        controls.append(minimize, hide);
        header.append(title, controls);

        const body = document.createElement('div');
        body.style.cssText = 'padding:10px;overflow:auto;';
        const dock = document.createElement('button');
        dock.type = 'button';
        dock.textContent = 'Prefill Transfusi';
        dock.title = 'Arahkan kursor untuk melihat. Klik agar panel tetap terbuka.';
        dock.style.cssText = 'padding:5px 9px;align-self:flex-start;background:#1e40af;color:#fff;border:0;border-radius:6px;cursor:pointer;font:inherit;';
        panel.append(header, body, dock);

        let minimized = false;
        let docked = false;
        let preview = false;
        let pointerInside = false;
        let placement;
        let drag;

        function render() {
            const visible = !docked || preview;
            header.style.display = visible ? 'flex' : 'none';
            body.style.display = visible && !minimized ? '' : 'none';
            dock.style.display = docked ? 'inline-flex' : 'none';
            panel.style.width = visible ? expandedWidth : 'max-content';
            header.style.cursor = docked ? 'default' : 'move';

            minimize.textContent = minimized ? '+' : '-';
            const label = minimized ? 'Buka isi panel' : 'Minimalkan panel';
            minimize.title = label;
            minimize.setAttribute('aria-label', label);
            minimize.setAttribute('aria-expanded', String(!minimized));
            dock.setAttribute('aria-expanded', String(docked && preview));
        }

        function position(left, top) {
            const bounds = panel.getBoundingClientRect();
            panel.style.left = Math.max(0, Math.min(left, window.innerWidth - bounds.width)) + 'px';
            panel.style.top = Math.max(0, Math.min(top, window.innerHeight - bounds.height)) + 'px';
            panel.style.bottom = 'auto';
        }

        minimize.addEventListener('click', () => {
            minimized = !minimized;
            render();
            if (!docked && panel.style.top) {
                const bounds = panel.getBoundingClientRect();
                position(bounds.left, bounds.top);
            }
        });

        hide.addEventListener('click', () => {
            if (!docked) {
                placement = { left: panel.style.left, top: panel.style.top, bottom: panel.style.bottom };
            }
            docked = true;
            preview = false;
            pointerInside = false;
            drag = undefined;
            panel.style.left = '0';
            panel.style.bottom = '0';
            panel.style.top = 'auto';
            render();
        });

        panel.addEventListener('pointerenter', (event) => {
            if (event.pointerType === 'touch') return;
            pointerInside = true;
            if (!docked) return;
            preview = true;
            render();
        });

        panel.addEventListener('pointerleave', () => {
            pointerInside = false;
            if (!docked || panel.contains(document.activeElement)) return;
            preview = false;
            render();
        });

        dock.addEventListener('focus', () => {
            if (!docked) return;
            preview = true;
            render();
        });

        panel.addEventListener('focusout', (event) => {
            if (!docked || pointerInside || panel.contains(event.relatedTarget)) return;
            preview = false;
            render();
        });

        dock.addEventListener('click', () => {
            docked = false;
            preview = false;
            Object.assign(panel.style, placement);
            render();
            if (placement.top && placement.top !== 'auto') {
                const bounds = panel.getBoundingClientRect();
                position(bounds.left, bounds.top);
            }
            minimize.focus({ preventScroll: true });
        });

        header.addEventListener('pointerdown', (event) => {
            if (docked || event.button !== 0 || event.target.closest('button')) return;
            const bounds = panel.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX - bounds.left, y: event.clientY - bounds.top };
            header.setPointerCapture(event.pointerId);
        });
        header.addEventListener('pointermove', (event) => {
            if (drag?.id === event.pointerId) position(event.clientX - drag.x, event.clientY - drag.y);
        });
        header.addEventListener('lostpointercapture', () => { drag = undefined; });

        document.body.append(panel);
        render();
        return { panel, body };
    }

    function addPanel(form, anchor) {
        const { panel, body } = makeFloatingPanel();
        const paste = document.createElement('textarea');
        paste.rows = 9;
        paste.placeholder = 'Diagnosis (Naratif):\n- .\n\nHb: .\nTrombosit: .\nBerat Badan (kg): .\nNama DPJP: .';
        paste.setAttribute('aria-label', 'Tempel data formulir transfusi');
        paste.style.cssText = 'display:block;width:100%;box-sizing:border-box;resize:vertical;margin-bottom:8px;';
        paste.spellcheck = false;
        const apply = document.createElement('button');
        apply.type = 'button';
        apply.textContent = 'Terapkan';
        const applyStatus = document.createElement('p');
        applyStatus.setAttribute('role', 'status');
        body.append(paste, apply, applyStatus);
        apply.addEventListener('click', () => {
            try {
                if (!anchor.isConnected || form.querySelector('#divContentItem_46876') !== anchor || page.HIS_CTX_CHANGED) {
                    throw new Error('Formulir aktif berubah. Buka formulir pasien yang benar sebelum menerapkan data.');
                }
                applyPaste(form, paste.value);
                applyStatus.textContent = 'Isian diterapkan. Tinjau dan lengkapi formulir di HIS.';
            } catch (error) {
                applyStatus.textContent = error.message;
            }
        });
        return panel;
    }

    function refresh() {
        if (document.hidden) return;
        const form = document.querySelector('#dv_newOrder');
        const anchor = form?.querySelector('#divContentItem_46876');
        const region = form?.querySelector('#panelitem_1548_29_0');
        if (activePanel && activePanel.anchor !== anchor) {
            activePanel.element.remove();
            activePanel = undefined;
        }
        if (!anchor || !region || page.HIS_CTX_CHANGED) return;

        if (!activePanel) activePanel = { anchor, element: addPanel(form, anchor) };
    }
    window.setInterval(refresh, 500);
    refresh();
})();

// Dukungan opsional melalui gambar QRIS statis Merchant BCA.
(() => {
    'use strict';

    const qrisImage = ''; // Gambar resmi dari Merchant BCA, disimpan sebagai data URL.
    if (!qrisImage) return;

    const seenKey = 'rscm-support-home-prompt-shown';
    const isHome = !location.search && /^\/his\/(?:index\.php)?$/.test(location.pathname);

    let dialog;
    function openSupport() {
        if (dialog?.open) {
            dialog.focus();
            return;
        }

        dialog = document.createElement('dialog');
        dialog.setAttribute('aria-label', 'Dukung pengembang');
        dialog.tabIndex = -1;
        dialog.style.cssText = 'position:fixed;inset:auto 16px 16px auto;margin:0;z-index:2147483647;max-width:min(350px,calc(100vw - 32px));padding:18px;border:1px solid #a8b3c0;border-radius:12px;box-shadow:0 4px 20px #12203435;font:16px system-ui;color:#142837;background:white';
        const message = document.createElement('p');
        message.textContent = 'Mau mendukung pengembangan skrip ini?';
        message.setAttribute('role', 'status');
        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;gap:12px;align-items:center;flex-wrap:wrap';
        const yes = document.createElement('button');
        yes.type = 'button';
        yes.textContent = 'Ya';
        const no = document.createElement('button');
        no.type = 'button';
        no.textContent = 'Tidak';
        actions.append(yes, no);
        dialog.append(message, actions);

        let timer;
        dialog.addEventListener('close', () => {
            clearTimeout(timer);
            dialog.remove();
            dialog = undefined;
        }, { once: true });

        no.addEventListener('click', () => {
            yes.disabled = no.disabled = true;
            message.textContent = 'Terima kasih. Jendela ini akan tertutup otomatis.';
            timer = setTimeout(() => dialog.close(), 4000);
        });

        yes.addEventListener('click', () => {
            message.textContent = 'Pindai QRIS dengan aplikasi bank atau dompet digital Anda. Periksa nama penerima sebelum membayar.';
            const close = document.createElement('button');
            close.type = 'button';
            close.textContent = 'Tutup';
            close.addEventListener('click', () => dialog.close());
            actions.replaceChildren(close);

            const image = document.createElement('img');
            image.src = qrisImage;
            image.alt = 'Kode QRIS BCA untuk mendukung Gilbert Lazarus';
            image.style.cssText = 'display:block;width:min(260px,100%);height:auto;margin:12px auto';
            dialog.insertBefore(image, actions);
            close.focus();
        });

        document.body.append(dialog);
        const previouslyFocused = document.activeElement;
        dialog.show();
        if (dialog.contains(document.activeElement)) previouslyFocused?.focus();
    }

    GM_registerMenuCommand('Dukung pengembang', openSupport);
    if (isHome && !document.hidden && !document.querySelector('#patient_fullname, #dv_newOrder, input[type="password"]') && !GM_getValue(seenKey, false)) {
        openSupport();
        GM_setValue(seenKey, true);
    }
})();
