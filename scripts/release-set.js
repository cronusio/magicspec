// @ts-check
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { guardCli } = require('./cli-guard');
const { extractSection } = require('./release-notes');

guardCli('release-set', module);

// ═══════════════════════════════════════════════════════════════════════════
// RELEASE TAG CHECK
// ═══════════════════════════════════════════════════════════════════════════
//
// Checks that a release tag may publish a release, and prints `version=X.Y.Z` for the release
// job's outputs. Two moments call it:
//
//   node scripts/release-set.js v4.0.1             before the tag is made (scripts/release.js):
//                                                  the tag names the engine version, exists
//                                                  neither here nor on origin, the commit is the
//                                                  pushed tip of its branch, and the changelog
//                                                  holds the version's notes
//   node scripts/release-set.js v4.0.1 --tagged    in the release job, on the pushed tag: the
//                                                  tag names the engine version of its own
//                                                  commit, that commit is on a branch of origin,
//                                                  and the changelog of that commit holds the notes
//
// `--root <dir>` names the repository (default: this one). Exit 0 and the version line when the
// tag may go out; exit 1 and one line per broken rule otherwise.

const ROOT_DIR = path.resolve(__dirname, '..');
const VERSION_FILE = 'skills/magicspec/.version';
const TAG_SHAPE = /^v\d+\.\d+\.\d+$/;

// ───────────────────────────────────────────────────────────────────────────
// The Rules
// ───────────────────────────────────────────────────────────────────────────

/**
 * @typedef {object} ReleaseFacts
 * @property {string} tag - The tag to check.
 * @property {boolean} tagged - True in the release job, where the tag already exists.
 * @property {string | null} version - The engine version the release is made from.
 * @property {string | null} changelog - The changelog the notes are taken from.
 * @property {boolean} tagExists - Whether the tag exists in this repository.
 * @property {boolean | null} [remoteTagExists] - Whether origin holds the tag; null when origin
 *     did not answer. Read before tagging only.
 * @property {string} [branch] - The branch being released. Read before tagging only.
 * @property {string | null} [head] - The commit being released. Read before tagging only.
 * @property {string | null} [branchTip] - The tip of the branch on origin. Read before tagging only.
 * @property {boolean} [onOriginBranch] - Whether a branch of origin holds the tagged commit.
 *     Read in the release job only.
 */

/**
 * The rules of the tag's name, its version and its notes, which hold in both modes.
 *
 * @param {ReleaseFacts} facts - What the repository says about the tag.
 * @returns {string[]} One line per broken rule.
 */
function versionProblems(facts) {
    const problems = [];
    const { tag, version } = facts;
    if (!TAG_SHAPE.test(tag)) problems.push(`${tag} is not a release tag: it is exactly vX.Y.Z`);
    if (version === null) problems.push(`${VERSION_FILE} cannot be read`);
    else if (tag !== `v${version}`) {
        problems.push(`${tag} does not name the engine version ${version} (${VERSION_FILE})`);
    }
    if (facts.changelog === null) problems.push('CHANGELOG.md cannot be read');
    else if (version !== null && extractSection(facts.changelog, version) === null) {
        problems.push(`CHANGELOG.md has no notes for ${version}`);
    }
    return problems;
}

/**
 * The rules in the release job, where the tag was already pushed.
 *
 * @param {ReleaseFacts} facts - What the repository says about the tag.
 * @returns {string[]} One line per broken rule.
 */
function taggedProblems(facts) {
    const problems = [];
    if (!facts.tagExists) problems.push(`${facts.tag} does not exist`);
    if (!facts.onOriginBranch)
        problems.push(`the commit of ${facts.tag} is on no branch of origin`);
    return problems;
}

/**
 * The rules before tagging: the tag is free here and on origin, and HEAD is the pushed tip.
 *
 * @param {ReleaseFacts} facts - What the repository says about the tag.
 * @returns {string[]} One line per broken rule.
 */
function untaggedProblems(facts) {
    const problems = [];
    const { tag, branch } = facts;
    if (facts.tagExists) problems.push(`${tag} already exists here`);
    if (facts.remoteTagExists === null) problems.push('the tags of origin cannot be read');
    else if (facts.remoteTagExists) problems.push(`${tag} already exists on origin`);
    if (!branch) problems.push('HEAD is not on a branch');
    else if (!facts.branchTip) problems.push(`origin/${branch} does not exist`);
    else if (facts.head !== facts.branchTip) {
        problems.push(`the commit to tag is not the pushed tip of origin/${branch}`);
    }
    return problems;
}

/**
 * Lists every rule a release tag breaks.
 *
 * @param {ReleaseFacts} facts - What the repository says about the tag.
 * @returns {string[]} One line per broken rule; empty when the tag may go out.
 */
function checkReleaseTag(facts) {
    return [
        ...versionProblems(facts),
        ...(facts.tagged ? taggedProblems(facts) : untaggedProblems(facts)),
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// Reading the Repository
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs git in the repository.
 *
 * @param {string} root - The repository.
 * @param {string[]} args - The git arguments.
 * @returns {string | null} The trimmed output, or null when git failed.
 */
function git(root, args) {
    const result = spawnSync('git', args, {
        cwd: root,
        encoding: 'utf8',
    });
    return result.status === 0 ? result.stdout.trim() : null;
}

/**
 * @param {string} file - A file path.
 * @returns {string | null} Its content, or null when it cannot be read.
 */
function readOrNull(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    } catch {
        return null;
    }
}

/**
 * Reads the facts the rules need from a repository.
 *
 * @param {string} root - The repository.
 * @param {string} tag - The tag to check.
 * @param {boolean} tagged - True in the release job.
 * @returns {ReleaseFacts} The facts.
 */
function readFacts(root, tag, tagged) {
    const tagExists =
        git(root, [
            'rev-parse',
            '--verify',
            '--quiet',
            `refs/tags/${tag}`,
        ]) !== null;
    if (tagged) {
        const version = git(root, [
            'show',
            `${tag}:${VERSION_FILE}`,
        ]);
        const holders = git(root, [
            'branch',
            '--remotes',
            '--contains',
            `${tag}^{commit}`,
        ]);
        return {
            tag,
            tagged,
            version: version === null ? null : version.split(/\r?\n/)[0].trim(),
            changelog: git(root, [
                'show',
                `${tag}:CHANGELOG.md`,
            ]),
            tagExists,
            onOriginBranch: Boolean(holders),
        };
    }
    const version = readOrNull(path.join(root, VERSION_FILE));
    const remote = git(root, [
        'ls-remote',
        '--tags',
        'origin',
        `refs/tags/${tag}`,
    ]);
    const branch =
        git(root, [
            'branch',
            '--show-current',
        ]) || '';
    return {
        tag,
        tagged,
        version: version === null ? null : version.trim(),
        changelog: readOrNull(path.join(root, 'CHANGELOG.md')),
        tagExists,
        remoteTagExists: remote === null ? null : remote !== '',
        branch,
        head: git(root, [
            'rev-parse',
            'HEAD',
        ]),
        branchTip: branch
            ? git(root, [
                  'rev-parse',
                  '--verify',
                  '--quiet',
                  `refs/remotes/origin/${branch}`,
              ])
            : null,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Command Line
// ───────────────────────────────────────────────────────────────────────────

/**
 * Checks the tag named on the command line.
 *
 * @returns {number} The exit status.
 */
function main() {
    const argv = process.argv.slice(2);
    const at = argv.indexOf('--root');
    const root = at === -1 ? ROOT_DIR : path.resolve(argv[at + 1]);
    const tagged = argv.includes('--tagged');
    const tag = argv.filter(
        (arg, index) => at === -1 || (index !== at && index !== at + 1 && arg !== '--tagged'),
    )[0];
    if (!tag) {
        console.error('Usage: node scripts/release-set.js <tag> [--tagged] [--root <dir>]');
        return 2;
    }
    const facts = readFacts(root, tag, tagged);
    const problems = checkReleaseTag(facts);
    if (problems.length > 0) {
        for (const problem of problems) console.error(`${tag} cannot be released: ${problem}`);
        return 1;
    }
    console.log(`version=${facts.version}`);
    return 0;
}

if (require.main === module) process.exitCode = main();

module.exports = {
    checkReleaseTag,
};
