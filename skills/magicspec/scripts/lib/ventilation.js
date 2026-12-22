// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    BUILD_NOISE_DIRS,
    ENGINE_COPY_DIRS,
    STATE_DIR_NAME,
    compilePathEntry,
    compilePathSet,
    graphPaths,
    isSkippedDir,
    loadGitignore,
    normalizePath,
    walkFiles,
} = require('../utils');
const { stripQuoted } = require('./scan-hygiene');

// ═══════════════════════════════════════════════════════════════════════════
// VENTILATION (the checks of the audit that need no judgement)
// ═══════════════════════════════════════════════════════════════════════════
//
// One exported function per code of the audit's Mode C that a reading of files decides. Each
// takes the context of the run and returns its findings; none writes anything.

/**
 * @typedef {{ code: string, file: string, line: number, detail: string }} Finding
 * @typedef {{ root: string, engine: string, engineRepo: boolean }} Ventilation - The project
 *   root, the engine folder (both absolute) and whether this is the engine's own repository.
 */

/** File extensions that end a dotted word: a file name, never a setting. */
const FILE_EXTENSION = /\.(json|md|js|cjs|mjs|ts|yml|yaml|toml|txt|html|lock|sh|py)$/;

/** Most non-empty lines a rule body holds before it is bloated. */
const RULE_LINES = 10;

/** The text files the containment scans read. */
const TEXT_FILE =
    /\.(md|js|cjs|mjs|ts|tsx|jsx|py|go|rs|java|kt|rb|php|cs|sh|json|ya?ml|toml|html|css|txt)$/;

/** The state folder's name as a pattern: its leading full stop is literal. */
const STATE_PATTERN = STATE_DIR_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The harness folder of the engine's own repository: its cases build document sets and name the
 * records they check, so the containment scans leave it out there.
 */
const ENGINE_HARNESS_DIR = 'tests';

/** Most tokens a judgement line quotes; the rest are counted. */
const QUOTED_TOKENS = 3;

/** The build, packaging and pipeline files the scaffold check reads, by their project path. */
const SCAFFOLD_FILE =
    /^(package\.json|Makefile|makefile|GNUmakefile|justfile|Taskfile\.ya?ml|pyproject\.toml|Cargo\.toml|build\.gradle(\.kts)?|MANIFEST\.in|Dockerfile|\.gitlab-ci\.yml|Jenkinsfile|\.github\/workflows\/[^/]+\.ya?ml)$/;

// ───────────────────────────────────────────────────────────────────────────
// Reading
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} file - Absolute path.
 * @returns {string} Its text, or `''` when it cannot be read.
 */
function readText(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    } catch {
        return '';
    }
}

/**
 * @param {Ventilation} at
 * @param {string} abs
 * @returns {string} The path relative to the project root, with forward slashes.
 */
function rel(at, abs) {
    return normalizePath(path.relative(at.root, abs));
}

/**
 * @param {Ventilation} at
 * @returns {{ workspaces: Record<string, { scope?: unknown }> }} The registry of workspaces, or
 *   none registered when it cannot be read.
 */
function registryOf(at) {
    try {
        const data = JSON.parse(readText(path.join(at.root, STATE_DIR_NAME, 'workspace.json')));
        return {
            workspaces: data && typeof data.workspaces === 'object' ? data.workspaces : {},
        };
    } catch {
        return {
            workspaces: {},
        };
    }
}

/**
 * @param {unknown} scope
 * @returns {string[]} The scope entries of a registry entry, blank ones dropped, without a
 *   trailing slash.
 */
function scopeOf(scope) {
    return Array.isArray(scope)
        ? scope
              .filter((s) => typeof s === 'string' && s.trim() !== '')
              .map((s) => s.replace(/\/+$/, '') || '.')
        : [];
}

/**
 * The Markdown files under a folder, the noise floor and the ignored ones skipped.
 *
 * @param {Ventilation} at
 * @param {string} dir - Absolute folder.
 * @param {(relPath: string) => boolean} [skip] - A folder or file left out, by its project path.
 * @returns {string[]}
 */
function markdownUnder(at, dir, skip = () => false) {
    const ignored = loadGitignore(at.root);
    return walkFiles(dir, {
        skipDir: (entry, abs) => {
            const r = rel(at, abs);
            return isSkippedDir(BUILD_NOISE_DIRS, entry.name, r) || ignored(r) || skip(r);
        },
        takeFile: (entry, abs) => entry.name.endsWith('.md') && !skip(rel(at, abs)),
    });
}

/**
 * The commands of the router's table, with the line of each row.
 *
 * @param {Ventilation} at
 * @returns {Map<string, number>} Command name → line of `SKILL.md`; an alias maps to its row.
 */
function routerCommands(at) {
    /** @type {Map<string, number>} */
    const commands = new Map();
    readText(path.join(at.engine, 'SKILL.md'))
        .split(/\r?\n/)
        .forEach((line, i) => {
            const cell = line.match(/^\| (`[a-z][a-z-]*`[^|]*)\|/);
            if (!cell) return;
            for (const [, name] of cell[1].matchAll(/`([a-z][a-z-]*)`/g)) commands.set(name, i + 1);
        });
    return commands;
}

/**
 * The lines of a text with their numbers, for a scan that reports a place.
 *
 * @param {string} text
 * @returns {[string, number][]}
 */
function numbered(text) {
    return text.split(/\r?\n/).map((line, i) => [
        line,
        i + 1,
    ]);
}

/**
 * The shipped text a mention check reads: the engine folder, `docs/` and `README.md`.
 *
 * @param {Ventilation} at
 * @returns {string[]} Absolute paths.
 */
function shippedText(at) {
    const readme = path.join(at.root, 'README.md');
    return [
        ...markdownUnder(at, at.engine),
        ...markdownUnder(at, path.join(at.root, 'docs')),
        ...(fs.existsSync(readme)
            ? [
                  readme,
              ]
            : []),
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// The Engine Surface
// ───────────────────────────────────────────────────────────────────────────

/**
 * A row of the router's table with no body, and a body with no row.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function routerDrift(at) {
    const commands = routerCommands(at);
    const workflows = path.join(at.engine, 'workflows');
    const bodies = new Set(
        fs.existsSync(workflows)
            ? fs
                  .readdirSync(workflows)
                  .filter((f) => f.endsWith('.md'))
                  .map((f) => f.slice(0, -3))
            : [],
    );
    const skill = rel(at, path.join(at.engine, 'SKILL.md'));
    const rows = new Set(commands.values());
    /** @type {Finding[]} */
    const found = [];
    for (const [name, line] of commands) {
        // An alias shares its row with the command whose body there is.
        const rowHasBody = [
            ...commands,
        ].some(([other, at2]) => at2 === line && bodies.has(other));
        if (!bodies.has(name) && !rowHasBody)
            found.push({
                code: 'ROUTER_DRIFT',
                file: skill,
                line,
                detail: `${name}: missing workflows/${name}.md`,
            });
    }
    for (const body of bodies)
        if (!commands.has(body) && rows.size > 0)
            found.push({
                code: 'ROUTER_DRIFT',
                file: rel(at, path.join(workflows, `${body}.md`)),
                line: 1,
                detail: `${body}.md: not in the command table`,
            });
    return found;
}

/**
 * A `/magicspec {cmd}` mention in the shipped text that names no command of the table.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function phantomCommands(at) {
    const commands = routerCommands(at);
    if (commands.size === 0) return [];
    /** @type {Finding[]} */
    const found = [];
    for (const file of shippedText(at))
        for (const [line, n] of numbered(readText(file)))
            for (const [, name] of line.matchAll(/(?:^|[\s`"'(“])\/magicspec ([a-z]+)(?![a-z])/g))
                if (!commands.has(name))
                    found.push({
                        code: 'PHANTOM_COMMAND',
                        file: rel(at, file),
                        line: n,
                        detail: `/magicspec ${name} is not in the command table`,
                    });
    return found;
}

/**
 * The keys of the settings form, as dotted paths of its leaves.
 *
 * @param {unknown} node
 * @param {string} [prefix]
 * @returns {string[]}
 */
function leafKeys(node, prefix = '') {
    if (node === null || typeof node !== 'object' || Array.isArray(node))
        return prefix
            ? [
                  prefix,
              ]
            : [];
    return Object.entries(node).flatMap(([key, value]) =>
        leafKeys(value, prefix ? `${prefix}.${key}` : key),
    );
}

/**
 * Whether a script or a rule reads a setting: the key quoted, the key as a chain of properties,
 * or the section quoted with the last segment beside it; a rule names it.
 *
 * @param {string} key
 * @param {string[]} scripts - The texts of the scripts, the settings reader left out.
 * @param {string[]} rules - The texts of the constitution and its rule modules.
 * @returns {boolean}
 */
function hasReader(key, scripts, rules) {
    const parts = key.split('.');
    const chain = new RegExp(`\\b${parts.join('\\??\\.')}\\b`);
    const section = new RegExp(`['"]${parts[0]}['"]`);
    const last = new RegExp(`[.'"\\[]${parts[parts.length - 1]}\\b`);
    return (
        scripts.some(
            (s) =>
                s.includes(`'${key}'`) ||
                s.includes(`"${key}"`) ||
                chain.test(s) ||
                (section.test(s) && last.test(s)),
        ) || rules.some((r) => r.includes(key))
    );
}

/**
 * The settings the engine promises, each with the place that promises it first: the keys of the
 * settings form, then a dotted key a line of the shipped text names with `settings.json` or
 * `workspace.json`.
 *
 * @param {Ventilation} at
 * @returns {Map<string, { file: string, line: number }>}
 */
function promisedSettings(at) {
    const form = path.join(at.engine, 'templates', 'settings.json');
    /** @type {Map<string, { file: string, line: number }>} */
    const promised = new Map();
    let parsed = null;
    try {
        parsed = JSON.parse(readText(form));
    } catch {
        /* no form: only the keys the text names */
    }
    for (const key of leafKeys(parsed))
        promised.set(key, {
            file: rel(at, form),
            line: 1,
        });
    for (const file of shippedText(at))
        for (const [key, line] of namedSettings(readText(file)))
            if (!promised.has(key))
                promised.set(key, {
                    file: rel(at, file),
                    line,
                });
    return promised;
}

/**
 * The dotted keys a text names in a code span on a line that names `settings.json` or
 * `workspace.json`, file names left out.
 *
 * @param {string} text
 * @returns {[string, number][]} Each key with its line.
 */
function namedSettings(text) {
    return numbered(text)
        .filter(([line]) => /settings\.json|workspace\.json/.test(line))
        .flatMap(([line, n]) =>
            [
                ...line.matchAll(/`([a-z][A-Za-z]*(?:\.[A-Za-z]+)+)`/g),
            ]
                .map((m) => m[1])
                .filter((key) => !FILE_EXTENSION.test(key))
                .map(
                    (key) =>
                        /** @type {[string, number]} */ ([
                            key,
                            n,
                        ]),
                ),
        );
}

/**
 * A setting the shipped text promises that no script or rule reads.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function phantomSettings(at) {
    const scriptsDir = path.join(at.engine, 'scripts');
    const scripts = walkFiles(scriptsDir, {
        takeFile: (entry, abs) =>
            entry.name.endsWith('.js') && abs !== path.join(scriptsDir, 'lib', 'settings.js'),
    }).map(readText);
    const rules = [
        path.join(at.engine, 'CONSTITUTION.md'),
        ...markdownUnder(at, path.join(at.engine, 'references', 'rules')),
    ].map(readText);
    return [
        ...promisedSettings(at),
    ]
        .filter(([key]) => !hasReader(key, scripts, rules))
        .map(([key, place]) => ({
            code: 'PHANTOM_SETTING',
            ...place,
            detail: `${key} has no reader`,
        }));
}

/**
 * A relative link of the state folder or the engine folder whose target is missing; the
 * templates are placeholders and are not resolved.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function brokenLinks(at) {
    const templates = rel(at, path.join(at.engine, 'templates'));
    const files = [
        ...markdownUnder(at, path.join(at.root, STATE_DIR_NAME)),
        ...markdownUnder(at, at.engine, (r) => r === templates || r.startsWith(`${templates}/`)),
    ];
    /** @type {Finding[]} */
    const found = [];
    for (const file of files)
        for (const [line, n] of numbered(stripQuoted(readText(file))))
            for (const [, target] of line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
                const bare = decodeURI(target.split('#')[0]);
                if (bare === '' || /^[a-z][a-z0-9+.-]*:/i.test(bare) || bare.startsWith('/'))
                    continue;
                if (!fs.existsSync(path.resolve(path.dirname(file), bare)))
                    found.push({
                        code: 'BROKEN_LINK',
                        file: rel(at, file),
                        line: n,
                        detail: `${target} does not exist`,
                    });
            }
    return found;
}

// ───────────────────────────────────────────────────────────────────────────
// The Workspaces
// ───────────────────────────────────────────────────────────────────────────

/**
 * A registered workspace whose folder, or one of whose `scope` paths, does not exist.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function structure(at) {
    const registry = `${STATE_DIR_NAME}/workspace.json`;
    /** @type {Finding[]} */
    const found = [];
    for (const [name, entry] of Object.entries(registryOf(at).workspaces)) {
        if (!fs.existsSync(path.join(at.root, STATE_DIR_NAME, name)))
            found.push({
                code: 'STRUCTURE',
                file: registry,
                line: 1,
                detail: `the folder of workspace '${name}' does not exist`,
            });
        for (const scope of scopeOf(entry?.scope))
            if (!fs.existsSync(path.join(at.root, compilePathEntry(scope).staticPrefix)))
                found.push({
                    code: 'STRUCTURE',
                    file: registry,
                    line: 1,
                    detail: `the scope path '${scope}' of workspace '${name}' does not exist`,
                });
    }
    return found;
}

/**
 * The wiki, missing or older than the newest document of a set.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function wikiStale(at) {
    const documents = Object.keys(registryOf(at).workspaces).flatMap((name) => {
        const dir = path.join(at.root, STATE_DIR_NAME, name);
        return [
            ...[
                'product.md',
                'rules.md',
                'plan.md',
                'changes.md',
            ].map((f) => path.join(dir, f)),
            ...markdownUnder(at, path.join(dir, 'spec')),
            ...markdownUnder(at, path.join(dir, 'stack')),
        ].filter((f) => fs.existsSync(f));
    });
    if (documents.length === 0) return [];
    const newest = Math.max(...documents.map((f) => fs.statSync(f).mtimeMs));
    const wiki = path.join(graphPaths(path.join(at.root, STATE_DIR_NAME)).wiki, 'index.md');
    const exists = fs.existsSync(wiki);
    if (exists && fs.statSync(wiki).mtimeMs >= newest) return [];
    return [
        {
            code: 'WIKI_STALE',
            file: rel(at, wiki),
            line: 1,
            detail: `${exists ? 'older than the newest document of a set' : 'missing'}; node scripts/executor.js export-wiki`,
        },
    ];
}

/**
 * Whether a scope entry can cover something inside a folder it does not cover itself, so that the
 * folder has to be looked into.
 *
 * @param {ReturnType<typeof compilePathSet>} scopes
 * @param {string} folder - Project path.
 * @returns {boolean}
 */
function mayHoldScope(scopes, folder) {
    return scopes.entries.some(
        ({ isPattern, staticPrefix }) =>
            staticPrefix.startsWith(`${folder}/`) ||
            (isPattern && (staticPrefix === '' || `${folder}/`.startsWith(`${staticPrefix}/`))),
    );
}

/**
 * The lines for the folders of one folder that no scope covers: one each, and one for them all
 * where a folder below the root holds more than a line quotes.
 *
 * @param {string} dir - Project path of the folder, `''` for the root.
 * @param {string[]} names - Its folders that no scope covers.
 * @returns {Finding[]}
 */
function scopeGapLines(dir, names) {
    if (dir !== '' && names.length > QUOTED_TOKENS)
        return [
            {
                code: 'UNSCOPED',
                file: dir,
                line: 1,
                detail: `no workspace scope covers ${names.length} of its folders: ${names.slice(0, QUOTED_TOKENS).join(', ')} and ${names.length - QUOTED_TOKENS} more`,
            },
        ];
    return names.map((name) => ({
        code: 'UNSCOPED',
        file: dir === '' ? name : `${dir}/${name}`,
        line: 1,
        detail: 'no workspace scope covers it',
    }));
}

/**
 * What a folder holds, each entry with its project path; nothing when it cannot be read.
 *
 * @param {Ventilation} at
 * @param {string} dir - Project path of the folder, `''` for the root.
 * @returns {{ name: string, place: string, isFolder: boolean }[]}
 */
function entriesOf(at, dir) {
    try {
        return fs
            .readdirSync(path.join(at.root, dir), {
                withFileTypes: true,
            })
            .map((entry) => ({
                name: entry.name,
                place: dir === '' ? entry.name : `${dir}/${entry.name}`,
                isFolder: entry.isDirectory(),
            }));
    } catch {
        return [];
    }
}

/**
 * The folders under one folder that no scope covers, each named at its highest level.
 *
 * @param {Ventilation} at
 * @param {ReturnType<typeof compilePathSet>} scopes
 * @param {(relPath: string) => boolean} ignored
 * @param {string} dir - Project path of the folder, `''` for the root.
 * @returns {{ covered: boolean, found: Finding[] }} `covered` — a scope covers something in it.
 */
function scopeGaps(at, scopes, ignored, dir) {
    const entries = entriesOf(at, dir);
    const open = entries.filter(({ place }) => !scopes.matches(place));
    const folders = open
        .filter(({ name, isFolder }) => isFolder && !name.startsWith('.'))
        .filter(
            ({ name, place }) => !isSkippedDir(BUILD_NOISE_DIRS, name, place) && !ignored(place),
        );
    /** @type {string[]} */
    const bare = [];
    /** @type {Finding[]} */
    const below = [];
    for (const { name, place } of folders) {
        const inner = mayHoldScope(scopes, place) ? scopeGaps(at, scopes, ignored, place) : null;
        if (inner?.covered) below.push(...inner.found);
        else bare.push(name);
    }
    return {
        covered: open.length < entries.length || bare.length < folders.length,
        found: [
            ...scopeGapLines(dir, bare),
            ...below,
        ],
    };
}

/**
 * A folder no workspace's `scope` covers, while more than one workspace is registered; a folder a
 * scope covers in part is looked into.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function unscoped(at) {
    const entries = Object.values(registryOf(at).workspaces);
    if (entries.length < 2) return [];
    const scopes = compilePathSet(entries.flatMap((e) => scopeOf(e?.scope)));
    const ignored = loadGitignore(at.root);
    return scopeGaps(at, scopes, (place) => ignored(place), '').found;
}

/**
 * A rule whose body holds more than ten non-empty lines, in the rules of each workspace and of
 * each of its stacks.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function ruleBloat(at) {
    const files = Object.keys(registryOf(at).workspaces).flatMap((name) => {
        const dir = path.join(at.root, STATE_DIR_NAME, name);
        const stacks = path.join(dir, 'stack');
        return [
            path.join(dir, 'rules.md'),
            ...(fs.existsSync(stacks)
                ? fs.readdirSync(stacks).map((s) => path.join(stacks, s, 'rules.md'))
                : []),
        ].filter((f) => fs.existsSync(f));
    });
    /** @type {Finding[]} */
    const found = [];
    for (const file of files) {
        /** @type {{ id: string, line: number, lines: number } | null} */
        let rule = null;
        const close = () => {
            if (rule && rule.lines > RULE_LINES)
                found.push({
                    code: 'RULE_BLOAT',
                    file: rel(at, file),
                    line: rule.line,
                    detail: `${rule.id} holds ${rule.lines} non-empty lines; /magicspec rule amend ${rule.id}`,
                });
        };
        for (const [line, n] of numbered(readText(file))) {
            const heading = line.match(/^## ([A-Z][A-Z0-9-]*) — /);
            if (heading || /^#{1,2} /.test(line)) {
                close();
                rule = heading
                    ? {
                          id: heading[1],
                          line: n,
                          lines: 0,
                      }
                    : null;
            } else if (rule && line.trim() !== '') rule.lines += 1;
        }
        close();
    }
    return found;
}

// ───────────────────────────────────────────────────────────────────────────
// Containment
// ───────────────────────────────────────────────────────────────────────────

/**
 * The product's files: every text file of the project but the ignored ones, the state folder and,
 * in a project that installed the engine, the engine folder; in the engine's own repository, its
 * harness folder.
 *
 * @param {Ventilation} at
 * @returns {string[]} Absolute paths.
 */
function productFiles(at) {
    const ignored = loadGitignore(at.root);
    const engine = rel(at, at.engine);
    return walkFiles(at.root, {
        skipDir: (entry, abs) => {
            const r = rel(at, abs);
            return (
                r === STATE_DIR_NAME ||
                isSkippedDir(BUILD_NOISE_DIRS, entry.name, r) ||
                ignored(r) ||
                (at.engineRepo
                    ? r === ENGINE_HARNESS_DIR
                    : r === engine || ENGINE_COPY_DIRS.includes(r))
            );
        },
        takeFile: (entry, abs) => TEXT_FILE.test(entry.name) && !ignored(rel(at, abs)),
    });
}

/**
 * The component keys of every registered set, longest first.
 *
 * @param {Ventilation} at
 * @returns {string[]}
 */
function componentKeys(at) {
    const keys = new Set();
    for (const name of Object.keys(registryOf(at).workspaces)) {
        const spec = path.join(at.root, STATE_DIR_NAME, name, 'spec');
        if (!fs.existsSync(spec)) continue;
        for (const file of fs.readdirSync(spec))
            if (file.endsWith('.md')) keys.add(file.slice(0, -3));
    }
    return [
        ...keys,
    ].sort((a, b) => b.length - a.length);
}

/**
 * The reference classes of the containment rule: `always` is a leak wherever it stands, the
 * others only after the self-containment test. In the engine's own repository, a product whose
 * subject is the process itself, the kinds of record are its features (the one exception of the
 * rule): only a path into a workspace of its own stays always a leak, and the rest is judged.
 *
 * @param {Ventilation} at
 * @returns {{ always: RegExp[], judged: RegExp[] }}
 */
function referenceClasses(at) {
    const sorted = referenceClassesOf(componentKeys(at));
    if (!at.engineRepo) return sorted;
    const own = Object.keys(registryOf(at).workspaces).map((w) =>
        w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    );
    return {
        always:
            own.length > 0
                ? [
                      new RegExp(
                          `(?<![\\w.-])${STATE_PATTERN}\\/(?:${own.join('|')})\\/[\\w./{}-]*`,
                          'g',
                      ),
                  ]
                : [],
        judged: [
            ...sorted.always,
            ...sorted.judged,
        ],
    };
}

/**
 * The classes of the rule for a project that is not about the process.
 *
 * @param {string[]} keys - The component keys of the sets.
 * @returns {{ always: RegExp[], judged: RegExp[] }}
 */
function referenceClassesOf(keys) {
    const key =
        keys.length > 0 ? `(?:${keys.map((k) => k.replace(/[-_]/g, '[-_]')).join('|')})` : null;
    return {
        always: [
            new RegExp(`(?<![\\w.-])${STATE_PATTERN}\\/[\\w./{}-]*`, 'g'),
            /\bM\d+\.T\d+\b/g,
            /\b(?:map|term|asset):[\w./{}-]+/g,
            ...(key
                ? [
                      new RegExp(`\\b${key}\\.b\\d+\\b`, 'g'),
                  ]
                : []),
        ],
        judged: [
            /\b[RSPXDCM]\d+\b/g,
            /\b(?:product|plan|changes|rules)\.md\b/g,
            ...(key
                ? [
                      new RegExp(`\\b${key}\\.\\d+\\b`, 'g'),
                  ]
                : []),
        ],
    };
}

/**
 * Whether a position of a line of source stands inside a string literal: an odd count of one kind
 * of quote before it.
 *
 * @param {string} line
 * @param {number} index
 * @returns {boolean}
 */
function inLiteral(line, index) {
    const before = line.slice(0, index).replace(/\\./g, '');
    return [
        "'",
        '"',
        '`',
    ].some((q) => before.split(q).length % 2 === 0);
}

/**
 * The matches of the classes on one line, the always classes first; a match that overlaps one
 * already taken is part of it (`plan.md` in a state-folder path, `M3` in `M3.T1`) and is left out.
 *
 * @param {string} line
 * @param {{ always: RegExp[], judged: RegExp[] }} classes
 * @returns {{ always: boolean, token: string, index: number }[]}
 */
function lineMatches(line, classes) {
    /** @type {[number, number][]} */
    const taken = [];
    /** @type {{ always: boolean, token: string, index: number }[]} */
    const hits = [];
    const scan = (/** @type {RegExp[]} */ list, /** @type {boolean} */ always) => {
        for (const re of list)
            for (const m of line.matchAll(re)) {
                const from = m.index ?? 0;
                const to = from + m[0].length;
                if (taken.some(([x, y]) => from < y && to > x)) continue;
                taken.push([
                    from,
                    to,
                ]);
                hits.push({
                    always,
                    token: m[0],
                    index: from,
                });
            }
    };
    scan(classes.always, true);
    scan(classes.judged, false);
    return hits;
}

/**
 * The references of one file: the leaks, and the tokens the self-containment test decides.
 *
 * @param {Ventilation} at
 * @param {string} file - Absolute path.
 * @param {{ always: RegExp[], judged: RegExp[] }} classes
 * @returns {{ leaks: Finding[], judged: { line: number, token: string }[] }}
 */
function referencesOf(at, file, classes) {
    const markdown = file.endsWith('.md');
    const raw = readText(file);
    // In the engine's own text a quoted token is a mention; elsewhere it is judged.
    const plain = markdown ? stripQuoted(raw) : raw;
    const text = markdown && at.engineRepo ? plain : raw;
    const plainLines = plain.split(/\r?\n/);
    /** @type {Finding[]} */
    const leaks = [];
    /** @type {{ line: number, token: string }[]} */
    const judged = [];
    for (const [line, n] of numbered(text)) {
        const quoted = (/** @type {number} */ index) =>
            markdown ? plainLines[n - 1] !== line : inLiteral(line, index);
        for (const hit of lineMatches(line, classes)) {
            if (hit.always && !quoted(hit.index))
                leaks.push({
                    code: 'SDD_REFERENCE_LEAK',
                    file: rel(at, file),
                    line: n,
                    detail: `"${hit.token}"`,
                });
            else
                judged.push({
                    line: n,
                    token: hit.token,
                });
        }
    }
    return {
        leaks,
        judged,
    };
}

/**
 * In the product's files, a reference that is always a leak, one finding a place, and the
 * tokens only the self-containment test decides, one entry a file (`SDD_REFERENCE_JUDGE`).
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function referenceLeaks(at) {
    const classes = referenceClasses(at);
    /** @type {Finding[]} */
    const leaks = [];
    /** @type {Finding[]} */
    const judge = [];
    for (const file of productFiles(at)) {
        const found = referencesOf(at, file, classes);
        leaks.push(...found.leaks);
        if (found.judged.length === 0) continue;
        const tokens = [
            ...new Set(found.judged.map((j) => j.token)),
        ];
        const shown = tokens.slice(0, QUOTED_TOKENS).map((t) => `"${t}"`);
        const more =
            tokens.length > QUOTED_TOKENS ? ` and ${tokens.length - QUOTED_TOKENS} more` : '';
        judge.push({
            code: 'SDD_REFERENCE_JUDGE',
            file: rel(at, file),
            line: found.judged[0].line,
            detail: `${found.judged.length} for the self-containment test: ${shown.join(', ')}${more}`,
        });
    }
    return [
        ...leaks,
        ...judge,
    ];
}

/**
 * In a build, packaging or pipeline file, a line that names the engine or the state folder; in
 * the engine's own repository, where the engine is the product, only the state folder.
 *
 * @param {Ventilation} at
 * @returns {Finding[]}
 */
function scaffoldCoupling(at) {
    const engine = rel(at, at.engine);
    const tokens = at.engineRepo
        ? [
              `${STATE_DIR_NAME}/`,
          ]
        : [
              `${STATE_DIR_NAME}/`,
              'executor.js',
              '/magicspec ',
              `${engine}/`,
              ...ENGINE_COPY_DIRS.map((d) => `${d}/`),
          ];
    /** @type {Finding[]} */
    const found = [];
    for (const file of productFiles(at)) {
        const r = rel(at, file);
        if (!SCAFFOLD_FILE.test(r)) continue;
        for (const [line, n] of numbered(readText(file))) {
            const token = tokens.find((t) => line.includes(t));
            if (token)
                found.push({
                    code: 'SDD_SCAFFOLD_COUPLING',
                    file: r,
                    line: n,
                    detail: `"${line.trim()}" names ${token.trim()}`,
                });
        }
    }
    return found;
}

module.exports = {
    routerDrift,
    phantomCommands,
    phantomSettings,
    brokenLinks,
    structure,
    wikiStale,
    unscoped,
    ruleBloat,
    referenceLeaks,
    scaffoldCoupling,
};
