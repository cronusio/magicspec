// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');
const { guardCli } = require('./cli-guard');

guardCli('release-notes', module);

// ═══════════════════════════════════════════════════════════════════════════
// RELEASE NOTES (the changelog section of one version)
// ═══════════════════════════════════════════════════════════════════════════
//
// A release is published with the notes of its version and nothing else: the section
// `## [{version}]` of CHANGELOG.md, without its heading, up to the next `## [` heading. A version
// the changelog does not hold, or holds with an empty section, has no notes, and the release
// stops before it is published.
//
//   node scripts/release-notes.js <version> [--changelog <file>]

const ROOT_DIR = path.resolve(__dirname, '..');

// ───────────────────────────────────────────────────────────────────────────
// Extraction
// ───────────────────────────────────────────────────────────────────────────

/**
 * Returns the section of one version of a changelog.
 *
 * @param {string} changelog - The changelog text.
 * @param {string} version - The version, with or without a leading `v`.
 * @returns {string | null} The section's lines without its heading and without the blank lines
 *     around them, or null when the changelog has no such section or it is empty.
 */
function extractSection(changelog, version) {
    const heading = `## [${version.replace(/^v/, '')}]`;
    const lines = changelog.split(/\r?\n/);
    const start = lines.findIndex((line) => line === heading || line.startsWith(`${heading} `));
    if (start === -1) return null;
    const body = [];
    for (const line of lines.slice(start + 1)) {
        // The next version's heading, or the link definitions at the end of the file.
        if (line.startsWith('## [') || /^\[[^\]]+\]: /.test(line)) break;
        body.push(line);
    }
    while (body.length > 0 && body[0].trim() === '') body.shift();
    while (body.length > 0 && body[body.length - 1].trim() === '') body.pop();
    return body.length > 0 ? body.join('\n') : null;
}

// ───────────────────────────────────────────────────────────────────────────
// Command Line
// ───────────────────────────────────────────────────────────────────────────

/**
 * Prints the notes of the version named on the command line.
 *
 * @returns {number} The exit status: 0 with the notes printed, 1 when there are none.
 */
function main() {
    const argv = process.argv.slice(2);
    const at = argv.indexOf('--changelog');
    const file = at === -1 ? path.join(ROOT_DIR, 'CHANGELOG.md') : path.resolve(argv[at + 1]);
    const version = argv.filter(
        (_arg, index) => at === -1 || (index !== at && index !== at + 1),
    )[0];
    if (!version) {
        console.error('Usage: node scripts/release-notes.js <version> [--changelog <file>]');
        return 2;
    }
    if (!fs.existsSync(file)) {
        console.error(`${path.basename(file)} is missing: the release has no notes.`);
        return 1;
    }
    const notes = extractSection(fs.readFileSync(file, 'utf8'), version);
    if (notes === null) {
        console.error(
            `${path.basename(file)} has no notes for ${version}: add a '## [${version.replace(/^v/, '')}] - YYYY-MM-DD' section.`,
        );
        return 1;
    }
    process.stdout.write(`${notes}\n`);
    return 0;
}

if (require.main === module) process.exitCode = main();

module.exports = {
    extractSection,
};
