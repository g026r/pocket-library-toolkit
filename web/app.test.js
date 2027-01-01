"use strict";

/**
 * Node.js test script for app.js (Date Added UI wiring).
 * Uses a minimal dependency-free DOM stub so the PocketLibraryApp logic can be
 * exercised under Node against the sample files in testdata/valid.
 */

const fs = require('fs');
const path = require('path');

const { PocketBinary } = require('./pocket-binary.js');
const { PocketThumbnail } = require('./pocket-thumbnail.js');

const validDir = path.join(__dirname, '..', 'testdata', 'valid', 'System', 'Played Games');
const listBinBuffer = () => Uint8Array.from(fs.readFileSync(path.join(validDir, 'list.bin'))).buffer;
const playtimesBinBuffer = () => Uint8Array.from(fs.readFileSync(path.join(validDir, 'playtimes.bin'))).buffer;

/**
 * Minimal DOM element stub covering what PocketLibraryApp touches.
 */
class FakeElement {
    constructor(tag = 'div', id = '') {
        this.tagName = String(tag).toUpperCase();
        this.id = id;
        this.value = '';
        this.textContent = '';
        this.innerHTML = '';
        this.title = '';
        this.className = '';
        this.style = {};
        this.children = [];
        this.handlers = {};
        const classSet = new Set();
        this.classList = {
            add: (name) => classSet.add(name),
            remove: (name) => classSet.delete(name),
            contains: (name) => classSet.has(name),
            list: () => Array.from(classSet),
        };
        this.onclick = null;
    }

    addEventListener(type, handler) {
        if (!this.handlers[type]) this.handlers[type] = [];
        this.handlers[type].push(handler);
    }

    fireEvent(type, event = {}) {
        for (const handler of this.handlers[type] || []) {
            handler(event);
        }
    }

    appendChild(child) {
        this.children.push(child);
        return child;
    }

    focus() {}
    select() {}
}

/**
 * Minimal document stub. getElementById returns a memoized FakeElement per id.
 */
class FakeDocument {
    constructor() {
        this.elements = new Map();
        this.handlers = {};
    }

    addEventListener(type, handler) {
        if (!this.handlers[type]) this.handlers[type] = [];
        this.handlers[type].push(handler);
    }

    getElementById(id) {
        if (!this.elements.has(id)) {
            this.elements.set(id, new FakeElement('input', id));
        }
        return this.elements.get(id);
    }

    createElement(tag) {
        return new FakeElement(tag);
    }
}

/**
 * Load PocketLibraryApp with the DOM and globals it expects.
 */
function loadApp() {
    global.document = new FakeDocument();
    global.PocketBinary = PocketBinary;
    global.PocketThumbnail = PocketThumbnail;
    global.window = {};
    const { PocketLibraryApp } = require('./app.js');
    return new PocketLibraryApp();
}

/**
 * Populate the app with real testdata list.bin + playtimes.bin entries.
 */
function loadValidEntries(app) {
    const parser = app.binaryParser;
    app.listEntries = parser.parseListBin(listBinBuffer()).entries;
    app.playtimesEntries = parser.parsePlaytimesBin(playtimesBinBuffer()).playtimes;
    app.matchPlaytimesToEntries();
    return app.listEntries;
}

/**
 * AC.1: createEntryRow renders a Date Added cell formatted as UTC YYYY-MM-DD HH:mm:ss.
 */
async function test_table_date_column() {
    console.log('Running test_table_date_column...');
    const app = loadApp();
    const entries = loadValidEntries(app);

    // Pick the entry whose date was decoded from testdata/valid (2024-03-07 21:34:29 UTC)
    const entry = entries.find(e => e.added === 0x65ea32e5) || entries[0];
    const expected = app.binaryParser.formatDateAdded(entry.added);

    const row = app.createEntryRow(entry);
    const dateCells = row.children.filter(c => c.tagName === 'TD' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(c.textContent));
    if (dateCells.length !== 1 || dateCells[0].textContent !== expected) {
        console.log(`❌ Expected one Date Added cell "${expected}", got ${JSON.stringify(dateCells.map(c => c.textContent))}`);
        return false;
    }

    // Signature column is hidden; Date Added sits between Playtime and Action
    const headers = ['Game (thumb)', 'Game (name)', 'System', 'CRC32', 'Playtime', 'Date Added', 'Action'];
    if (row.children.length !== headers.length) {
        console.log(`❌ Expected ${headers.length} cells, got ${row.children.length}`);
        return false;
    }
    const dateIndex = row.children.findIndex(c => c === dateCells[0]);
    if (dateIndex !== 5) {
        console.log(`❌ Expected Date Added cell at index 5, got ${dateIndex}`);
        return false;
    }
    const sigLikeCells = row.children.filter(c => c.tagName === 'TD' && /^0x[0-9a-f]{8}$/.test(c.textContent));
    // Only the CRC32 cell should remain in the 0xXXXXXXXX format
    if (sigLikeCells.length !== 1) {
        console.log(`❌ Expected only the CRC32 cell in hex format, found ${sigLikeCells.length}`);
        return false;
    }

    console.log('✅ Table Date Added column rendered in UTC format');
    return true;
}

/**
 * AC.2: openEditModal prefills Date Added (UTC) for the selected entry.
 */
async function test_modal_prefills_date() {
    console.log('Running test_modal_prefills_date...');
    const app = loadApp();
    loadValidEntries(app);

    const entry = { name: 'Test Game', system: 0, sig: 1, crc32: 2, magic: 3, added: 0x65ea32e5, played: 10, modified: false };
    app.openEditModal(entry);

    const expected = app.binaryParser.formatDateAdded(0x65ea32e5);
    if (app.ui.editDateAdded.value !== expected) {
        console.log(`❌ Expected modal date "${expected}", got "${app.ui.editDateAdded.value}"`);
        return false;
    }
    if (app.ui.editDateAdded.classList.contains('error-input')) {
        console.log('❌ New error-input class set on modal open');
        return false;
    }
    if (app.selectedEntry !== entry) {
        console.log('❌ selectedEntry was not set by openEditModal');
        return false;
    }

    console.log('✅ Edit modal prefilled with UTC date');
    return true;
}

/**
 * AC.3/AC.5: saving a valid date updates entry.added, marks modified, re-renders,
 * and the exported playtimes.bin contains the new timestamp.
 */
async function test_save_valid_date() {
    console.log('Running test_save_valid_date...');
    const app = loadApp();
    const entries = loadValidEntries(app);

    for (const [input, expectedSeconds] of [
        ['2024-03-07 21:34:29', 0x65ea32e5],
        ['2024-03-07 21:34', 0x65ea32c8],
        ['1970-01-01 00:00:00', 0],
    ]) {
        const entry = entries[0];
        entry.played = 87;
        entry.name = '1943 Kai';
        app.openEditModal(entry);
        app.ui.editGameName.value = '1943 Kai';
        app.ui.editPlaytime.value = String(entry.played);
        app.ui.editDateAdded.value = input;
        app.saveEntryEdit();

        if (entry.added !== expectedSeconds) {
            console.log(`❌ Saving "${input}" expected added ${expectedSeconds}, got ${entry.added}`);
            return false;
        }
        if (entry.modified !== true) {
            console.log('❌ Entry was not marked modified after valid save');
            return false;
        }
        if (app.selectedEntry !== null) {
            console.log('❌ Modal was not closed after valid save');
            return false;
        }

        // Serialize playtimes and confirm the new timestamp roundtrips
        const serialized = app.binaryParser.serializePlaytimes(app.listEntries);
        const reparsed = app.binaryParser.parsePlaytimesBin(serialized);
        const match = reparsed.playtimes.find(p => p.sig === entry.sig);
        if (!match || match.added !== expectedSeconds) {
            console.log(`❌ Exported playtimes.bin did not contain added ${expectedSeconds} for sig ${entry.sig}`);
            return false;
        }
    }

    // Re-render path after save: row shows the updated date cell
    const entry = entries[0];
    app.ui.editDateAdded.value = '2030-01-02 03:04:05';
    app.openEditModal(entry);
    app.ui.editGameName.value = entry.name;
    app.ui.editPlaytime.value = String(entry.played);
    app.ui.editDateAdded.value = '2030-01-02 03:04:05';
    app.saveEntryEdit();
    const row = app.createEntryRow(entry);
    const cell = row.children.find(c => c.tagName === 'TD' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(c.textContent));
    if (!cell || cell.textContent !== '2030-01-02 03:04:05') {
        console.log(`❌ Re-rendered row cell expected "2030-01-02 03:04:05", got ${cell && cell.textContent}`);
        return false;
    }

    console.log('✅ Valid date save updated entry, marked modified, and serialized');
    return true;
}

/**
 * AC.4/AC.6: invalid dates leave the entry untouched, keep the modal open,
 * and show validation feedback.
 */
async function test_save_invalid_date_rejected() {
    console.log('Running test_save_invalid_date_rejected...');
    const app = loadApp();
    const entries = loadValidEntries(app);

    const invalidInputs = [
        '1969-12-31 23:59:59',
        '2106-02-07 06:28:16',
        'not a date',
        '2024-02-30 12:00:00',
        '',
    ];

    for (const input of invalidInputs) {
        const entry = entries[0];
        const originalAdded = entry.added;
        const originalName = entry.name;
        const originalPlayed = entry.played;
        entry.modified = false;

        app.openEditModal(entry);
        app.ui.editGameName.value = originalName;
        app.ui.editPlaytime.value = String(originalPlayed);
        app.ui.editDateAdded.value = input;
        app.saveEntryEdit();

        if (entry.added !== originalAdded) {
            console.log(`❌ Invalid "${input}" mutated entry.added (${originalAdded} -> ${entry.added})`);
            return false;
        }
        if (entry.modified !== false) {
            console.log(`❌ Invalid "${input}" marked entry as modified`);
            return false;
        }
        if (app.selectedEntry !== entry) {
            console.log(`❌ Invalid "${input}" closed the modal (selectedEntry cleared)`);
            return false;
        }
        if (!app.ui.editDateAdded.classList.contains('error-input')) {
            console.log(`❌ Invalid "${input}" did not add error-input class`);
            return false;
        }
    }

    // Input listener toggles error-input as the user types
    app.ui.editDateAdded.value = 'bad';
    app.ui.editDateAdded.fireEvent('input');
    if (!app.ui.editDateAdded.classList.contains('error-input')) {
        console.log('❌ input listener did not set error-input for invalid value');
        return false;
    }
    app.ui.editDateAdded.value = '2024-03-07 21:34:29';
    app.ui.editDateAdded.fireEvent('input');
    if (app.ui.editDateAdded.classList.contains('error-input')) {
        console.log('❌ input listener did not clear error-input for valid value');
        return false;
    }

    console.log('✅ Invalid dates rejected without mutating entry');
    return true;
}

/**
 * Run all tests
 */
async function runTests() {
    console.log('=== Pocket Web App Tests ===\n');

    const tests = [
        { name: 'test_table_date_column', func: test_table_date_column },
        { name: 'test_modal_prefills_date', func: test_modal_prefills_date },
        { name: 'test_save_valid_date', func: test_save_valid_date },
        { name: 'test_save_invalid_date_rejected', func: test_save_invalid_date_rejected },
    ];

    let passed = 0;
    let failed = 0;

    for (const test of tests) {
        console.log(`\n--- Running ${test.name} ---`);
        try {
            const result = await test.func();
            if (result) {
                console.log(`✅ ${test.name} PASSED`);
                passed++;
            } else {
                console.log(`❌ ${test.name} FAILED`);
                failed++;
            }
        } catch (error) {
            console.log(`❌ ${test.name} ERROR: ${error.message}`);
            console.log(error.stack);
            failed++;
        }
    }

    console.log('\n=== Test Summary ===');
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);

    if (failed === 0) {
        console.log('\n🎉 All tests passed!');
        return true;
    } else {
        console.log('\n❌ Some tests failed');
        return false;
    }
}

if (require.main === module) {
    runTests()
        .then(success => {
            process.exit(success ? 0 : 1);
        })
        .catch(error => {
            console.error('Test runner error:', error);
            process.exit(1);
        });
}

module.exports = { runTests };
