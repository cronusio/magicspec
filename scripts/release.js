// @ts-check
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════════════════════
// ENGINE RELEASE AUTOMATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Validates, tags and pushes a new engine release; the tag push triggers the GitHub
 * Actions release workflow, so the script publishes only when it is told to.
 *
 *   node scripts/release.js          prints the plan and the blockers; changes nothing
 *   node scripts/release.js --yes    runs the QA gate, update-engine-meta and the sync, commits what they
 *                                    changed, pushes the branch, waits for the test run of the
 *                                    pushed commit, and only after it succeeded checks the tag
 *                                    (scripts/release-set.js), tags and pushes the tag
 *   node scripts/release.js --help   this text
 */

const USAGE = `Usage: node scripts/release.js [--yes]

  (no option)  Print the release plan and what blocks it; change nothing.
  --yes        Publish: QA gate, update-engine-meta and sync, one release commit of what they changed,
               a push of the current branch, a wait for the test run of that commit,
               the tag check, the tag and its push. The tag push starts the GitHub
               Release workflow and cannot be recalled. A failed or unfinished test run
               stops with the branch pushed and no tag; a later --yes on the same commit
               tags it once its run has succeeded.
  --help       Show this text.`;

function log(msg) {
    console.log(`\x1b[36m[RELEASE]\x1b[0m ${msg}`);
}
function success(msg) {
    console.log(`\x1b[32m[SUCCESS]\x1b[0m ${msg}`);
}
function error(msg) {
    console.error(`\x1b[31m[ERROR]\x1b[0m ${msg}`);
    process.exit(1);
}

const ROOT_DIR = path.resolve(__dirname, '..');
const VERSION_FILE = path.join(ROOT_DIR, 'skills/magicspec/.version');
const CHANGELOG_FILE = path.join(ROOT_DIR, 'CHANGELOG.md');

// ───────────────────────────────────────────────────────────────────────────
// Arguments
// ───────────────────────────────────────────────────────────────────────────

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    process.exit(0);
}
const unknown = argv.filter((a) => a !== '--yes');
if (unknown.length > 0) {
    console.error(`HALT: Unknown argument '${unknown[0]}'.\n${USAGE}`);
    process.exit(2);
}
const publish = argv.includes('--yes');

// ───────────────────────────────────────────────────────────────────────────
// Git helpers (argument lists, never a shell string)
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string[]} args - Arguments for git.
 * @returns {string} Trimmed stdout.
 * @throws {Error} When git exits non-zero.
 */
function git(args) {
    return execFileSync('git', args, {
        cwd: ROOT_DIR,
        encoding: 'utf8',
    }).trim();
}

/**
 * @param {string[]} args - Arguments for git.
 * @returns {boolean} True when git exits 0.
 */
function gitOk(args) {
    try {
        git(args);
        return true;
    } catch {
        return false;
    }
}

/**
 * Where to watch the release workflow: the Actions page of origin when origin is a GitHub
 * repository, otherwise the GitHub CLI command that lists the run.
 *
 * @returns {string} A web address or a command.
 */
function releaseRunHint() {
    let remote = '';
    try {
        remote = git([
            'remote',
            'get-url',
            'origin',
        ]);
    } catch {
        /* no origin: the command below still works where gh knows the repository */
    }
    const repo = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(remote)?.[1];
    return repo
        ? `https://github.com/${repo}/actions/workflows/release.yml`
        : 'gh run list --workflow release.yml --limit 1';
}

// ───────────────────────────────────────────────────────────────────────────
// The Test Run of the Pushed Commit
// ───────────────────────────────────────────────────────────────────────────

/** How long the release waits for the test run, and for that run to appear at all. */
const WAIT_LIMIT_MS = 60 * 60 * 1000;
const NO_RUN_LIMIT_MS = 10 * 60 * 1000;
const POLL_MS = 30 * 1000;

/**
 * Blocks the process for a while; the release is a sequential script with nothing else to do.
 *
 * @param {number} ms - Milliseconds.
 */
function sleep(ms) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * @typedef {{status: string, conclusion: string, url: string}} TestRun
 */

/**
 * Asks the GitHub CLI for the newest test.yml run of a pushed commit.
 *
 * @param {string} sha - The pushed commit.
 * @returns {{ error: string } | { run: TestRun | null }} The run (null before one started), or why
 *   the CLI could not say.
 */
function listTestRun(sha) {
    const answer = spawnSync(
        'gh',
        [
            'run',
            'list',
            '--workflow',
            'test.yml',
            '--commit',
            sha,
            '--event',
            'push',
            '--limit',
            '1',
            '--json',
            'status,conclusion,url',
        ],
        {
            cwd: ROOT_DIR,
            encoding: 'utf8',
        },
    );
    if (answer.status !== 0) {
        return {
            error: `The GitHub CLI could not list the test runs (${String(answer.stderr || answer.error).trim()})`,
        };
    }
    /** @type {TestRun[]} */
    const runs = JSON.parse(answer.stdout || '[]');
    return {
        run: runs[0] ?? null,
    };
}

/**
 * What one look at the test run says: a verdict, or null to keep waiting.
 *
 * @param {TestRun | null} run - The newest run, null before one started.
 * @param {number} elapsed - Milliseconds since the wait began.
 * @returns {string | null} `success`, why the release must not be tagged, or null.
 */
function testRunVerdict(run, elapsed) {
    if (run?.status === 'completed') {
        return run.conclusion === 'success'
            ? 'success'
            : `The test run ended with '${run.conclusion}' (${run.url})`;
    }
    if (!run && elapsed > NO_RUN_LIMIT_MS) {
        return 'No test run started for the pushed commit (test.yml runs on pushes to master)';
    }
    if (elapsed > WAIT_LIMIT_MS) {
        return `The test run did not finish within ${WAIT_LIMIT_MS / 60000} minutes`;
    }
    return null;
}

/**
 * Waits for the test.yml run of a pushed commit to complete, asking the GitHub CLI.
 *
 * @param {string} sha - The pushed commit.
 * @returns {string} `success`, or why the release must not be tagged.
 */
function waitForTestRun(sha) {
    const started = Date.now();
    for (;;) {
        const listed = listTestRun(sha);
        if ('error' in listed) return listed.error;
        const verdict = testRunVerdict(listed.run, Date.now() - started);
        if (verdict !== null) return verdict;
        sleep(POLL_MS);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// 1. Facts
// ───────────────────────────────────────────────────────────────────────────

if (!fs.existsSync(VERSION_FILE)) error('skills/magicspec/.version missing');
const version = fs.readFileSync(VERSION_FILE, 'utf-8').trim();
const tagName = `v${version}`;
const blockers = [];

let branch = '';
try {
    branch = git([
        'branch',
        '--show-current',
    ]);
} catch {
    /* not a repository: reported below */
}
if (!branch) blockers.push('HEAD is not on a branch (detached or not a repository)');

const pending = (() => {
    try {
        return git([
            'status',
            '--porcelain',
        ])
            .split('\n')
            .filter(Boolean);
    } catch {
        return [];
    }
})();
if (pending.length > 0) {
    blockers.push(
        `the working tree is not clean (${pending.length} change(s); first: ${pending[0]}); commit or stash them so the release commit holds only what the release steps change`,
    );
}

if (fs.existsSync(CHANGELOG_FILE)) {
    const changelog = fs.readFileSync(CHANGELOG_FILE, 'utf-8');
    if (!changelog.includes(`## [${version}]`)) {
        blockers.push(`CHANGELOG.md has no entry for [${version}]`);
    }
} else {
    log('Warning: CHANGELOG.md missing.');
}

// The security policy promises fixes to the line being released: its supported-versions table must say so.
try {
    execFileSync(
        process.execPath,
        [
            path.join(__dirname, 'check-security-policy.js'),
            '--version',
            version,
        ],
        {
            cwd: ROOT_DIR,
            encoding: 'utf8',
            stdio: 'pipe',
        },
    );
} catch (failure) {
    const detail = String(failure.stderr || failure.message)
        .trim()
        .split(/\r?\n/)
        .map((line) => line.replace(/^\[BLOCKED\] /, ''))
        .join('; ');
    blockers.push(`the security policy does not match this release: ${detail}`);
}

if (
    gitOk([
        'rev-parse',
        '--verify',
        '--quiet',
        `refs/tags/${tagName}`,
    ])
) {
    blockers.push(
        `tag ${tagName} already exists locally; bump the version or delete the tag deliberately`,
    );
}

// The release waits for the test run of the pushed commit through the GitHub CLI.
if (
    publish &&
    spawnSync(
        'gh',
        [
            '--version',
        ],
        {
            encoding: 'utf8',
        },
    ).status !== 0
) {
    blockers.push(
        'the GitHub CLI `gh` is not available: the release waits for the test run of the pushed commit through it',
    );
}

// ───────────────────────────────────────────────────────────────────────────
// 2. Plan (the default) or refusal
// ───────────────────────────────────────────────────────────────────────────

log(`Release plan for ${tagName}${publish ? '' : ' (nothing is changed without --yes)'}:`);
log(`  branch:    ${branch || '(none)'} → origin/${branch || '?'}`);
log(`  version:   ${version} (skills/magicspec/.version)`);
log(
    '  checked:   CHANGELOG.md entry, supported-versions table of SECURITY.md, clean tree, free tag',
);
log(
    '  steps:     QA gate (node tests/engine.js) → update-engine-meta + sync → release commit of what they changed → push branch → wait for its test.yml run → tag check → tag → push tag',
);
for (const b of blockers) console.error(`\x1b[31m[BLOCKED]\x1b[0m ${b}`);

if (!publish) {
    log(
        blockers.length === 0
            ? 'Ready. Run with --yes to publish.'
            : 'Not ready: resolve the blockers above.',
    );
    process.exit(blockers.length === 0 ? 0 : 1);
}
if (blockers.length > 0) error('Refusing to publish: resolve the blockers above.');

// ───────────────────────────────────────────────────────────────────────────
// 3. Publish
// ───────────────────────────────────────────────────────────────────────────

log('Running engine tests (QA Gate)...');
try {
    execFileSync(
        process.execPath,
        [
            'tests/engine.js',
        ],
        {
            stdio: 'inherit',
            cwd: ROOT_DIR,
        },
    );
} catch {
    error('Engine tests failed. Fix issues before releasing.');
}

log('Synchronizing metadata and documentation...');
try {
    // The executor gives the engine its environment and runs update-engine-meta. `sync` is a maintenance
    // orchestrator (scripts/sync.js) with no engine counterpart, so it is started directly.
    execFileSync(
        process.execPath,
        [
            'skills/magicspec/scripts/executor.js',
            'update-engine-meta',
        ],
        {
            stdio: 'inherit',
            cwd: ROOT_DIR,
        },
    );
    execFileSync(
        process.execPath,
        [
            'scripts/sync.js',
        ],
        {
            stdio: 'inherit',
            cwd: ROOT_DIR,
        },
    );
} catch {
    error('Metadata synchronization failed.');
}

const releasedVersion = fs.readFileSync(VERSION_FILE, 'utf-8').trim();
if (releasedVersion !== version) {
    error(
        `update-engine-meta moved the version ${version} → ${releasedVersion} during the release; the changelog entry and the tag would disagree. Nothing was committed, tagged or pushed.`,
    );
}

log('Committing release artifacts...');
try {
    // The tree was clean at the start, so everything changed now came from the steps above.
    if (
        git([
            'status',
            '--porcelain',
        ])
    ) {
        git([
            'add',
            '-A',
        ]);
        git([
            'commit',
            '-m',
            `chore(release): ${tagName}`,
        ]);
    } else {
        log('Working tree clean. No new changes to commit.');
    }
} catch (e) {
    error(`Could not commit the release artifacts: ${e.message}`);
}

log(`Pushing ${branch} to origin...`);
try {
    git([
        'push',
        'origin',
        branch,
    ]);
} catch {
    error('Failed to push to origin. Verify git configuration and network.');
}

const sha = git([
    'rev-parse',
    'HEAD',
]);
log(`Waiting for the test run of ${sha.slice(0, 12)} (test.yml)...`);
const outcome = waitForTestRun(sha);
if (outcome !== 'success') {
    error(
        `${outcome}. ${branch} is pushed and nothing is tagged; once the run of ${sha.slice(0, 12)} has succeeded, run this release again to tag it.`,
    );
}

log(`Checking the tag ${tagName}...`);
const tagCheck = spawnSync(
    process.execPath,
    [
        path.join(__dirname, 'release-set.js'),
        tagName,
    ],
    {
        cwd: ROOT_DIR,
        encoding: 'utf8',
    },
);
if (tagCheck.status !== 0) {
    error(`The tag check refused ${tagName}:\n${tagCheck.stderr.trim()}\nNothing was tagged.`);
}

log(`Creating tag ${tagName}...`);
try {
    git([
        'tag',
        '-a',
        tagName,
        '-m',
        `${tagName} Release`,
    ]);
} catch (e) {
    error(`Could not create tag ${tagName}: ${e.message}`);
}

log(`Pushing ${tagName} to origin...`);
try {
    git([
        'push',
        'origin',
        tagName,
    ]);
} catch {
    error(`Failed to push ${tagName} to origin. Verify git configuration and network.`);
}

success(`${tagName} release initiated successfully!`);
log(`Verify the build: ${releaseRunHint()}`);
