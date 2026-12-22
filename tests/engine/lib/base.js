// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// HARNESS BASE FIXTURES (shared by every domain module)
// ═══════════════════════════════════════════════════════════════════════════

const _assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const TESTS_DIR = path.resolve(__dirname, '..', '..');
const ROOT = path.resolve(TESTS_DIR, '..');
// The scripts under test are the engine's own; fixtures are laid out as the developer repository is
// (the engine at skills/magicspec, the maintenance scripts at scripts).
const scriptsDir = path.resolve(TESTS_DIR, '..', 'skills', 'magicspec', 'scripts');
const devScriptsDir = path.resolve(TESTS_DIR, '..', 'scripts');

const scaffoldTempDirs = (tempDir) => {
    fs.mkdirSync(path.join(tempDir, 'skills', 'magicspec'), {
        recursive: true,
    });
    fs.mkdirSync(path.join(tempDir, 'skills', 'magicspec', 'scripts'), {
        recursive: true,
    });
    fs.mkdirSync(path.join(tempDir, 'skills', 'magicspec', 'scripts', 'lib'), {
        recursive: true,
    });
    fs.mkdirSync(path.join(tempDir, 'skills', 'magicspec', 'templates'), {
        recursive: true,
    });
    fs.mkdirSync(path.join(tempDir, 'scripts'), {
        recursive: true,
    });
};

const copyDirShallow = (src, dst) => {
    if (!fs.existsSync(src)) return;
    for (const entry of fs.readdirSync(src)) {
        const srcPath = path.join(src, entry);
        if (fs.statSync(srcPath).isFile()) {
            fs.copyFileSync(srcPath, path.join(dst, entry));
        }
    }
};

const initGitFixture = (tempDir) => {
    try {
        execSync('git init -b master', {
            cwd: tempDir,
            stdio: 'ignore',
        });
        execSync('git config user.email "test@example.com"', {
            cwd: tempDir,
            stdio: 'ignore',
        });
        execSync('git config user.name "Test User"', {
            cwd: tempDir,
            stdio: 'ignore',
        });
        // Initial commit with a baseline file
        fs.writeFileSync(
            path.join(tempDir, 'README.md'),
            '# Test Project\n**Active Development** (v0.0.1)\n',
        );
        execSync('git add .', {
            cwd: tempDir,
            stdio: 'ignore',
        });
        execSync('git commit -m "Initial commit"', {
            cwd: tempDir,
            stdio: 'ignore',
        });
    } catch (e) {
        console.warn('Note: Git initialization failed in test, some tests may skip drift check.');
        console.error(e.message);
    }
};

/** Makes `dir` a git repository with everything in it committed, for a case that reads the working tree against a commit. */
const commitAllInFixture = (dir) => {
    const git = (...args) =>
        spawnSync('git', args, {
            cwd: dir,
            encoding: 'utf8',
        });
    git('init', '-b', 'master');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test User');
    git('add', '.');
    git('commit', '-m', 'init');
};

const createTempWorkspace = (withGit = false) => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-test-'));
    scaffoldTempDirs(tempDir);

    copyDirShallow(scriptsDir, path.join(tempDir, 'skills', 'magicspec', 'scripts'));
    copyDirShallow(
        path.join(scriptsDir, 'lib'),
        path.join(tempDir, 'skills', 'magicspec', 'scripts', 'lib'),
    );
    copyDirShallow(devScriptsDir, path.join(tempDir, 'scripts'));

    fs.writeFileSync(path.join(tempDir, 'skills', 'magicspec', '.version'), '1.0.0');

    if (withGit) initGitFixture(tempDir);

    return tempDir;
};

// Engine modules read the project root once, when they load. A module loaded
// in-process from a fixture is therefore loaded with the fixture as the root,
// as an executor run from inside the fixture would have it.
const requireFromFixture = (fixtureDir, ...parts) => {
    const previous = process.env.MAGIC_ROOT;
    process.env.MAGIC_ROOT = fixtureDir;
    try {
        return require(path.join(fixtureDir, 'skills', 'magicspec', 'scripts', ...parts));
    } finally {
        if (previous === undefined) delete process.env.MAGIC_ROOT;
        else process.env.MAGIC_ROOT = previous;
    }
};

const cleanup = (dir) => {
    if (dir && fs.existsSync(dir)) {
        try {
            fs.rmSync(dir, {
                recursive: true,
                force: true,
            });
        } catch {
            /* ignore */
        }
    }
};

/**
 * Removes a directory link, leaving what it leads to. Unlinking works for a junction and for a
 * symbolic link; `rmdir` alone refuses the second.
 */
const removeLink = (link) => {
    try {
        fs.unlinkSync(link);
    } catch {
        try {
            fs.rmdirSync(link);
        } catch {
            /* already gone, or a folder that still holds files */
        }
    }
};

// STATE.md "Blocking Constraints" body: `count` numbered anti-pattern bullets.
const antiPatternLines = (count) =>
    Array.from(
        {
            length: count,
        },
        (_, i) =>
            `- [C-${String(i + 1).padStart(3, '0')}] **Anti-pattern ${i + 1}**: never do this.`,
    );

// Loads the changelog writer from a temp workspace's engine copy.
const loadChangelogWriter = (tempDir) => requireFromFixture(tempDir, 'lib', 'changelog-writer.js');

// Runs the developer-only checksum manifest builder inside a temp workspace,
// so scripts gated on engine integrity (check-prerequisites, update-engine-meta)
// see a consistent skills/magicspec/.checksums.
const generateChecksums = (tempDir) => {
    const checksumScript = path.join(tempDir, 'scripts', 'generate-checksums.js');
    execSync(`node "${checksumScript}"`, {
        cwd: tempDir,
        stdio: 'pipe',
    });
};

// Runs update-engine-meta.js --check in a temp workspace, returning
// { failed: boolean, output: string }.
const runEngineMetaCheck = (tempDir) => {
    const metaScript = path.join(
        tempDir,
        'skills',
        'magicspec',
        'scripts',
        'update-engine-meta.js',
    );
    try {
        const stdout = execSync(`node "${metaScript}" --check`, {
            cwd: tempDir,
            encoding: 'utf8',
            stdio: 'pipe',
        });
        return {
            failed: false,
            output: stdout,
        };
    } catch (e) {
        return {
            failed: true,
            output: `${e.stdout || ''}${e.stderr || ''}`,
        };
    }
};

// Copies the real state.md template into a temp workspace, so bootstrap
// paths exercise template-driven behavior instead of a from-scratch write.
// No-op if the source template is absent (mirrors the guard every call site used).
const copyStateTemplate = (tempDir) => {
    const realTemplate = path.resolve(
        TESTS_DIR,
        '..',
        'skills',
        'magicspec',
        'templates',
        'state.md',
    );
    if (fs.existsSync(realTemplate)) {
        fs.copyFileSync(
            realTemplate,
            path.join(tempDir, 'skills', 'magicspec', 'templates', 'state.md'),
        );
    }
};

// Copies real templates (paths relative to the templates folder, for example `workspace.json` or
// `set/state.md`) into a temp workspace, so a script that reads a form exercises the real one
// instead of the empty-string fallback getTemplate() uses when a template file is absent.
const copyTemplates = (tempDir, ...names) => {
    for (const name of names) {
        const realTemplate = path.resolve(
            TESTS_DIR,
            '..',
            'skills',
            'magicspec',
            'templates',
            name,
        );
        const target = path.join(tempDir, 'skills', 'magicspec', 'templates', name);
        fs.mkdirSync(path.dirname(target), {
            recursive: true,
        });
        fs.copyFileSync(realTemplate, target);
    }
};

// Creates `.magicspec/{workspace}/` inside a temp workspace.
const makeWorkspace = (tempDir, workspace = 'engine') => {
    const wsDir = path.join(tempDir, '.magicspec', workspace);
    fs.mkdirSync(wsDir, {
        recursive: true,
    });
    return wsDir;
};

// Creates `.magicspec/{workspace}/tasks/` inside a temp workspace, returning
// the paths phase/task fixtures are written under.
const makeWorkspaceWithTasks = (tempDir, workspace = 'engine') => {
    const wsDir = makeWorkspace(tempDir, workspace);
    const tasksDir = path.join(wsDir, 'tasks');
    fs.mkdirSync(tasksDir, {
        recursive: true,
    });
    return {
        wsDir,
        tasksDir,
        tasksPath: path.join(wsDir, 'TASKS.md'),
    };
};

// Writes the settings of a fixture project, the one file the engine reads them from.
const writeSettings = (tempDir, settings) => {
    fs.writeFileSync(path.join(tempDir, '.magicspec', 'settings.json'), JSON.stringify(settings));
};

// Builds the git-backed workspace every finalize end-to-end test needs:
// settings with finalization enabled, a starting version, and the
// paths those tests assert against. Caller supplies the workspace content,
// then calls commitFixture() to establish a clean baseline.
const createFinalizeFixture = (tempDir, { workspace = 'main', version = '0.1.0' } = {}) => {
    copyStateTemplate(tempDir);
    const designDir = path.join(tempDir, '.magicspec');
    const wsDir = makeWorkspace(tempDir, workspace);
    fs.writeFileSync(
        path.join(designDir, 'workspace.json'),
        JSON.stringify({
            default: workspace,
            workspaces: {
                [workspace]: {
                    format: '4',
                },
            },
        }),
    );
    writeSettings(tempDir, {
        finalization: {
            enabled: true,
            autoBump: true,
            versionPath: '.magicspec/.version',
        },
    });
    fs.writeFileSync(path.join(designDir, '.version'), version);
    fs.mkdirSync(path.join(wsDir, 'memory'), {
        recursive: true,
    });
    fs.writeFileSync(path.join(wsDir, 'memory', 'state.md'), '# State\n\n- Next: none\n');
    return {
        designDir,
        wsDir,
        versionPath: path.join(designDir, '.version'),
        finalizePath: path.join(tempDir, 'skills', 'magicspec', 'scripts', 'finalize.js'),
    };
};

// Writes the task file of the first milestone, the document a `task` finalization counts.
const writeTaskFile = (wsDir, ...tasks) => {
    const file = path.join(wsDir, 'stack', 'node', 'tasks', 'M1.md');
    fs.mkdirSync(path.dirname(file), {
        recursive: true,
    });
    fs.writeFileSync(
        file,
        [
            '# M1',
            ...tasks.map((id) => `\n## ${id} — Work\n\n- Priority: must`),
            '',
        ].join('\n'),
    );
};

// Commits the fixture so HEAD exists and the working tree starts clean —
// finalize reads the diff against HEAD, so a dirty baseline would blur
// which change the assertion is actually about.
const commitFixture = (tempDir) => {
    execSync('git add -A', {
        cwd: tempDir,
        stdio: 'ignore',
    });
    execSync('git commit -m "fixture"', {
        cwd: tempDir,
        stdio: 'ignore',
    });
};

// Writes a minimal `l1-core.md` spec with a Canonical References entry for
// `src/`, used by the gitignore-parity fixtures.
// The memory map of a document set, one row per [address, path]; the caller registers the workspace.
const writeMapSet = (dir, workspace, rows = []) => {
    const memory = path.join(dir, '.magicspec', workspace, 'memory');
    fs.mkdirSync(memory, {
        recursive: true,
    });
    const table = rows.map(
        ([address, held, names = '—']) => `| ${address} | ${held} | ${names} | — |`,
    );
    fs.writeFileSync(
        path.join(memory, 'map.md'),
        [
            '# Map',
            '',
            '| Address | Where (path) | API | Provides |',
            '| --- | --- | --- | --- |',
            ...table,
            '',
        ].join('\n'),
    );
};

// require()s update-state.js and creates a plain single-workspace fixture
// in one step — the pairing every autoProgress/computeProgress test (§7e)
// starts with.
const requireUpdateState = (tempDir) => {
    const { updateState } = requireFromFixture(tempDir, 'update-state.js');
    return {
        updateState,
        wsDir: makeWorkspace(tempDir),
    };
};

// Same pairing, but with a tasks/ directory too — for the computeProgress
// test that needs a phase file alongside TASKS.md.
const requireUpdateStateWithTasks = (tempDir) => {
    const { updateState } = requireFromFixture(tempDir, 'update-state.js');
    return {
        updateState,
        ...makeWorkspaceWithTasks(tempDir),
    };
};

// Runs autoProgress and reads back STATE.md — the "recompute, then
// inspect" tail shared by every autoProgress assertion in §7e. `patch` is
// the field-patch object forwarded as updateState's 2nd argument, for the
// one test that recomputes progress alongside a field write.
const autoProgressState = (updateState, wsDir, patch = {}) => {
    updateState(wsDir, patch, {
        autoProgress: true,
    });
    return fs.readFileSync(path.join(wsDir, 'STATE.md'), 'utf8');
};

// Runs `fn` and returns everything it sent to stderr through console.warn —
// the shared tail of the update-state tests that assert on what the script
// announces (line-cap guard, section creation).
const warnedBy = (fn) => {
    const original = console.warn;
    const messages = [];
    console.warn = (...args) => messages.push(args.join(' '));
    try {
        fn();
    } finally {
        console.warn = original;
    }
    return messages;
};

// Writes a file at tempDir/rel (POSIX-style relative path), creating
// parent directories as needed. Shared by fixtures that build an ad hoc
// file tree rather than a full .magicspec/ workspace (§15, §18).
const writeTreeFile = (tempDir, rel, body) => {
    const abs = path.join(tempDir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), {
        recursive: true,
    });
    fs.writeFileSync(abs, body);
};

// Runs check-prerequisites.js against tempDir with the given flags and
// returns the parsed --json result.
const runCheckPrerequisites = (tempDir, ...extraArgs) => {
    const scriptPath = path.join(
        tempDir,
        'skills',
        'magicspec',
        'scripts',
        'check-prerequisites.js',
    );
    const output = execSync(`node "${scriptPath}" --json ${extraArgs.join(' ')}`.trim(), {
        cwd: tempDir,
        encoding: 'utf8',
    });
    return JSON.parse(output);
};

// A session a host recorded under a temp folder: the environment that names it, and the writer of
// its log. Each answer is a context in tokens, or `{ tokens, side: true }` for one of a subagent.
const hostRecord = (dir) => {
    const id = 'recorded-session-1';
    return {
        env: {
            CLAUDECODE: '1',
            CLAUDE_CODE_SESSION_ID: id,
            CLAUDE_CONFIG_DIR: path.join(dir, 'host'),
        },
        write: (...answers) =>
            writeTreeFile(
                dir,
                `host/projects/any/${id}.jsonl`,
                answers
                    .map((a) =>
                        typeof a === 'number'
                            ? {
                                  tokens: a,
                              }
                            : a,
                    )
                    .map(({ tokens, side = false }) =>
                        JSON.stringify({
                            type: 'assistant',
                            isSidechain: side,
                            message: {
                                model: 'claude-opus-9',
                                usage: {
                                    cache_read_input_tokens: tokens,
                                },
                            },
                        }),
                    )
                    .join('\n'),
            ),
    };
};

module.exports = {
    ROOT,
    TESTS_DIR,
    scriptsDir,
    devScriptsDir,
    scaffoldTempDirs,
    copyDirShallow,
    initGitFixture,
    commitAllInFixture,
    createTempWorkspace,
    requireFromFixture,
    cleanup,
    removeLink,
    antiPatternLines,
    loadChangelogWriter,
    generateChecksums,
    runEngineMetaCheck,
    copyStateTemplate,
    copyTemplates,
    makeWorkspace,
    makeWorkspaceWithTasks,
    createFinalizeFixture,
    writeTaskFile,
    commitFixture,
    writeMapSet,
    requireUpdateState,
    requireUpdateStateWithTasks,
    autoProgressState,
    warnedBy,
    writeTreeFile,
    hostRecord,
    runCheckPrerequisites,
};
