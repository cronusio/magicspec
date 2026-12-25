#!/usr/bin/env node
// @ts-check
'use strict';

const fs = require('fs');
const { writeFileSafe } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// CHANGELOG WRITER (Keep a Changelog 1.1.0)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Releases the `[Unreleased]` section of a user project's root `CHANGELOG.md`,
 * kept in Keep-a-Changelog 1.1.0 format:
 *
 *   - releaseUnreleased(path, ver, dt) → rename `[Unreleased]` to `[X.Y.Z]`
 *                                         and add a fresh empty Unreleased
 *                                         section above it.
 *
 * A file in another format is left as it is.
 */

// ───────────────────────────────────────────────────────────────────────────
// Detection
// ───────────────────────────────────────────────────────────────────────────

/**
 * A file qualifies as Keep-a-Changelog when it has a `# Changelog` h1 *and*
 * at least one `## [...] - ...` or `## [Unreleased]` section. Anything
 * else is not rotated.
 *
 * @param {string} content
 * @returns {boolean}
 */
function isKeepAChangelog(content) {
    if (!/^#\s+Changelog\b/m.test(content)) return false;
    return /^##\s+\[(?:Unreleased|\d+\.\d+\.\d+)\]/m.test(content);
}

// ───────────────────────────────────────────────────────────────────────────
// Release Unreleased → [X.Y.Z] - YYYY-MM-DD
// ───────────────────────────────────────────────────────────────────────────

/**
 * Renames the existing `## [Unreleased]` section to `## [X.Y.Z] - YYYY-MM-DD`
 * and inserts a fresh empty `## [Unreleased]` block above it.
 *
 * No-op when no Unreleased section exists. A release that would write a wrong record is refused
 * with nothing written: an Unreleased section that holds no entry, a version that already has a
 * heading and a version below the newest one released. Returns object describing the outcome.
 *
 * @param {string} filePath - Absolute path to CHANGELOG.md.
 * @param {string} version - SemVer string.
 * @param {string} date - ISO date `YYYY-MM-DD`.
 * @returns {{written: boolean, hadUnreleased: boolean, refusal?: string}}
 */
function releaseUnreleased(filePath, version, date) {
    if (!fs.existsSync(filePath))
        return {
            written: false,
            hadUnreleased: false,
        };
    const original = fs.readFileSync(filePath, 'utf8');
    if (!isKeepAChangelog(original))
        return {
            written: false,
            hadUnreleased: false,
        };

    // `[ \t]*`, not `\s*`: the latter would swallow the blank line(s) after the
    // heading, gluing the renamed version heading to its first sub-heading.
    const unreleasedRe = /^##\s+\[Unreleased\][ \t]*$/m;
    if (!unreleasedRe.test(original))
        return {
            written: false,
            hadUnreleased: false,
        };

    const refusal = releaseRefusal(original, version);
    if (refusal)
        return {
            written: false,
            hadUnreleased: true,
            refusal,
        };

    const next =
        original.replace(unreleasedRe, `## [Unreleased]\n\n## [${version}] - ${date}`).trimEnd() +
        '\n';
    if (next === original)
        return {
            written: false,
            hadUnreleased: true,
        };
    const written = writeFileSafe(filePath, next);
    return {
        written,
        hadUnreleased: true,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Release Refusals
// ───────────────────────────────────────────────────────────────────────────

/**
 * The numbers of a version, to compare two of them.
 *
 * @param {string} version - `X.Y.Z`, with an optional pre-release or build suffix.
 * @returns {number[]}
 */
function versionParts(version) {
    return version
        .split(/[-+]/)[0]
        .split('.')
        .map((n) => Number.parseInt(n, 10));
}

/**
 * Whether the first version is lower than the second.
 *
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function isLowerVersion(a, b) {
    const left = versionParts(a);
    const right = versionParts(b);
    for (let i = 0; i < 3; i++) {
        if (left[i] !== right[i]) return left[i] < right[i];
    }
    return false;
}

/**
 * Why a release of `version` must not be written, or null when it may be.
 *
 * @param {string} content - The changelog.
 * @param {string} version - The version being released.
 * @returns {string|null}
 */
function releaseRefusal(content, version) {
    const start = content.search(/^##\s+\[Unreleased\][ \t]*$/m);
    const block = content.slice(start, nextH2Index(content, start + 1));
    if (!/^[ \t]*[-*][ \t]+\S/m.test(block)) {
        return 'The [Unreleased] section holds no entry, so there is nothing to release.';
    }
    const released = [
        ...content.matchAll(/^##\s+\[(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)\]/gm),
    ].map((m) => m[1]);
    if (released.includes(version)) return `Version ${version} already has a heading.`;
    const above = released.find((v) => isLowerVersion(version, v));
    if (above) return `Version ${version} is below ${above}, which is already released.`;
    return null;
}

// ───────────────────────────────────────────────────────────────────────────
// Internal Helpers
// ───────────────────────────────────────────────────────────────────────────

/**
 * Finds the index of the next `## ` h2 heading, or end of string.
 *
 * @param {string} content
 * @param {number} from
 * @returns {number}
 */
function nextH2Index(content, from) {
    const re = /\n##\s+/g;
    re.lastIndex = from;
    const m = re.exec(content);
    return m ? m.index + 1 : content.length;
}

module.exports = {
    releaseUnreleased,
};
