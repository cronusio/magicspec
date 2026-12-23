// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    engineRoot,
    engineRel,
    normalizePath,
    isLink,
    realOrNull,
    STATE_DIR_NAME,
    GRAPH_DIR_NAME,
} = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// HOST PROJECTIONS (rule, skill link)
// ═══════════════════════════════════════════════════════════════════════════
//
// Whatever must exist outside the skill folder for a host to find it is derived from
// the folder here, by one generator, and carries a marker that says so. A file at a
// projection path that carries no marker belongs to the project and is left alone.
// The locations below were read from each host's own documentation; what a host
// documents may change, so this table is the one place to correct.

/** Marker inside the rule source: its copies carry it, and that is how they are recognized. */
const RULE_MARKER = '<!-- magicspec-rule -->';

/**
 * The runner as the rule source names it, relative to the skill folder. A rule a host loads names
 * no folder, so its copy carries the path from the project's root instead.
 */
const SOURCE_RUNNER = 'node scripts/executor.js';

/** Delimiters of the managed block in a host instruction file. */
const BLOCK_BEGIN = '<!-- magicspec:begin -->';
const BLOCK_END = '<!-- magicspec:end -->';

/**
 * The hosts, by the name `init --host` accepts.
 *
 * - `skills`: the project folder the host reads skills from.
 * - `rule`: where the always-on rule goes — a file of its own, or a managed block in
 *   the host's instruction file when the host documents no rules folder.
 */
const HOSTS = Object.freeze({
    claude: {
        label: 'Claude Code',
        skills: '.claude/skills',
        rule: {
            kind: 'file',
            path: '.claude/rules/magicspec.md',
        },
    },
    codex: {
        label: 'Codex',
        skills: '.agents/skills',
        rule: {
            kind: 'block',
            path: 'AGENTS.md',
        },
    },
    qwen: {
        label: 'Qwen Code',
        skills: '.agents/skills',
        rule: {
            kind: 'file',
            path: '.qwen/rules/magicspec.md',
        },
    },
    // Antigravity reads `AGENTS.md` as an always-on instruction file; a file of `.agents/rules/`
    // would need a trigger header the rule source does not carry, so the pointer block is used.
    antigravity: {
        label: 'Antigravity',
        skills: '.agents/skills',
        rule: {
            kind: 'block',
            path: 'AGENTS.md',
        },
    },
});

// ───────────────────────────────────────────────────────────────────────────
// Sources
// ───────────────────────────────────────────────────────────────────────────

/**
 * Splits a comma list of host names into known and unknown ones.
 *
 * @param {string} list - For example `claude,qwen`.
 * @returns {{hosts: string[], unknown: string[]}} Distinct names, in the order given.
 */
function parseHosts(list) {
    const names = [
        ...new Set(
            String(list)
                .split(',')
                .map((n) => n.trim())
                .filter(Boolean),
        ),
    ];
    return {
        hosts: names.filter((n) => Object.hasOwn(HOSTS, n)),
        unknown: names.filter((n) => !Object.hasOwn(HOSTS, n)),
    };
}

/**
 * The reasoning demands a command row may declare: how much reasoning the stage that command runs
 * needs. `per step` is the demand of a command that runs other commands (`goal`): each of its
 * steps carries the demand of the command it runs.
 */
const DEMANDS = Object.freeze([
    'deep',
    'standard',
    'light',
    'per step',
]);

/**
 * Reads one row of the router's command table: command (with its aliases, if any), group, what it
 * does, argument, when it is missing, demand. A command runs the body of its own name, so the body
 * is derived, never read from a cell. The one parser of the table — the engine, the guide
 * generator and the harness all read the router through it.
 *
 * @param {string} line - One line of the router.
 * @returns {{name: string, aliases: string[], group: string, summary: string, argument: string,
 *   missing: string, demand: string, body: string}|null} The row, or `null` for a line that is
 *   not a command row.
 */
function parseCommandRow(line) {
    if (!line.startsWith('| `') || !line.endsWith('|')) return null;
    const cells = line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim());
    if (cells.length !== 6) return null;
    const command = /^`([a-z][a-z-]*)`(?: \(alias(?:es)? ((?:`[a-z][a-z-]*`(?:, )?)+)\))?$/.exec(
        cells[0],
    );
    if (!command || !DEMANDS.includes(cells[5])) return null;
    return {
        name: command[1],
        aliases: command[2]
            ? [
                  ...command[2].matchAll(/`([a-z][a-z-]*)`/g),
              ].map((m) => m[1])
            : [],
        group: cells[1],
        summary: cells[2],
        argument: cells[3],
        missing: cells[4],
        demand: cells[5],
        body: `${command[1]}.md`,
    };
}

/**
 * Reads the command table of the router. `init` calls it to prove the router is readable
 * before it writes anything.
 *
 * @returns {{name: string, aliases: string[], group: string, summary: string, argument: string,
 *   missing: string, demand: string, body: string}[]} The commands, in table order.
 * @throws {Error} When the router is missing or holds no command rows.
 */
function readCommands() {
    const routerPath = path.join(engineRoot(), 'SKILL.md');
    if (!fs.existsSync(routerPath)) {
        throw new Error(`Router not found: ${routerPath} (the engine folder holds no SKILL.md).`);
    }
    const commands = [];
    for (const line of fs.readFileSync(routerPath, 'utf8').split(/\r?\n/)) {
        const row = parseCommandRow(line);
        if (row) commands.push(row);
    }
    if (commands.length === 0)
        throw new Error(`No command rows in the router table of ${routerPath}.`);
    return commands;
}

/**
 * @returns {string} The text of the rule source. A host's file holds `ruleText`, never this.
 * @throws {Error} When the source is missing or carries no marker.
 */
function readRuleSource() {
    const sourcePath = path.join(engineRoot(), 'CONSTITUTION.md');
    if (!fs.existsSync(sourcePath)) throw new Error(`Rule source not found: ${sourcePath}.`);
    const text = fs.readFileSync(sourcePath, 'utf8');
    if (!text.includes(RULE_MARKER))
        throw new Error(`The rule source carries no ${RULE_MARKER} marker.`);
    return text;
}

// ───────────────────────────────────────────────────────────────────────────
// Generated content
// ───────────────────────────────────────────────────────────────────────────

/**
 * The host whose path a rule file carries. Hosts whose rules folders are linked share one file,
 * which holds one text: the path of the first of the table that reaches the runner from it, so
 * writing it for one host and then for another changes nothing.
 *
 * @param {string} name - The host asked for, a key of `HOSTS`.
 * @param {string} rootDir - Project root.
 * @returns {string} A key of `HOSTS`; `name` when no other host has a better claim.
 */
function ruleOwner(name, rootDir) {
    const fileOf = (host) => realOrNull(path.join(rootDir, HOSTS[host].rule.path));
    const file = fileOf(name);
    if (file === null) return name;
    const owner = Object.keys(HOSTS).find(
        (host) =>
            HOSTS[host].rule.kind === 'file' &&
            fileOf(host) === file &&
            fs.existsSync(path.join(rootDir, HOSTS[host].skills, 'magicspec', 'scripts')),
    );
    return owner ?? name;
}

/**
 * The rule a host's file holds: the source, each command of the runner written with the path from
 * the project's root through the skills folder of that host, so that it runs as it stands. In a
 * plugin installation the project has no such folder and the text is the source.
 *
 * @param {string} name - A key of `HOSTS` whose rule is a file.
 * @param {string} rootDir - Project root.
 * @returns {string}
 * @throws {Error} When the source is missing or carries no marker.
 */
function ruleText(name, rootDir) {
    const source = readRuleSource();
    if (inPluginStore()) return source;
    const { skills } = HOSTS[ruleOwner(name, rootDir)];
    return source.replaceAll(SOURCE_RUNNER, `node ${skills}/magicspec/scripts/executor.js`);
}

/**
 * The managed block that points a host instruction file at the rule.
 *
 * @returns {string} The block, delimiters included, without a trailing newline.
 */
function pointerBlock() {
    return [
        BLOCK_BEGIN,
        `Before any work in this project, read \`${engineRel()}/CONSTITUTION.md\` and follow it for the whole session.`,
        BLOCK_END,
    ].join('\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Writing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Writes a generated file unless something that is not ours is already there.
 *
 * @param {string} file - Absolute target path.
 * @param {string} content - What to write.
 * @param {(existing: string) => boolean} isOurs - Recognizes a file this generator wrote.
 * @returns {'written'|'unchanged'|'replaced'|'foreign'} What happened.
 */
function writeProjection(file, content, isOurs) {
    if (!fs.existsSync(file)) {
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        fs.writeFileSync(file, content);
        return 'written';
    }
    const existing = fs.readFileSync(file, 'utf8');
    if (!isOurs(existing)) return 'foreign';
    if (existing === content) return 'unchanged';
    fs.writeFileSync(file, content);
    return 'replaced';
}

/**
 * Puts the managed block into an instruction file, creating the file if it is absent
 * and replacing only the block's own content if it is there.
 *
 * @param {string} file - Absolute path of the instruction file.
 * @param {string} block - The block text.
 * @returns {'written'|'unchanged'|'replaced'} What happened.
 */
function writeBlock(file, block) {
    if (!fs.existsSync(file)) {
        fs.writeFileSync(file, `${block}\n`);
        return 'written';
    }
    const existing = fs.readFileSync(file, 'utf8');
    const begin = existing.indexOf(BLOCK_BEGIN);
    const end = existing.indexOf(BLOCK_END);
    if (begin !== -1 && end > begin) {
        const next = existing.slice(0, begin) + block + existing.slice(end + BLOCK_END.length);
        if (next === existing) return 'unchanged';
        fs.writeFileSync(file, next);
        return 'replaced';
    }
    const separator = existing.endsWith('\n') ? '\n' : '\n\n';
    fs.writeFileSync(file, `${existing}${separator}${block}\n`);
    return 'written';
}

/**
 * Makes the skill reachable from a host's skills folder: nothing to do when it already
 * lies there, a directory link when the place is free, and a report when the place
 * holds something else. A folder that is not this link is never overwritten.
 *
 * @param {string} rootDir - Project root.
 * @param {string} skillsRel - The host's skills folder, project-relative.
 * @returns {{path: string, action: 'in place'|'linked'|'conflict'|'unlinkable', detail?: string}}
 */
function ensureSkillLink(rootDir, skillsRel) {
    const place = path.join(rootDir, skillsRel, 'magicspec');
    const shown = normalizePath(path.relative(rootDir, place));
    const here = fs.realpathSync.native(engineRoot());
    const existing = realOrNull(place);
    if (existing !== null) {
        return existing === here
            ? {
                  path: shown,
                  action: 'in place',
              }
            : {
                  path: shown,
                  action: 'conflict',
                  detail: 'another folder is already there',
              };
    }
    try {
        fs.mkdirSync(path.dirname(place), {
            recursive: true,
        });
        fs.symlinkSync(here, place, 'junction');
        return {
            path: shown,
            action: 'linked',
        };
    } catch (err) {
        return {
            path: shown,
            action: 'unlinkable',
            detail: err.message,
        };
    }
}

/**
 * Runs of path segments that mark a host's store of installed plugins: Claude Code and Codex
 * keep a copy per version under `plugins/cache/`, Antigravity under `.gemini/config/plugins/`.
 * Read from each host's own documentation; this list is the one place to correct.
 */
const PLUGIN_STORE_SEGMENTS = Object.freeze([
    [
        'plugins',
        'cache',
    ],
    [
        '.gemini',
        'config',
        'plugins',
    ],
]);

/**
 * Tells whether the engine folder is a host's plugin installation. The host that installed the
 * plugin loads the skill from it, and every update of the plugin replaces the folder by one of
 * another name, so nothing in a project may link to it.
 *
 * @param {string} [dir] - The folder to test; the real engine folder by default.
 * @returns {boolean} True when the folder lies in a host's plugin store.
 */
function inPluginStore(dir = realOrNull(engineRoot()) || engineRoot()) {
    const segments = normalizePath(dir).toLowerCase().split('/');
    return PLUGIN_STORE_SEGMENTS.some((run) =>
        segments.some((_, i) => run.every((segment, k) => segments[i + k] === segment)),
    );
}

/**
 * Writes the projections of one host: the skill link and the rule. Nothing is written into a
 * command folder. In a plugin installation no link is made: the row says why.
 *
 * @param {string} name - A key of `HOSTS`.
 * @param {string} rootDir - Project root.
 * @returns {{path: string, action: string, detail?: string}[]} One row per file or link touched.
 */
function projectHost(name, rootDir) {
    const host = HOSTS[name];
    const results = [];
    const rel = (file) => normalizePath(path.relative(rootDir, file));

    if (inPluginStore()) {
        results.push({
            path: rel(path.join(rootDir, host.skills, 'magicspec')),
            action: 'plugin',
            detail: 'the engine is a plugin installation: the host that installed it loads the skill, and a link would break at the next update of the plugin',
        });
    } else {
        results.push(ensureSkillLink(rootDir, host.skills));
    }

    if (host.rule.kind === 'file') {
        const file = path.join(rootDir, host.rule.path);
        const action = writeProjection(file, ruleText(name, rootDir), (t) =>
            t.includes(RULE_MARKER),
        );
        results.push({
            path: rel(file),
            action,
        });
    } else {
        const file = path.join(rootDir, host.rule.path);
        results.push({
            path: rel(file),
            action: writeBlock(file, pointerBlock()),
        });
    }

    return results;
}

// ───────────────────────────────────────────────────────────────────────────
// Finding and removing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lists every projection present in a project, by its marker, with whether it is stale.
 * Nothing is read from a record: a copy that lost its marker is no longer ours.
 *
 * @param {string} rootDir - Project root.
 * @returns {{path: string, host: string, kind: 'rule'|'block'|'link', stale: boolean}[]}
 */
function findProjections(rootDir) {
    const found = [];
    const rel = (file) => normalizePath(path.relative(rootDir, file));
    const seen = new Set();

    for (const [name, host] of Object.entries(HOSTS)) {
        findRuleProjection(rootDir, name, host, seen, found, rel);
        findSkillProjection(rootDir, name, host, seen, found, rel);
    }
    return found;
}

/**
 * @param {string} text - What a rule file holds.
 * @param {string} name - The host of the file.
 * @param {string} rootDir - Project root.
 * @returns {boolean} False when there is no source: nothing can be compared, nothing is stale.
 */
function differsFromRule(text, name, rootDir) {
    try {
        return text !== ruleText(name, rootDir);
    } catch {
        return false;
    }
}

/**
 * @param {string} rootDir
 * @param {string} name
 * @param {Object} host
 * @param {Set<string>} seen
 * @param {Array<Object>} found
 * @param {(file: string) => string} rel
 * @returns {void}
 */
function findRuleProjection(rootDir, name, host, seen, found, rel) {
    const rulePath = path.join(rootDir, host.rule.path);
    const ruleKey = realOrNull(rulePath) || rulePath;
    if (seen.has(ruleKey) || !fs.existsSync(rulePath)) return;

    seen.add(ruleKey);
    const text = fs.readFileSync(rulePath, 'utf8');
    if (host.rule.kind === 'file' && text.includes(RULE_MARKER)) {
        found.push({
            path: rel(rulePath),
            host: name,
            kind: 'rule',
            stale: differsFromRule(text, name, rootDir),
        });
        return;
    }
    if (host.rule.kind === 'block' && text.includes(BLOCK_BEGIN) && text.includes(BLOCK_END)) {
        const begin = text.indexOf(BLOCK_BEGIN);
        const current = text.slice(begin, text.indexOf(BLOCK_END) + BLOCK_END.length);
        found.push({
            path: rel(rulePath),
            host: name,
            kind: 'block',
            stale: current !== pointerBlock(),
        });
    }
}

/**
 * @param {string} rootDir
 * @param {string} name
 * @param {Object} host
 * @param {Set<string>} seen
 * @param {Array<Object>} found
 * @param {(file: string) => string} rel
 * @returns {void}
 */
function findSkillProjection(rootDir, name, host, seen, found, rel) {
    const link = path.join(rootDir, host.skills, 'magicspec');
    if (!isLink(link) || seen.has(link)) return;
    seen.add(link);
    found.push({
        path: rel(link),
        host: name,
        kind: 'link',
        stale: false,
    });
}

/**
 * Regenerates the projections that exist and have fallen behind their source, in place. Nothing
 * is created: a host that has no projection is `projectHost`'s business, and a file whose marker
 * is gone is not ours to touch.
 *
 * @param {string} rootDir - Project root.
 * @returns {{path: string, host: string, kind: string}[]} The projections rewritten.
 */
function refreshProjections(rootDir) {
    const refreshed = [];
    for (const item of findProjections(rootDir)) {
        if (!item.stale || item.kind === 'link') continue;
        const full = path.join(rootDir, item.path);
        if (item.kind === 'rule') {
            fs.writeFileSync(full, ruleText(item.host, rootDir));
        } else {
            writeBlock(full, pointerBlock());
        }
        refreshed.push({
            path: item.path,
            host: item.host,
            kind: item.kind,
        });
    }
    return refreshed;
}

/**
 * Removes the projections found in a project, and nothing else.
 *
 * @param {string} rootDir - Project root.
 * @returns {string[]} Project-relative paths removed.
 */
function removeProjections(rootDir) {
    const removed = [];
    for (const item of findProjections(rootDir)) {
        const full = path.join(rootDir, item.path);
        removeProjection(full, item.kind);
        removed.push(item.path);
    }
    return removed;
}

/**
 * Removes one marked projection. A link is removed as a link, never its target.
 *
 * @param {string} full - Absolute projection path.
 * @param {'rule'|'block'|'link'} kind - The projection kind.
 * @returns {void}
 */
function removeProjection(full, kind) {
    if (kind === 'link') {
        try {
            fs.rmdirSync(full);
        } catch {
            fs.unlinkSync(full);
        }
        return;
    }
    if (kind === 'block') {
        removeManagedBlock(full);
        return;
    }
    fs.unlinkSync(full);
}

/**
 * Removes the managed block while preserving the user's text around it: the blank lines that set
 * the block apart go with it, blank lines at the end of the file become one line end, and no other
 * line changes. A file with carriage returns keeps them.
 *
 * @param {string} full - Absolute projection path.
 * @returns {void}
 */
function removeManagedBlock(full) {
    const text = fs.readFileSync(full, 'utf8');
    const begin = text.indexOf(BLOCK_BEGIN);
    const end = text.indexOf(BLOCK_END) + BLOCK_END.length;
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const rest = [
        text.slice(0, begin).replace(/(?:\r?\n)+$/, ''),
        text.slice(end).replace(/^(?:\r?\n)+|(?:\r?\n)+$/g, ''),
    ]
        .filter(Boolean)
        .join(eol + eol);
    if (rest.trim() === '') fs.unlinkSync(full);
    else fs.writeFileSync(full, `${rest}${eol}`);
}

// ───────────────────────────────────────────────────────────────────────────
// Version-control guidance
// ───────────────────────────────────────────────────────────────────────────

/**
 * What the engine generates under the state folder and rebuilds on demand. The documents, the
 * registry of workspaces, the settings, the readme and the project version beside them are the
 * project's own and stay under version control. A pattern names no file a person writes: the
 * context file is the one at the root of the state folder or of a workspace, never a component.
 */
const GENERATED_STATE = Object.freeze([
    `/${STATE_DIR_NAME}/${GRAPH_DIR_NAME}/`,
    `/${STATE_DIR_NAME}/.cache/`,
    `/${STATE_DIR_NAME}/CONTEXT.md`,
    `/${STATE_DIR_NAME}/*/CONTEXT.md`,
    `/${STATE_DIR_NAME}/**/*.lock`,
    `/${STATE_DIR_NAME}/**/*.tmp`,
]);

/**
 * The lines a project adds to `.gitignore` so the engine and what is generated from it stay
 * out of its history: the engine, the skill in each host's folder, the rule files the engine
 * wrote, and what it generates under the state folder. A skill or a rule file that lies in the
 * project counts whether this run was asked for its host or not, so a later run without hosts, or
 * an installer other than `init`, leaves none of them behind. A host line the managed block
 * already holds stays too: the copies are ignored, so another checkout has the block and not the
 * copy. A line for a skill or an engine
 * folder carries no trailing slash: where the folder is a symbolic link, version control reads it
 * as a file, and a line ending in a slash would not match it.
 *
 * @param {string[]} hostNames - Hosts the project is being set up for; may be empty.
 * @param {string} rootDir - Project root.
 * @returns {{ignore: string[], engineInProject: string|null}} The lines, and the engine folder
 *   relative to the project (null when it lies outside, for example in a shared cache).
 */
function versionControlLines(hostNames, rootDir) {
    const rel = normalizePath(path.relative(rootDir, process.env.MAGIC_ENGINE_DIR || engineRoot()));
    const engineInProject = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : null;
    const ignore = [];
    const add = (line) => {
        if (!ignore.includes(line)) ignore.push(line);
    };
    if (engineInProject) add(`/${engineInProject}`);
    const linked = !inPluginStore();
    const held = linesInIgnoreBlock(rootDir);
    for (const [name, host] of Object.entries(HOSTS)) {
        const named = hostNames.includes(name);
        const skill = `${host.skills}/magicspec`;
        const present = fs.existsSync(path.join(rootDir, skill, 'SKILL.md'));
        if ((named && linked) || present || held.has(`/${skill}`)) add(`/${skill}`);
        if (host.rule.kind !== 'file') continue;
        const rule = `/${host.rule.path}`;
        if (named || held.has(rule) || holdsRule(path.join(rootDir, host.rule.path))) add(rule);
    }
    for (const line of GENERATED_STATE) add(line);
    return {
        ignore,
        engineInProject,
    };
}

/**
 * @param {string} file - Absolute path of a rule file.
 * @returns {boolean} True when the file is a copy of the rule this engine wrote.
 */
function holdsRule(file) {
    try {
        return fs.readFileSync(file, 'utf8').includes(RULE_MARKER);
    } catch {
        return false;
    }
}

/**
 * The lines the managed block takes: all of them, less the engine folder when the project commits
 * it, which `.gitattributes` says with the line that keeps its line endings.
 *
 * @param {{ignore: string[], engineInProject: string|null}} guidance - From `versionControlLines`.
 * @param {string} rootDir - Project root.
 * @returns {string[]}
 */
function blockLines({ ignore, engineInProject }, rootDir) {
    const attributes = path.join(rootDir, '.gitattributes');
    const vendored =
        engineInProject !== null &&
        fs.existsSync(attributes) &&
        fs.readFileSync(attributes, 'utf8').includes(`/${engineInProject}/** -text`);
    return vendored ? ignore.filter((line) => line !== `/${engineInProject}`) : ignore;
}

/**
 * The files of the state folder a project commits that its own ignore rules leave out, each with
 * the rule that does it. Nothing is reported outside a git working copy or without git.
 *
 * @param {string} rootDir - Project root.
 * @param {string[]} files - Project-relative paths to ask about.
 * @returns {{file: string, rule: string}[]}
 */
function ignoredByProject(rootDir, files) {
    const asked = spawnSync(
        'git',
        [
            'check-ignore',
            '-v',
            '--no-index',
            '--',
            ...files,
        ],
        {
            cwd: rootDir,
            encoding: 'utf8',
        },
    );
    if (asked.status !== 0) return [];
    return asked.stdout
        .split('\n')
        .map((line) => /^(.*?):(\d+):(.*)\t(.*)$/.exec(line.replace(/\r$/, '')))
        .filter((m) => m !== null && !m[3].startsWith('!'))
        .map((m) => ({
            file: m[4],
            rule: `${m[1]}:${m[2]} \`${m[3]}\``,
        }));
}

/** Marks of the block `init` keeps in `.gitignore`. */
const IGNORE_BEGIN = '# >>> magicspec (managed by init; rewritten on every run) >>>';
const IGNORE_END = '# <<< magicspec <<<';

/**
 * The text of a file split around the managed block.
 *
 * @param {string} text
 * @returns {{ found: boolean, before: string, after: string }} The text before the block and the
 *   text after it; when there is none, all the text is before it.
 */
function aroundIgnoreBlock(text) {
    const begin = text.indexOf(IGNORE_BEGIN);
    const end = begin === -1 ? -1 : text.indexOf(IGNORE_END, begin);
    if (begin === -1 || end === -1)
        return {
            found: false,
            before: text,
            after: '',
        };
    return {
        found: true,
        before: text.slice(0, begin),
        after: text.slice(end + IGNORE_END.length).replace(/^\r?\n/, ''),
    };
}

/**
 * @param {string} rootDir - Project root.
 * @returns {Set<string>} The lines the managed block of `.gitignore` holds now.
 */
function linesInIgnoreBlock(rootDir) {
    const file = path.join(rootDir, '.gitignore');
    const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const { found, before, after } = aroundIgnoreBlock(text);
    if (!found) return new Set();
    const inside = text.slice(before.length, text.length - after.length);
    return new Set(inside.split(/\r?\n/).map((line) => line.trim()));
}

/**
 * The `.gitignore` of a project with the lines of `versionControlLines` held as one managed block,
 * so the person never edits the file by hand: the block is created, or replaced in place when a
 * later run needs other lines. A line the file holds outside the block is not repeated. A project
 * that is this engine's own repository (it holds the maintenance tooling) commits the engine, so
 * its file is never planned.
 *
 * @param {string} rootDir - Project root.
 * @param {string[]} lines - The lines to ignore.
 * @returns {{file: string, text: string, next: string, held: boolean}|null} The file, what it
 *   holds, what it should hold and whether it holds the block now; null where nothing is written.
 */
function plannedIgnore(rootDir, lines) {
    if (fs.existsSync(path.join(rootDir, 'scripts', 'generate-checksums.js'))) return null;
    const file = path.join(rootDir, '.gitignore');
    const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const { found, before, after } = aroundIgnoreBlock(text);
    const outside = new Set((before + after).split(/\r?\n/).map((l) => l.trim()));
    const wanted = lines.filter((l) => !outside.has(l));
    const block = wanted.length ? `${IGNORE_BEGIN}\n${wanted.join('\n')}\n${IGNORE_END}\n` : '';
    const gap = before === '' || before.endsWith('\n') ? '' : '\n';
    const next = found ? before + block + after : before + (block ? gap + block : '');
    return {
        file,
        text,
        next,
        held: found,
    };
}

/**
 * Writes the managed block of `.gitignore`.
 *
 * @param {string} rootDir - Project root.
 * @param {string[]} lines - The lines to ignore.
 * @returns {'written' | 'unchanged' | 'skipped'}
 */
function writeIgnoreBlock(rootDir, lines) {
    const planned = plannedIgnore(rootDir, lines);
    if (planned === null) return 'skipped';
    if (planned.next === planned.text) return 'unchanged';
    fs.writeFileSync(planned.file, planned.next);
    return 'written';
}

module.exports = {
    HOSTS,
    writeIgnoreBlock,
    plannedIgnore,
    blockLines,
    ignoredByProject,
    RULE_MARKER,
    BLOCK_BEGIN,
    BLOCK_END,
    versionControlLines,
    inPluginStore,
    parseHosts,
    parseCommandRow,
    readCommands,
    readRuleSource,
    ruleText,
    pointerBlock,
    projectHost,
    findProjections,
    refreshProjections,
    removeProjections,
};
