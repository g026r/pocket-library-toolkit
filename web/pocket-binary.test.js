"use strict";

/**
 * Node.js test script for pocket-binary.js
 * Validates binary parsing, serialization, and error conditions against test data
 */

const fs = require('fs');
const path = require('path');

// Import the PocketBinary class from pocket-binary.js
const { PocketBinary } = require('./pocket-binary.js');

/**
 * Test loading and validating correctly formatted binary files
 */
async function test_load_and_validate() {
    console.log('Running test_load_and_validate...');
    
    const parser = new PocketBinary();
    
    try {
        const validDir = path.join(__dirname, '..', 'testdata', 'valid', 'System', 'Played Games');

        const listBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'list.bin'))).buffer;
        const playtimesBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'playtimes.bin'))).buffer;
        
        const listResult = parser.parseListBin(listBinBuffer);
        const playtimesResult = parser.parsePlaytimesBin(playtimesBinBuffer);
        
        console.log(`✅ Successfully parsed list.bin: ${listResult.entries.length} entries`);
        console.log(`✅ Successfully parsed playtimes.bin: ${playtimesResult.playtimes.length} entries`);
        
        // Validate synchronization
        const syncResult = parser.validateSynchronization(listResult.entries, playtimesResult.playtimes);
        if (syncResult.valid) {
            console.log('✅ Files are properly synchronized');
        } else {
            console.log('❌ Synchronization errors:', syncResult.errors.join(', '));
            return false;
        }
        
    } catch (error) {
        console.log('❌ Failed to load valid test files:', error.message);
        return false;
    }
    
    return true;
}

/**
 * Handle invalid headers properly
 **/
async function test_invalid_header() {
    try {
        const invalidHeaderDir = path.join(__dirname, '..', 'testdata', 'invalid_header', 'System', 'Played Games');

        const invalidListBinBuffer = Uint8Array.from(fs.readFileSync(path.join(invalidHeaderDir, 'list.bin'))).buffer;
        try {
            parser.parseListBin(invalidListBinBuffer);
            console.log('❌ Expected error for invalid list.bin header');
            return false;
        } catch (e) {
            if (e.message.includes('Invalid list.bin header')) {
                console.log('✅ Invalid list.bin header error confirmed:', e.message);
            } else {
                console.log('❌ Unexpected error message for invalid list.bin header:', e.message);
                return false;
            }
        }

        const invalidPlaytimesBinBuffer = Uint8Array.from(fs.readFileSync(path.join(invalidHeaderDir, 'playtimes.bin'))).buffer;
        try {
            parser.parsePlaytimesBin(invalidPlaytimesBinBuffer);
            console.log('❌ Expected error for invalid playtimes.bin header');
            return false;
        } catch (e) {
            if (e.message.includes('Invalid playtimes.bin header')) {
                console.log('✅ Invalid playtimes.bin header error confirmed:', e.message);
            } else {
                console.log('❌ Unexpected error message for invalid playtimes.bin header:', e.message);
                return false;
            }
        }
        
    } catch (error) {
        console.log('❌ Invalid header test failed with unexpected error:', error.message);
        return false;
    }
    
    return true;
}

/**
 * Test invalid entry count condition
 * Fails when indicated count at byte 0x4 exceeds actual file bounds / zero addresses.
 */
async function test_invalid_count() {
    console.log('Running test_invalid_count...');
    const parser = new PocketBinary();
    const invalidCountDir = path.join(__dirname, '..', 'testdata', 'invalid_count', 'System', 'Played Games');
    
    let caughtError = false;
    try {
        const listBuffer = Uint8Array.from(fs.readFileSync(path.join(invalidCountDir, 'list.bin'))).buffer;
        parser.parseListBin(listBuffer);
    } catch (e) {
        if (e.message.includes('zero address found at index')) {
           caughtError = true;
            console.log('✅ Invalid count list.bin correctly failed:', e.message);
        } else {
            console.log('❌ Unexpected error message for invalid count in list.bin:', e.message);
            caughtError = false;
        }
    }
    if (!caughtError) {
        console.log('❌ Expected invalid count list.bin to fail');
        return false;
    }

    caughtError = false;
    try {
        const playtimesBuffer = Uint8Array.from(fs.readFileSync(path.join(invalidCountDir, 'playtimes.bin'))).buffer;
        parser.parsePlaytimesBin(playtimesBuffer);
    } catch (e) {
        if (e.message.includes('buffer too small for')) {
            caughtError = true;
            console.log('✅ Invalid count playtimes.bin correctly failed:', e.message);
        } else {
            console.log('❌ Unexpected error message for invalid count in playtimes.bin:', e.message);
            caughtError = false;
        }
    }
    if (!caughtError) {
        console.log('❌ Expected invalid count playtimes.bin to fail');
        return false;
    }

    return true;
}

/**
 * Test strict read count (Test 2 requested)
 * Confirms it only reads the number of entries found at byte 0x4 regardless of file length.
 */
async function test_undercount() {
    console.log('Running test_undercount...');
    const parser = new PocketBinary();
    const mismatchDir = path.join(__dirname, '..', 'testdata', 'undercount', 'System', 'Played Games');
    
    const listBuffer = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'list.bin'))).buffer;
    const playtimesBuffer = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'playtimes.bin'))).buffer;
    
    const listResult = parser.parseListBin(listBuffer);
    const playtimesResult = parser.parsePlaytimesBin(playtimesBuffer);
    
    if (listResult.entries.length !== 4) {
        console.log(`❌ Expected 4 entries based on header count, got ${listResult.entries.length}`);
        return false;
    }
    console.log('✅ Correctly read exactly the number of entries indicated at byte 0x4 (4 entries)');
    
    return true;
}

/**
 * Test synchronization count mismatch (Test 3 requested)
 * Confirms validation fails if entry count in playtimes.bin does not match list.bin.
 */
async function test_count_mismatch() {
    console.log('Running test_count_mismatch...');
    const parser = new PocketBinary();
    const mismatchDir = path.join(__dirname, '..', 'testdata', 'mismatched_counts/', 'System', 'Played Games');
    
    const listBuffer = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'list.bin'))).buffer;
    const playtimesBuffer = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'playtimes.bin'))).buffer;
    
    const listResult = parser.parseListBin(listBuffer);
    const playtimesResult = parser.parsePlaytimesBin(playtimesBuffer);
    
    const syncResult = parser.validateSynchronization(listResult.entries, playtimesResult.playtimes);
    if (syncResult.valid) {
        console.log('❌ Expected validation to fail due to entry count mismatch between list.bin and playtimes.bin');
        return false;
    }
    console.log('✅ Synchronization validation correctly failed on entry count mismatch:', syncResult.errors[0]);
    
    return true;
}

/**
 * Test out of order synchronization validation (Test 4 requested)
 * Confirms entry ordering, signature, and system match between both files.
 */
async function test_out_of_order() {
    console.log('Running test_out_of_order...');
    const parser = new PocketBinary();
    const outOfOrderDir = path.join(__dirname, '..', 'testdata', 'out_of_order', 'System', 'Played Games');
    
    const listBuffer = Uint8Array.from(fs.readFileSync(path.join(outOfOrderDir, 'list.bin'))).buffer;
    const playtimesBuffer = Uint8Array.from(fs.readFileSync(path.join(outOfOrderDir, 'playtimes.bin'))).buffer;
    
    const listResult = parser.parseListBin(listBuffer);
    const playtimesResult = parser.parsePlaytimesBin(playtimesBuffer);
    
    const syncResult = parser.validateSynchronization(listResult.entries, playtimesResult.playtimes);
    if (syncResult.valid || !syncResult.errors.join(', ').includes('Signature or system mismatch / order mismatch between list.bin and playtimes.bin')) {
        console.log('❌ Expected validation to fail due to out-of-order or signature/system mismatch');
        return false;
     }
    console.log('✅ Validation correctly failed on out-of-order entries:', syncResult.errors[0]);
    
    return true;
}

/**
 * Test editing and sorting entries (AC.5 & AC.6)
 */
async function test_edit_and_sort() {
    console.log('Running test_edit_and_sort...');
    
    const parser = new PocketBinary();
    
    const validDir = path.join(__dirname, '..', 'testdata', 'valid', 'System', 'Played Games');

    const listBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'list.bin'))).buffer;
    const playtimesBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'playtimes.bin'))).buffer;
    
    const listResult = parser.parseListBin(listBinBuffer);
    const playtimesResult = parser.parsePlaytimesBin(playtimesBinBuffer);
    
    const entries = listResult.entries;
    for (const listEntry of entries) {
        const matchingPlaytime = playtimesResult.playtimes.find(p => p.sig === listEntry.sig);
        if (matchingPlaytime) {
            listEntry.added = matchingPlaytime.added;
            listEntry.played = matchingPlaytime.played;
            listEntry.system = matchingPlaytime.system;
        }
    }
    
    const zillionIndex = entries.length - 1;
    const zillionEntry = entries[zillionIndex];
    
    if (!zillionEntry || zillionEntry.name !== 'Zillion') {
        console.log('❌ Could not find Zillion entry for testing');
        return false;
    }
    
    const originalName = zillionEntry.name;
    zillionEntry.name = '00000000000000000000';
    
    const sortedEntries = parser.sortEntries(entries);
    const modifiedIndex = sortedEntries.findIndex(e => e.name === '00000000000000000000');
    
    if (modifiedIndex !== 0) {
        console.log(`❌ Expected modified entry to be at index 0, got ${modifiedIndex}`);
        return false;
    }
    
    const originalPosition = sortedEntries.findIndex(e => e.name === originalName);
    if (originalPosition !== -1) {
        console.log('❌ Original entry still found in sorted list by original name');
        return false;
    }
    
    return true;
}

/**
 * Test serialization roundtrip (AC.7 & AC.8)
 */
async function test_serialize_roundtrip() {
    console.log('Running test_serialize_roundtrip...');
    
    const parser = new PocketBinary();
    
    const validDir = path.join(__dirname, '..', 'testdata', 'valid', 'System', 'Played Games');

    const listBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'list.bin'))).buffer;
    const playtimesBinBuffer = Uint8Array.from(fs.readFileSync(path.join(validDir, 'playtimes.bin'))).buffer;
    
    const listResult = parser.parseListBin(listBinBuffer);
    const playtimesResult = parser.parsePlaytimesBin(playtimesBinBuffer);
    
    const entries = listResult.entries;
    for (const listEntry of entries) {
        const matchingPlaytime = playtimesResult.playtimes.find(p => p.sig === listEntry.sig);
        if (matchingPlaytime) {
            listEntry.added = matchingPlaytime.added;
            listEntry.played = matchingPlaytime.played;
            listEntry.system = matchingPlaytime.system;
        }
    }
    
    const serializedListBin = parser.serializeLibrary(entries);
    const serializedPlaytimesBin = parser.serializePlaytimes(entries);
    
    const reparsedListResult = parser.parseListBin(serializedListBin.slice(0));
    const reparsedPlaytimesResult = parser.parsePlaytimesBin(serializedPlaytimesBin.slice(0));
    
    if (entries.length !== reparsedListResult.entries.length) {
        console.log(`❌ Entry count mismatch: original ${entries.length}, reparsed ${reparsedListResult.entries.length}`);
        return false;
    }
    
    return true;
}

/**
 * Test system synonyms search filtering (e.g. "TurboGrafx 16" -> PC Engine)
 */
async function test_system_synonyms() {
    console.log('Running test_system_synonyms...');
    const parser = new PocketBinary();
    
    const entry = {
        name: '1943 Kai',
        system: 7, // PCE
        sig: 0x79cd1a3e,
        crc32: 0xfde08d6d,
        magic: 0x1b94
    };
    
    const searchTerm = 'turbografx';
    const sysName = parser.getSystemName(entry.system).toLowerCase();
    const sysFullName = parser.getSystemFullName(entry.system).toLowerCase();
    
    let systemMatch = sysName.includes(searchTerm) || sysFullName.includes(searchTerm);
    if (entry.system === 7) {
        const synonyms = ["turbografx 16", "turbografx-16", "turbografx", "tg16", "tg-16", "supergrafx"];
        if (synonyms.some(syn => syn.includes(searchTerm) || searchTerm.includes(syn))) {
            systemMatch = true;
        }
    }
    
    if (!systemMatch) {
        console.log('❌ Expected synonym search for "turbografx" to match PC Engine entry');
        return false;
    }
    console.log('✅ Synonym search successfully matched PC Engine entry using "turbografx"');
    return true;
}

/**
 * Test 1: Playtime Serialization/Deserialization & Offsets across all console systems
 */
async function test_playtime_offsets_all_systems() {
    console.log('Running test_playtime_offsets_all_systems...');
    const parser = new PocketBinary();
    
    const entries = [];
    for (let sys = 0; sys <= 8; sys++) {
        entries.push({
            name: "",
            sig: 0x1000 + sys,
            added: 1700000000 + sys,
            played: 1234 + sys * 10,
            system: sys
        });
    }
    
    const serialized = parser.serializePlaytimes(entries);
    const reparsed = parser.parsePlaytimesBin(serialized);
    
    if (reparsed.playtimes.length !== 9) {
        console.log(`❌ Expected 9 reparsed playtimes, got ${reparsed.playtimes.length}`);
        return false;
    }
    
    for (let i = 0; i < entries.length; i++) {
        if (reparsed.playtimes[i].played !== entries[i].played || reparsed.playtimes[i].system !== entries[i].system) {
            console.log(`❌ Mismatch at system ${i}: expected played=${entries[i].played}, system=${entries[i].system}; got played=${reparsed.playtimes[i].played}, system=${reparsed.playtimes[i].system}`);
            return false;
        }
    }
    
    console.log('✅ Playtime offsets and serialization across all 9 systems passed');
    return true;
}

/**
 * Test 2: Combined Filtering (Search queries and system filter badges simultaneously)
 */
async function test_combined_filtering() {
    console.log('Running test_combined_filtering...');
    const parser = new PocketBinary();
    
    const entries = [
        { name: 'Super Mario Land', system: 0, sig: 1, crc32: 1, magic: 1 },
        { name: 'Super Mario Advance', system: 2, sig: 2, crc32: 2, magic: 2 },
        { name: 'Metroid', system: 0, sig: 3, crc32: 3, magic: 3 }
    ];
    
    const selectedSystem = 'GB';
    const searchTerm = 'mario';
    
    const filtered = entries.filter(entry => {
        const sysName = parser.getSystemName(entry.system);
        if (sysName !== selectedSystem) return false;
        
        const nameMatch = entry.name.toLowerCase().includes(searchTerm);
        return nameMatch;
    });
    
    if (filtered.length !== 1 || filtered[0].name !== 'Super Mario Land') {
        console.log(`❌ Expected 1 entry ("Super Mario Land"), got ${filtered.length}`);
        return false;
    }
    
    console.log('✅ Combined system filter and search query test passed');
    return true;
}

/**
 * Test 3: Library Reloading & State Reset
 */
async function test_library_reloading() {
    console.log('Running test_library_reloading...');
    const parser = new PocketBinary();

    const validDir = path.join(__dirname, '..', 'testdata', 'valid', 'System', 'Played Games');

    const list1 = Uint8Array.from(fs.readFileSync(path.join(validDir, 'list.bin'))).buffer;
    const play1 = Uint8Array.from(fs.readFileSync(path.join(validDir, 'playtimes.bin'))).buffer;
    
    const res1List = parser.parseListBin(list1);
    const res1Play = parser.parsePlaytimesBin(play1);
    
    let listEntries = [...res1List.entries];
    let playtimesEntries = [...res1Play.playtimes];
    
    const mismatchDir = path.join(__dirname, '..', 'testdata', 'undercount', 'System', 'Played Games');
    const list2 = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'list.bin'))).buffer;
    const play2 = Uint8Array.from(fs.readFileSync(path.join(mismatchDir, 'playtimes.bin'))).buffer;
    
    const res2List = parser.parseListBin(list2);
    const res2Play = parser.parsePlaytimesBin(play2);
    
    listEntries = [...res2List.entries];
    playtimesEntries = [...res2Play.playtimes];
    
    if (listEntries.length !== 4) {
        console.log(`❌ Expected reloaded list entries length to be 4, got ${listEntries.length}`);
        return false;
    }
    
    console.log('✅ Library state reset and reload test passed');
    return true;
}

/**
 * Test fromPlayedTime error handling on invalid playtime/system values
 */
async function test_from_played_time() {
    console.log('Running test_from_played_time...');
    const parser = new PocketBinary();
    
    // Test valid systems, including the maximum playtime (0x03FFFFFF)
    for (let sys = 0; sys <= 8; sys++) {
        for (const played of [0, 100, 0x03FFFFFF]) {
            const val = played + parser.getPlayOffset(sys);
            const resolvedSys = parser.fromPlayedTime(val);
            if (resolvedSys !== sys) {
                console.log(`❌ Expected system ${sys} for played=${played}, got ${resolvedSys}`);
                return false;
            }
        }
    }

    // Max playtime values roundtrip through playtimes serialization
    const maxEntries = [];
    for (let sys = 0; sys <= 8; sys++) {
        maxEntries.push({
            name: "",
            sig: 0x2000 + sys,
            added: 0x65ea32e5 + sys,
            played: 0x03FFFFFF,
            system: sys
        });
    }
    const reparsedMax = parser.parsePlaytimesBin(parser.serializePlaytimes(maxEntries));
    for (let sys = 0; sys <= 8; sys++) {
        const entry = reparsedMax.playtimes[sys];
        if (entry.played !== 0x03FFFFFF || entry.system !== sys) {
            console.log(`❌ Max playtime roundtrip mismatch at system ${sys}: got played=${entry.played}, system=${entry.system}`);
            return false;
        }
    }
    
    // Test invalid playtime value throwing error
    let threwError = false;
    try {
        parser.fromPlayedTime(0x30000000); // Beyond Lynx range
    } catch (e) {
        threwError = true;
        console.log('✅ Invalid playtime correctly threw error:', e.message);
    }
    
    if (!threwError) {
        console.log('❌ Expected fromPlayedTime to throw error on invalid playtime/system value');
        return false;
    }
    
    return true;
}

/**
 * Test basic ASCII character set validation for game titles
 */
async function test_ascii_title_validation() {
    console.log('Running test_ascii_title_validation...');
    const asciiRegex = /^[\x20-\x7E]+$/;
    
    const validTitle = 'Super Mario Land (World) [ ! ]';
    const invalidTitle = 'Super Mario 🎮'; // contains emoji / non-ASCII
    
    if (!asciiRegex.test(validTitle)) {
        console.log('❌ Expected valid title to pass ASCII validation');
        return false;
    }
    if (asciiRegex.test(invalidTitle)) {
        console.log('❌ Expected invalid title with non-ASCII to fail ASCII validation');
        return false;
    }
    
    console.log('✅ ASCII title validation test passed');
    return true;
}

/**
 * Date Added formatting (UTC "YYYY-MM-DD HH:mm:ss")
 */
async function test_date_format() {
    console.log('Running test_date_format...');
    const parser = new PocketBinary();

    const cases = [
        [0, '1970-01-01 00:00:00'],
        [0x65ea32e5, '2024-03-07 21:34:29'], // first entry in testdata/valid playtimes.bin
        [0x80000000, '2038-01-19 03:14:08'], // beyond signed 32-bit range
        [0xFFFFFFFF, '2106-02-07 06:28:15'],
    ];

    for (const [seconds, expected] of cases) {
        const actual = parser.formatDateAdded(seconds);
        if (actual !== expected) {
            console.log(`❌ formatDateAdded(${seconds}) expected "${expected}", got "${actual}"`);
            return false;
        }
    }

    console.log('✅ Date Added formatting passed');
    return true;
}

/**
 * Date Added parsing: valid UTC inputs
 */
async function test_date_parse_valid() {
    console.log('Running test_date_parse_valid...');
    const parser = new PocketBinary();

    const cases = [
        ['2024-03-07 21:34:29', 0x65ea32e5],
        ['2024-03-07 21:34', 0x65ea32c8], // seconds default to 00 (0x65ea32e5 minus 29 s)
        ['1970-01-01 00:00:00', 0],
        ['2106-02-07 06:28:15', 0xFFFFFFFF],
        ['2024-02-29 12:00:00', Date.UTC(2024, 1, 29, 12, 0, 0) / 1000], // leap day
    ];

    for (const [text, expected] of cases) {
        const result = parser.parseDateAdded(text);
        if (!result.ok || result.seconds !== expected) {
            console.log(`❌ parseDateAdded("${text}") expected ${expected}, got ${JSON.stringify(result)}`);
            return false;
        }
    }

    console.log('✅ Valid Date Added parsing passed');
    return true;
}

/**
 * Date Added parsing: rejected inputs
 */
async function test_date_parse_reject() {
    console.log('Running test_date_parse_reject...');
    const parser = new PocketBinary();

    const invalidInputs = [
        '1969-12-31 23:59:59', // before epoch
        '2106-02-07 06:28:16', // beyond uint32 max
        '2024-02-30 00:00:00', // nonexistent date
        '2023-02-29 12:00:00', // non-leap year
        '0070-01-01 00:00:00', // four-digit year below 100 (Date.UTC maps to 1900+)
        '0099-12-31 23:59',
        '2024-03-07 24:00:00', // invalid hour
        '2024-03-07 21:60:00', // invalid minute
        '2024-03-07 21:34:60', // invalid second
        '2024-3-7 21:34',      // single-digit fields
        '2024/03/07 21:34',    // slash separators
        '2024-03-07 21:34 PM', // AM/PM
        '2024-03-07 21:34:00 extra', // trailing junk
        '2024-03-07',          // missing time
        '',                    // empty
    ];

    for (const text of invalidInputs) {
        const result = parser.parseDateAdded(text);
        if (result.ok) {
            console.log(`❌ Expected "${text}" to be rejected, got ${JSON.stringify(result)}`);
            return false;
        }
    }

    console.log('✅ Invalid Date Added inputs rejected');
    return true;
}

/**
 * Date Added roundtrip through formatting and playtimes serialization
 */
async function test_added_serialization_roundtrip() {
    console.log('Running test_added_serialization_roundtrip...');
    const parser = new PocketBinary();

    // format -> parse roundtrip for edge values
    for (const seconds of [0, 1, 0x65ea32e5, 0x80000000, 0xFFFFFFFE, 0xFFFFFFFF]) {
        const formatted = parser.formatDateAdded(seconds);
        const parsed = parser.parseDateAdded(formatted);
        if (!parsed.ok || parsed.seconds !== seconds) {
            console.log(`❌ Roundtrip failed for ${seconds} via "${formatted}": ${JSON.stringify(parsed)}`);
            return false;
        }
    }

    // serialize edited added values and verify they are written as uint32 LE
    const entries = [
        { name: 'A', sig: 1, added: 0, played: 1, system: 0 },
        { name: 'B', sig: 2, added: 0x80000000, played: 2, system: 0 },
        { name: 'C', sig: 3, added: 0xFFFFFFFF, played: 3, system: 0 },
    ];
    const serialized = parser.serializePlaytimes(entries);
    const reparsed = parser.parsePlaytimesBin(serialized);
    for (let i = 0; i < entries.length; i++) {
        if (reparsed.playtimes[i].added !== entries[i].added) {
            console.log(`❌ Serialized added mismatch at index ${i}: expected ${entries[i].added}, got ${reparsed.playtimes[i].added}`);
            return false;
        }
    }

    console.log('✅ Date Added formatting/parse and serialization roundtrip passed');
    return true;
}

/**
 * Run all tests
 */
async function runTests() {
    console.log('=== Pocket Binary Tests ===\n');
    
    const tests = [
        { name: 'test_load_and_validate', func: test_load_and_validate },
        { name: 'test_invalid_count', func: test_invalid_count },
        { name: 'test_undercount', func: test_undercount },
        { name: 'test_count_mismatch', func: test_count_mismatch },
        { name: 'test_out_of_order', func: test_out_of_order },
        { name: 'test_edit_and_sort', func: test_edit_and_sort },
        { name: 'test_serialize_roundtrip', func: test_serialize_roundtrip },
        { name: 'test_system_synonyms', func: test_system_synonyms },
        { name: 'test_playtime_offsets_all_systems', func: test_playtime_offsets_all_systems },
        { name: 'test_combined_filtering', func: test_combined_filtering },
        { name: 'test_library_reloading', func: test_library_reloading },
        { name: 'test_from_played_time', func: test_from_played_time },
        { name: 'test_ascii_title_validation', func: test_ascii_title_validation },
        { name: 'test_date_format', func: test_date_format },
        { name: 'test_date_parse_valid', func: test_date_parse_valid },
        { name: 'test_date_parse_reject', func: test_date_parse_reject },
        { name: 'test_added_serialization_roundtrip', func: test_added_serialization_roundtrip },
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
