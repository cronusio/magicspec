// @ts-check
'use strict';

const { test, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { once } = require('node:events');
const { spawn, spawnSync } = require('node:child_process');
const { cleanup } = require('./lib/base');
const { shippedRoot, treeDigest } = require('./lib/sim');

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE — the installed engine replaced by a published one
// ═══════════════════════════════════════════════════════════════════════════
//
// The repository's addresses are answered by a stub of `fetch` that a preloaded file installs, so
// the command runs as a person runs it and nothing leaves the machine.

const REPOSITORY = 'https://github.com/cronusio/magicspec';
const ENGINE = '.claude/skills/magicspec';
const INSTALLED = '4.0.1';
const RELEASED = '4.0.2';
const MAIN = '4.0.10';

/**
 * A ZIP archive with every second file stored and the others deflated.
 *
 * @param {Record<string, Buffer>} files - Content by name.
 * @returns {Buffer}
 */
function zipOf(files) {
    const locals = [];
    const directory = [];
    let offset = 0;
    Object.entries(files).forEach(([name, data], i) => {
        const method = i % 2 === 0 ? 8 : 0;
        const packed = method === 8 ? zlib.deflateRawSync(data) : data;
        const label = Buffer.from(name);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(method, 8);
        local.writeUInt32LE(packed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(label.length, 26);
        const entry = Buffer.alloc(46);
        entry.writeUInt32LE(0x02014b50, 0);
        entry.writeUInt16LE(method, 10);
        entry.writeUInt32LE(packed.length, 20);
        entry.writeUInt32LE(data.length, 24);
        entry.writeUInt16LE(label.length, 28);
        entry.writeUInt32LE(offset, 42);
        locals.push(local, label, packed);
        directory.push(entry, label);
        offset += 30 + label.length + packed.length;
    });
    const listing = Buffer.concat(directory);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(Object.keys(files).length, 8);
    end.writeUInt16LE(Object.keys(files).length, 10);
    end.writeUInt32LE(listing.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([
        ...locals,
        listing,
        end,
    ]);
}

/** The shipped engine as content by name, read once. */
const shipped = (() => {
    /** @type {Record<string, Buffer>|null} */
    let files = null;
    return () => {
        if (files) return files;
        files = {};
        const root = path.join(shippedRoot, 'skills', 'magicspec');
        for (const rel of /** @type {string[]} */ (
            fs.readdirSync(root, {
                recursive: true,
            })
        )) {
            const file = path.join(root, rel);
            if (fs.statSync(file).isFile())
                files[rel.split(path.sep).join('/')] = fs.readFileSync(file);
        }
        return files;
    };
})();

/**
 * An engine of another version whose manifest is true to it.
 *
 * @param {string} version
 * @param {{add?: Record<string, string>, drop?: string[]}} [differs]
 * @returns {Record<string, Buffer>}
 */
function engineOf(version, { add = {}, drop = [] } = {}) {
    const files = {
        ...shipped(),
        '.version': Buffer.from(version),
    };
    const manifest = JSON.parse(files['.checksums'].toString());
    // The manifest is made anew: in a working copy under change the shipped one may be behind.
    for (const name of Object.keys(manifest)) if (!files[name]) delete manifest[name];
    for (const [name, text] of Object.entries(add)) files[name] = Buffer.from(text);
    for (const name of drop) {
        delete files[name];
        delete manifest[name];
    }
    for (const [name, data] of Object.entries(files)) {
        if (name === '.version' || name === '.checksums') continue;
        manifest[name] = crypto.createHash('sha256').update(data).digest('hex');
    }
    files['.checksums'] = Buffer.from(JSON.stringify(manifest, null, 2));
    return files;
}

/** @param {string} root @param {Record<string, Buffer>} files */
function writeFiles(root, files) {
    for (const [name, data] of Object.entries(files)) {
        const file = path.join(root, name);
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        fs.writeFileSync(file, data);
    }
}

/** The name of a published file in the archive, under its one top folder. */
const inArchive = (files, top) =>
    Object.fromEntries([
        [
            `${top}/README.md`,
            Buffer.from('not the engine'),
        ],
        ...Object.entries(files).map(([name, data]) => [
            `${top}/skills/magicspec/${name}`,
            data,
        ]),
    ]);

// What is published is the same for every case, and packed once.
const publishedRelease = () =>
    engineOf(RELEASED, {
        add: {
            'references/new-module.md': '# New\n',
        },
        drop: [
            'templates/design-system.md',
        ],
    });
const shelf = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-published-'));
/** @type {Map<string, string>} */
const packed = new Map();
/**
 * @param {string} name - The archive, packed the first time it is asked for.
 * @param {() => Record<string, Buffer>} files
 * @returns {string} Its path.
 */
function archive(name, files) {
    if (!packed.has(name)) {
        const file = path.join(shelf, `${name}.zip`);
        fs.writeFileSync(file, zipOf(files()));
        packed.set(name, file);
    }
    return /** @type {string} */ (packed.get(name));
}
const releaseArchive = () =>
    archive('release', () => inArchive(publishedRelease(), `magicspec-v${RELEASED}`));
const mainArchive = () => archive('main', () => inArchive(engineOf(MAIN), 'magicspec-master'));

/**
 * The preloaded file: answers from a table, notes what was asked, and does one thing to the first
 * copy whose target ends in a path — fails it, alters what arrives, or asks for the end of the command
 * there, as a host does: the process it started is told, and time passes before the next file. With
 * `lasts` a failure meets every such copy, and with `beside` only while that file is there. A folder
 * whose path holds a given text cannot be removed; an entry that `stays` outlasts every removal, its
 * own and that of a folder it is in, which goes but for it. A script that is held at its start, or a copy
 * that is to `wait`, says so in one file and goes on when another is there. A failure may `plant` a link where the
 * file would have gone, and what `stays` is then that link. With `noLinks` no link can be made.
 */
const STUB = `
const fs = require('node:fs');
const { answers, log, copy: harm, held, stays, noLinks, hold } = JSON.parse(fs.readFileSync(process.env.UPDATE_STUB, 'utf8'));
const slashed = (file) => String(file).replaceAll('\\\\', '/');
const waitFor = ({ there, go }) => {
    if (fs.existsSync(go)) return;
    fs.writeFileSync(there, '');
    // A case that failed lets nothing go: what it held must end all the same.
    for (let left = 1000; left > 0 && !fs.existsSync(go); left--)
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
};
// A body whose connection ends after its first bytes, as the runtime reports one.
const broken = () => {
    let sent = false;
    return new ReadableStream({
        pull(body) {
            if (!sent) body.enqueue(new Uint8Array([80, 75, 3, 4]));
            else body.error(Object.assign(new TypeError('terminated'), { cause: { code: 'UND_ERR_SOCKET' } }));
            sent = true;
        },
    });
};
globalThis.fetch = async (url, { redirect = 'follow' } = {}) => {
    for (;;) {
        fs.appendFileSync(log, url + '\\n');
        const answer = answers[url];
        if (!answer) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
        if (answer.location && redirect === 'follow') {
            url = answer.location;
            continue;
        }
        const whole = () => (answer.file ? fs.readFileSync(answer.file) : (answer.text ?? null));
        const response = new Response(answer.breaks ? broken() : whole(), {
            status: answer.status ?? 200,
            headers: answer.location ? { location: answer.location } : {},
        });
        return Object.defineProperty(response, 'url', { value: url });
    }
};
if (harm) {
    const copy = fs.copyFileSync;
    let left = 1;
    fs.copyFileSync = (from, to, ...rest) => {
        if (
            left === 0 ||
            !new RegExp(harm.at).test(slashed(to)) ||
            (harm.beside && !fs.existsSync(harm.beside))
        )
            return copy(from, to, ...rest);
        if (!harm.lasts) left--;
        if (harm.wait) waitFor(harm.wait);
        if (harm.plant) fs.symlinkSync(harm.plant, to);
        if (harm.fail) throw new Error(harm.fail);
        if (harm.signal) {
            process.kill(process.platform === 'win32' ? process.pid : process.ppid, harm.signal);
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
        }
        copy(from, to, ...rest);
        if (harm.append) fs.appendFileSync(to, harm.append);
    };
}
if (held) {
    const remove = fs.rmSync;
    fs.rmSync = (dir, ...rest) => {
        if (slashed(dir).includes(held))
            throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
        return remove(dir, ...rest);
    };
}
const refused = (code) => {
    throw Object.assign(new Error(code + ': refused for this case'), { code });
};
if (stays) {
    const { rmSync, unlinkSync, rmdirSync } = fs;
    const lasting = () => fs.existsSync(stays) && (!harm?.plant || fs.lstatSync(stays).isSymbolicLink());
    const around = (entry) => {
        if (entry === stays) return;
        if (!stays.startsWith(entry + '/')) return rmSync(entry, { recursive: true, force: true });
        for (const name of fs.readdirSync(entry)) around(entry + '/' + name);
    };
    fs.rmSync = (file, ...rest) => {
        const entry = slashed(file);
        const above = entry === stays || stays.startsWith(entry + '/');
        if (!above || !lasting()) return rmSync(file, ...rest);
        around(entry);
        refused('EBUSY');
    };
    // Some releases of the runtime remove through these from within rmSync: they refuse only what lasts.
    fs.unlinkSync = (file) =>
        slashed(file) === stays && lasting() ? refused('EBUSY') : unlinkSync(file);
    fs.rmdirSync = (dir) => (slashed(dir) === stays && lasting() ? refused('EBUSY') : rmdirSync(dir));
}
if (hold && new RegExp(hold.script).test(slashed(process.argv[1]))) waitFor(hold);
if (noLinks) fs.symlinkSync = () => refused('EPERM');
`;
/** The one file at which a case breaks, alters or ends a replacement: many are copied before it. */
const HALF_WAY = `${ENGINE}/workflows/spec\\.md$`;

/**
 * A project with an installed engine, set up for the hosts named.
 *
 * @param {{version?: string, hosts?: string|null}} [options]
 */
function project({ version = INSTALLED, hosts = 'claude' } = {}) {
    const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'magic-update-')));
    const root = path.join(dir, 'project');
    const engine = path.join(root, ENGINE);
    writeFiles(engine, engineOf(version));
    const stub = path.join(dir, 'stub.cjs');
    let calls = 0;
    const log = path.join(dir, 'asked.log');
    // A command ended half-way leaves its temporary folder: it goes with the fixture.
    const temp = path.join(dir, 'temp');
    fs.mkdirSync(temp);
    fs.writeFileSync(stub, STUB);
    fs.writeFileSync(log, '');

    /**
     * @param {string[]} args
     * @param {{answers?: object, copy?: {at: string, fail?: string, append?: string, signal?: string, lasts?: boolean, beside?: string, plant?: string, wait?: {there: string, go: string}}, held?: string, stays?: string, noLinks?: boolean, hold?: {script: string, there: string, go: string}}} [setup]
     * @param {string} [through]
     * @returns {[string, string[], {cwd: string, env: NodeJS.ProcessEnv}]} What starts the command.
     */
    const call = (args, { answers, ...harms } = {}, through = ENGINE) => {
        // A table of its own for each command: two of them may run at once.
        const table = path.join(dir, `stub-${++calls}.json`);
        fs.writeFileSync(
            table,
            JSON.stringify({
                answers: {
                    [`${REPOSITORY}/releases/latest`]: {
                        status: 302,
                        location: `${REPOSITORY}/releases/tag/v${RELEASED}`,
                    },
                    [`${REPOSITORY}/releases/tag/v${RELEASED}`]: {
                        text: 'the page of the release',
                    },
                    [`${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`]: {
                        file: releaseArchive(),
                    },
                    [`${REPOSITORY}/raw/master/skills/magicspec/.version`]: {
                        text: `${MAIN}\n`,
                    },
                    [`${REPOSITORY}/archive/refs/heads/master.zip`]: {
                        file: mainArchive(),
                    },
                    ...answers,
                },
                log,
                ...harms,
            }),
        );
        return [
            process.execPath,
            [
                `${through}/scripts/executor.js`,
                ...args,
            ],
            {
                cwd: root,
                env: {
                    ...process.env,
                    NODE_OPTIONS: `--require "${stub.replaceAll('\\', '/')}"`,
                    UPDATE_STUB: table,
                    TMPDIR: temp,
                    TEMP: temp,
                    TMP: temp,
                },
            },
        ];
    };
    /** @param {Parameters<typeof call>} asked */
    const run = (...asked) => {
        const [command, args, options] = call(...asked);
        const result = spawnSync(command, args, {
            ...options,
            encoding: 'utf8',
        });
        return {
            status: result.status,
            // The line that names the copy goes to the standard error, before the report.
            out: `${result.stderr}${result.stdout}`,
        };
    };
    /**
     * Starts the command as a terminal does, at the head of a group of its own where there is one.
     *
     * @param {Parameters<typeof call>} asked
     */
    const start = (...asked) => {
        const [command, args, options] = call(...asked);
        const child = spawn(command, args, {
            ...options,
            detached: process.platform !== 'win32',
            windowsHide: true,
        });
        let out = '';
        for (const stream of [
            child.stderr,
            child.stdout,
        ])
            stream.on('data', (data) => {
                out += data;
            });
        const ended = once(child, 'close').then(([status, signal]) => ({
            status,
            signal,
            out,
        }));
        return {
            pid: /** @type {number} */ (child.pid),
            ended,
        };
    };
    if (hosts !== null) {
        const init = run([
            'init',
            ...(hosts
                ? [
                      `--host=${hosts}`,
                  ]
                : []),
        ]);
        assert.strictEqual(init.status, 0, init.out);
    }
    return {
        dir,
        root,
        engine,
        run,
        start,
        asked: () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean),
        version: () => fs.readFileSync(path.join(engine, '.version'), 'utf8').trim(),
        temp: () => fs.readdirSync(temp),
        restore: () => {
            cleanup(engine);
            writeFiles(engine, engineOf(version));
        },
        drop: () => cleanup(dir),
    };
}

/** The engine folder as the digests of its files. */
const digestOf = (/** @type {Record<string, Buffer>} */ files) =>
    Object.fromEntries(
        Object.entries(files).map(([name, data]) => [
            name,
            crypto.createHash('sha256').update(data).digest('hex'),
        ]),
    );
const filesIn = (/** @type {string} */ dir) =>
    Object.fromEntries(Object.entries(treeDigest(dir)).filter(([, digest]) => digest !== 'dir'));

/** @param {number} time - Milliseconds. */
const pass = (time) => new Promise((done) => setTimeout(done, time));

/**
 * @param {string} file
 * @param {Promise<{out: string}>} ended - The end of the program that is to write it.
 * @returns {Promise<void>} Once the file is there.
 * @throws {Error} When the program ended without it.
 */
async function appears(file, ended) {
    let over = null;
    ended.then((end) => {
        over = end;
    });
    while (!fs.existsSync(file)) {
        if (over) throw new Error(`${path.basename(file)} never came: ${over.out}`);
        await pass(20);
    }
}

/** The two files by which a program that is held says so, and is let go. */
const gateOf = (/** @type {ReturnType<typeof project>} */ p) => ({
    there: path.join(p.dir, 'there'),
    go: path.join(p.dir, 'go'),
});
/** The file that keeps an engine to one update. */
const lockOf = (/** @type {ReturnType<typeof project>} */ p) =>
    path.join(path.dirname(p.engine), '.magicspec-update.lock');

/**
 * The links of a folder and where each leads, none of them followed.
 *
 * @param {string} dir
 * @returns {Record<string, string>}
 */
const linksIn = (dir) =>
    Object.fromEntries(
        fs
            .readdirSync(dir, {
                recursive: true,
                withFileTypes: true,
            })
            .filter((entry) => entry.isSymbolicLink())
            .map((entry) => path.join(entry.parentPath, entry.name))
            .map((link) => [
                path.relative(dir, link).split(path.sep).join('/'),
                fs.readlinkSync(link),
            ]),
    );

/**
 * Puts links into an engine folder that lead out of it: to a folder, to a file and nowhere, as an
 * editor leaves for an open file, and one in the place of a file of the engine.
 *
 * @param {ReturnType<typeof project>} p
 * @returns {{links: Record<string, string>, outside: string, refused: string[]}} The links that
 *   could be made, the folder they lead to, and those the system refused.
 */
function linksOut(p) {
    const outside = path.join(p.dir, 'outside');
    writeFiles(outside, {
        'folder/inner.md': Buffer.from('inner'),
        'file.md': Buffer.from('file'),
        'altered.md': Buffer.from('altered'),
    });
    fs.rmSync(path.join(p.engine, 'SKILL.md'));
    const refused = [];
    for (const [name, target, type] of /** @type {[string, string, 'junction'|'file'][]} */ ([
        [
            'references/to-folder',
            path.join(outside, 'folder'),
            'junction',
        ],
        [
            'references/to-file.md',
            path.join(outside, 'file.md'),
            'file',
        ],
        [
            'references/.#context.md',
            'person@machine.4711',
            'file',
        ],
        [
            'SKILL.md',
            path.join(outside, 'altered.md'),
            'file',
        ],
    ])) {
        try {
            fs.symlinkSync(target, path.join(p.engine, name), type);
        } catch {
            refused.push(name);
        }
    }
    return {
        links: linksIn(p.engine),
        outside,
        refused,
    };
}

module.exports = () => {
    after(() => cleanup(shelf));

    test('update installs a newer release whole, keeps the previous engine, runs init for the host in use and for no other, and a second run changes nothing (bootstrap.9)', () => {
        const p = project();
        try {
            const rule = path.join(p.root, '.claude/rules/magicspec.md');
            fs.appendFileSync(rule, 'text of an earlier engine\n');
            // A second skills folder is a link: it names no host, and must still lead to the engine.
            const link = path.join(p.root, '.agents/skills/magicspec');
            fs.mkdirSync(path.dirname(link), {
                recursive: true,
            });
            fs.symlinkSync(p.engine, link, 'junction');
            const before = filesIn(p.engine);

            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 0, out);
            assert.deepStrictEqual(
                filesIn(p.engine),
                digestOf(publishedRelease()),
                'the folder holds the release, file for file, and nothing of the old engine',
            );
            assert.match(out, /The engine is now 4\.0\.2, from the latest release \(was 4\.0\.1\)/);
            const kept = /kept\s+(\S+)\//.exec(out)?.[1];
            assert.strictEqual(kept, '.magicspec/.cache/engines/4.0.1');
            assert.deepStrictEqual(filesIn(path.join(p.root, String(kept))), before);
            assert.ok(
                !fs.readFileSync(rule, 'utf8').includes('earlier engine'),
                'the rule follows',
            );
            assert.ok(!fs.existsSync(path.join(p.root, 'AGENTS.md')), 'no rule for another host');
            assert.ok(fs.existsSync(path.join(link, 'references/new-module.md')), 'the link holds');
            assert.match(out, /Next: \/magicspec analyze — deep reasoning\s*$/);

            const after = treeDigest(p.root);
            const again = p.run([
                'update',
            ]);
            assert.strictEqual(again.status, 0);
            assert.match(again.out, /The engine is current: 4\.0\.2/);
            assert.ok(!again.out.includes('Next:'), 'nothing replaced names no step');
            assert.deepStrictEqual(treeDigest(p.root), after);
        } finally {
            p.drop();
        }
    });

    test('update restores an engine of the released version that was altered, and keeps the altered one beside an earlier copy (bootstrap.9)', () => {
        const p = project({
            version: RELEASED,
        });
        try {
            const file = path.join(p.engine, 'SKILL.md');
            const original = fs.readFileSync(file, 'utf8');
            const altered = `${original}\nmine\n`;
            fs.writeFileSync(file, altered);
            const earlier = path.join(p.root, '.magicspec/.cache/engines/4.0.2');
            writeFiles(earlier, {
                'SKILL.md': Buffer.from('earlier'),
            });
            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 0, out);
            assert.strictEqual(fs.readFileSync(file, 'utf8'), original);
            assert.match(out, /altered\s+in the previous engine 1 file\(s\) differ.*SKILL\.md/);
            assert.strictEqual(fs.readFileSync(path.join(earlier, 'SKILL.md'), 'utf8'), 'earlier');
            assert.strictEqual(
                fs.readFileSync(path.join(`${earlier}-2`, 'SKILL.md'), 'utf8'),
                altered,
            );
        } finally {
            p.drop();
        }
    });

    test('update leaves an engine newer than the release, and update edge takes the main branch by number and not by letter (bootstrap.9)', () => {
        const p = project({
            version: '4.0.9',
        });
        try {
            const before = treeDigest(p.root);
            const stays = p.run([
                'update',
            ]);
            assert.strictEqual(stays.status, 0, stays.out);
            assert.match(
                stays.out,
                /4\.0\.9 is newer than the latest release \(4\.0\.2\) and stays/,
            );
            assert.deepStrictEqual(treeDigest(p.root), before);

            const edge = p.run([
                'update',
                'edge',
            ]);
            assert.strictEqual(edge.status, 0, edge.out);
            assert.match(edge.out, /now 4\.0\.10, from the branch master \(was 4\.0\.9\)/);
            assert.deepStrictEqual(filesIn(p.engine), digestOf(engineOf(MAIN)));
        } finally {
            p.drop();
        }
    });

    test('update takes a main branch that moved on after it was asked for its version, and no release of another version than its tag (bootstrap.9)', () => {
        const p = project();
        try {
            const other = p.run(
                [
                    'update',
                ],
                {
                    answers: {
                        [`${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`]:
                            {
                                file: mainArchive(),
                            },
                    },
                },
            );
            assert.strictEqual(other.status, 1);
            assert.match(other.out, /holds the version 4\.0\.10, not 4\.0\.2/);
            assert.strictEqual(p.version(), INSTALLED);
            const moved = p.run(
                [
                    'update',
                    'edge',
                ],
                {
                    answers: {
                        [`${REPOSITORY}/raw/master/skills/magicspec/.version`]: {
                            text: '4.0.5\n',
                        },
                    },
                },
            );
            assert.strictEqual(moved.status, 0, moved.out);
            assert.strictEqual(p.version(), MAIN);
        } finally {
            p.drop();
        }
    });

    test('update --dry-run says what either form would do, downloads no archive and changes no byte; another word lists the forms (bootstrap.9)', () => {
        const p = project();
        try {
            const before = treeDigest(p.root);
            for (const [args, version] of [
                [
                    [
                        'update',
                        '--dry-run',
                    ],
                    RELEASED,
                ],
                [
                    [
                        'update',
                        'edge',
                        '--dry-run',
                    ],
                    MAIN,
                ],
            ]) {
                const { status, out } = p.run(/** @type {string[]} */ (args));
                assert.strictEqual(status, 0, out);
                assert.ok(
                    out.includes(`Would replace the engine 4.0.1 in ${ENGINE}/ by ${version}`),
                    out,
                );
            }
            assert.ok(!p.asked().some((url) => url.endsWith('.zip')), 'no archive was fetched');
            const word = p.run([
                'update',
                'master',
            ]);
            assert.strictEqual(word.status, 1);
            assert.match(word.out, /Unknown argument 'master'.*update edge/);
            assert.deepStrictEqual(treeDigest(p.root), before);
        } finally {
            p.drop();
        }
    });

    test('update leaves the installed engine as it was over a damaged, foreign or absent archive, a silent address and a repository without a release (bootstrap.9)', () => {
        const p = project();
        try {
            const zip = `${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`;
            const altered = archive('altered', () => {
                const files = inArchive(publishedRelease(), 'x');
                files['x/skills/magicspec/SKILL.md'] = Buffer.from('altered on the way');
                return files;
            });
            const empty = archive('empty', () => ({
                'x/README.md': Buffer.from('no engine'),
            }));
            const outside = archive('outside', () => ({
                'x/skills/magicspec/../../../escaped.md': Buffer.from('outside'),
            }));
            const cut = path.join(shelf, 'cut.zip');
            const whole = fs.readFileSync(releaseArchive());
            fs.writeFileSync(cut, whole.subarray(0, whole.length / 2));
            const before = treeDigest(p.root);
            for (const [answers, said] of /** @type {[object, RegExp][]} */ ([
                [
                    {
                        [zip]: {
                            file: altered,
                        },
                    },
                    /fails its own check/,
                ],
                [
                    {
                        [zip]: {
                            file: empty,
                        },
                    },
                    /holds no engine/,
                ],
                [
                    {
                        [zip]: {
                            file: outside,
                        },
                    },
                    /outside the engine/,
                ],
                [
                    {
                        [zip]: {
                            file: cut,
                        },
                    },
                    /not a complete ZIP archive/,
                ],
                [
                    {
                        [zip]: {
                            status: 404,
                        },
                    },
                    /answered 404/,
                ],
                [
                    {
                        [`${REPOSITORY}/releases/latest`]: null,
                    },
                    /did not answer \(ENOTFOUND\)/,
                ],
                [
                    {
                        [`${REPOSITORY}/releases/latest`]: {
                            status: 302,
                            location: `${REPOSITORY}/releases`,
                        },
                        [`${REPOSITORY}/releases`]: {
                            text: 'no release yet',
                        },
                    },
                    /names no release/,
                ],
            ])) {
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    {
                        answers,
                    },
                );
                assert.strictEqual(status, 1, out);
                assert.match(out, said);
                assert.match(out, /HALT: The engine was not updated/);
                assert.deepStrictEqual(treeDigest(p.root), before, String(said));
            }
        } finally {
            p.drop();
        }
    });

    test('update names the address and the reason when the answer breaks off, and leaves the project as it was (bootstrap.9, C168)', () => {
        const p = project();
        try {
            const before = treeDigest(p.root);
            for (const [form, address] of /** @type {[string[], string][]} */ ([
                [
                    [
                        'update',
                    ],
                    `${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`,
                ],
                [
                    [
                        'update',
                        'edge',
                    ],
                    `${REPOSITORY}/raw/master/skills/magicspec/.version`,
                ],
            ])) {
                const { status, out } = p.run(form, {
                    answers: {
                        [address]: {
                            breaks: true,
                        },
                    },
                });
                assert.strictEqual(status, 1, out);
                const last = out.trim().split('\n').at(-1);
                assert.ok(
                    last.includes(`the answer of ${address} broke off (UND_ERR_SOCKET)`),
                    out,
                );
                assert.match(last, /HALT: The engine was not updated/);
                assert.deepStrictEqual(treeDigest(p.root), before, address);
            }
        } finally {
            p.drop();
        }
    });

    test('update leaves every file of the project as it was, with no copy more, when the replacement breaks half-way or a file arrives altered (bootstrap.9, C149)', () => {
        const p = project();
        try {
            const before = filesIn(p.root);
            for (const [
                copy,
                said,
            ] of /** @type {[{at: string, fail?: string, append?: string}, RegExp][]} */ ([
                [
                    {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                    },
                    /the disk is full; the installed engine was put back as it was, and its copy removed\.$/m,
                ],
                [
                    {
                        at: HALF_WAY,
                        append: 'altered on arrival',
                    },
                    /fails its own check: .*; the installed engine was put back as it was, and its copy removed\.$/m,
                ],
            ])) {
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    {
                        copy,
                    },
                );
                assert.strictEqual(status, 1, out);
                assert.match(out, said);
                assert.doesNotMatch(
                    out,
                    /Restore/,
                    "the remedy of the check is not this command's",
                );
                assert.deepStrictEqual(filesIn(p.root), before, String(said));
            }
        } finally {
            p.drop();
        }
    });

    test('update that is done says so and nothing else when a temporary folder cannot be removed, and a failed one still says why (bootstrap.9, C145)', () => {
        const p = project();
        try {
            const failed = p.run(
                [
                    'update',
                ],
                {
                    copy: {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                    },
                    held: '.cache/engines/',
                },
            );
            assert.strictEqual(failed.status, 1, failed.out);
            assert.match(
                failed.out,
                /HALT: The engine was not updated: the disk is full; the installed engine was put back as it was, and its copy could not be removed from .*4\.0\.1 \(EBUSY/,
            );
            assert.strictEqual(p.version(), INSTALLED);

            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    held: 'magicspec-update-',
                },
            );
            const left =
                /left\s+(\S.*)\/ — a temporary folder that could not be removed \(EBUSY/.exec(
                    out,
                )?.[1];
            assert.strictEqual(status, 0, out);
            assert.strictEqual(p.version(), RELEASED);
            assert.match(out, /The engine is now 4\.0\.2/);
            assert.ok(!out.includes('HALT'), out);
            assert.ok(left, out);
            assert.match(out, /Next: \/magicspec analyze — deep reasoning\s*$/);
        } finally {
            p.drop();
        }
    });

    test('update finds the release after the repository was renamed (bootstrap.9, C146)', () => {
        const p = project();
        try {
            const renamed = 'https://github.com/cronusio/another-name';
            const asset = `releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`;
            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    answers: {
                        [`${REPOSITORY}/releases/latest`]: {
                            status: 301,
                            location: `${renamed}/releases/latest`,
                        },
                        [`${renamed}/releases/latest`]: {
                            status: 302,
                            location: `${renamed}/releases/tag/v${RELEASED}`,
                        },
                        [`${renamed}/releases/tag/v${RELEASED}`]: {
                            text: 'the page of the release',
                        },
                        [`${REPOSITORY}/${asset}`]: {
                            status: 301,
                            location: `${renamed}/${asset}`,
                        },
                        [`${renamed}/${asset}`]: {
                            file: releaseArchive(),
                        },
                    },
                },
            );
            assert.strictEqual(status, 0, out);
            assert.strictEqual(p.version(), RELEASED);
        } finally {
            p.drop();
        }
    });

    test('update takes an engine with an added file for an altered one, and one the project ignores for its own (bootstrap.9, C147)', () => {
        const p = project({
            version: RELEASED,
        });
        try {
            const added = path.join(p.engine, 'references/mine.md');
            fs.writeFileSync(added, '# mine\n');
            const ignore = path.join(p.root, '.gitignore');
            const own = fs.readFileSync(ignore, 'utf8');
            fs.writeFileSync(ignore, `${own}\n/.claude/skills/\n`);
            const before = treeDigest(p.root);
            const ignored = p.run([
                'update',
            ]);
            assert.strictEqual(ignored.status, 0, ignored.out);
            assert.match(ignored.out, /The engine is current: 4\.0\.2/);
            assert.deepStrictEqual(treeDigest(p.root), before);

            fs.writeFileSync(ignore, own.replace(/^.*\.claude\/skills.*\n/gm, ''));
            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 0, out);
            assert.match(out, /altered\s+in the previous engine 1 file\(s\).*references\/mine\.md/);
            assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()));
            assert.strictEqual(
                fs.readFileSync(
                    path.join(p.root, '.magicspec/.cache/engines/4.0.2/references/mine.md'),
                    'utf8',
                ),
                '# mine\n',
            );
        } finally {
            p.drop();
        }
    });

    test('update that is told to end half-way leaves a whole engine where that can be caught, and everywhere has said where a whole copy is (bootstrap.9, C148, C152)', () => {
        const caught = process.platform !== 'win32';
        for (const signal of caught
            ? [
                  'SIGTERM',
                  'SIGHUP',
                  'SIGINT',
              ]
            : [
                  'SIGTERM',
              ]) {
            const p = project();
            try {
                const before = filesIn(p.engine);
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    {
                        copy: {
                            at: HALF_WAY,
                            signal,
                        },
                    },
                );
                const kept = /The installed one is kept whole in (\S+)\/:/.exec(out)?.[1];
                assert.ok(kept, `${signal}: the place of the copy is printed: ${out}`);
                assert.deepStrictEqual(filesIn(path.join(p.root, kept)), before, signal);
                if (caught) {
                    assert.strictEqual(status, 0, `${signal}: ${out}`);
                    assert.match(out, /The engine is now 4\.0\.2/, signal);
                    assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()), signal);
                } else {
                    assert.notStrictEqual(status, 0, out);
                }
            } finally {
                p.drop();
            }
        }
    });

    test('a copy of the previous engine that was cut short never has the name of a version, and the next update keeps a whole one under it (bootstrap.9, C148)', () => {
        const p = project();
        try {
            const before = filesIn(p.engine);
            const shelf = path.join(p.root, '.magicspec/.cache/engines');
            const cut = p.run(
                [
                    'update',
                ],
                {
                    copy: {
                        at: '\\.cache/engines/.*/workflows/spec\\.md$',
                        signal: 'SIGTERM',
                    },
                },
            );
            assert.notStrictEqual(cut.status, 0, cut.out);
            assert.deepStrictEqual(filesIn(p.engine), before, 'nothing was replaced yet');
            assert.deepStrictEqual(
                fs.readdirSync(shelf).filter((name) => !name.startsWith('partial-')),
                [],
            );
            assert.strictEqual(
                p.run([
                    'update',
                ]).status,
                0,
            );
            assert.deepStrictEqual(filesIn(path.join(shelf, INSTALLED)), before);
        } finally {
            p.drop();
        }
    });

    test('update stands when the init of the new engine fails or the project cannot be read, with exit 1 and the command to run again (bootstrap.9, C149)', () => {
        const p = project();
        try {
            const broken = archive('broken-init', () =>
                inArchive(
                    engineOf(RELEASED, {
                        add: {
                            'scripts/init.js':
                                "console.log('this init fails');\nprocess.exit(1);\n",
                        },
                    }),
                    'x',
                ),
            );
            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    answers: {
                        [`${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`]:
                            {
                                file: broken,
                            },
                    },
                },
            );
            assert.strictEqual(status, 1, out);
            assert.strictEqual(p.version(), RELEASED);
            assert.match(out, /The engine is now 4\.0\.2/);
            assert.match(out, /run it again with --host=claude:\s+[\s\S]*this init fails/);
            assert.ok(!out.includes('HALT'), out);
        } finally {
            p.drop();
        }
        const unread = project();
        try {
            // A folder where a rule is looked for: what the project holds cannot be read.
            fs.mkdirSync(path.join(unread.root, 'AGENTS.md'));
            const { status, out } = unread.run([
                'update',
            ]);
            assert.strictEqual(status, 1, out);
            assert.strictEqual(unread.version(), RELEASED);
            assert.match(out, /The engine is now 4\.0\.2/);
            assert.match(out, /not brought in line \(EISDIR.*init --host=/);
            assert.ok(!out.includes('HALT'), out);
        } finally {
            unread.drop();
        }
    });

    test("update refuses a plugin installation and the engine's own repository, also through a link, and asks no address (bootstrap.9)", () => {
        const p = project({
            hosts: null,
        });
        try {
            const refused = (/** @type {string} */ home, /** @type {RegExp} */ said) => {
                const engine = path.join(p.dir, home, 'magicspec');
                fs.cpSync(p.engine, engine, {
                    recursive: true,
                });
                const link = path.join(p.root, 'linked');
                fs.symlinkSync(engine, link, 'junction');
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    {},
                    'linked',
                );
                fs.unlinkSync(link);
                assert.strictEqual(status, 1, out);
                assert.match(out, said);
            };
            refused('plugins/cache/market', /is a plugin/);
            fs.mkdirSync(path.join(p.dir, 'own/scripts'), {
                recursive: true,
            });
            fs.writeFileSync(path.join(p.dir, 'own/scripts/generate-checksums.js'), '');
            refused('own/skills', /own repository/);
            assert.deepStrictEqual(p.asked(), []);
        } finally {
            p.drop();
        }
    });

    test('update replaces the engine of a project that is not set up without setting it up, and keeps the previous one outside it, in a folder of its own whatever stands beside it (bootstrap.9, C154)', () => {
        const p = project({
            hosts: null,
        });
        try {
            // The name every user of the machine would share, taken by somebody else.
            const shared = path.join(p.dir, 'temp', 'magicspec-engine');
            fs.writeFileSync(shared, 'not ours');
            const failed = p.run(
                [
                    'update',
                ],
                {
                    copy: {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                    },
                },
            );
            assert.match(failed.out, /the disk is full; the installed engine was put back/);
            assert.deepStrictEqual(
                p.temp(),
                [
                    'magicspec-engine',
                ],
                'a failed update leaves nothing of the copy',
            );
            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 0, out);
            assert.strictEqual(p.version(), RELEASED);
            assert.deepStrictEqual(fs.readdirSync(p.root), [
                '.claude',
            ]);
            const kept = /kept\s+(\S.*)\/ — the previous/.exec(out)?.[1];
            assert.ok(kept && fs.existsSync(path.join(kept, 'SKILL.md')), out);
            assert.strictEqual(path.basename(kept), INSTALLED);
            const own = path.basename(path.dirname(kept));
            assert.match(own, /^magicspec-engine-\w{6}$/, 'a name nobody can know beforehand');
            assert.deepStrictEqual(p.temp().sort(), [
                'magicspec-engine',
                own,
            ]);
            assert.strictEqual(fs.readFileSync(shared, 'utf8'), 'not ours');
        } finally {
            p.drop();
        }
    });

    test('update that fails while something lasting blocks one entry puts back every other file, frees what it needs first, and names the whole copy when the engine is not whole (bootstrap.9, C156)', () => {
        const p = project();
        const at = (/** @type {string} */ name) => `${p.engine.replaceAll('\\', '/')}/${name}`;
        const spec = 'workflows/spec.md';
        const added = 'references/new-module.md';
        try {
            const before = filesIn(p.root);
            for (const setup of [
                {
                    stays: at(spec),
                },
                {
                    stays: at('references'),
                },
                // A disk that stays full for as long as a file of the new engine takes the space.
                {
                    copy: {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                        lasts: true,
                        beside: at(added),
                    },
                },
            ]) {
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    setup,
                );
                assert.strictEqual(status, 1, out);
                assert.match(
                    out,
                    /; the installed engine was put back as it was, and its copy removed\.$/m,
                );
                assert.deepStrictEqual(filesIn(p.root), before, JSON.stringify(setup));
            }

            const engine = filesIn(p.engine);
            const { [spec]: _, ...others } = engine;
            for (const [setup, left, named] of /** @type {[object, object, string][]} */ ([
                [
                    {
                        copy: {
                            at: HALF_WAY,
                            fail: 'no such luck',
                            lasts: true,
                        },
                    },
                    others,
                    spec,
                ],
                [
                    {
                        copy: {
                            at: HALF_WAY,
                            fail: 'no such luck',
                        },
                        stays: at(added),
                    },
                    {
                        ...engine,
                        [added]: digestOf(publishedRelease())[added],
                    },
                    added,
                ],
            ])) {
                const { status, out } = p.run(
                    [
                        'update',
                    ],
                    setup,
                );
                assert.strictEqual(status, 1, out);
                assert.deepStrictEqual(filesIn(p.engine), left, out);
                const said =
                    /could not be put back either \((.*)\)\. It is whole in (.*): copy it to/.exec(
                        out,
                    );
                assert.ok(said?.[1].includes(named), out);
                assert.deepStrictEqual(filesIn(said[2]), engine, 'the copy is whole');
                cleanup(path.join(p.root, '.magicspec/.cache/engines'));
                p.restore();
            }
        } finally {
            p.drop();
        }
    });

    test('update that can see a block replaces nothing: a folder of the engine another program works in on Windows, one that may not be written elsewhere (bootstrap.9, C156)', async (t) => {
        const windows = process.platform === 'win32';
        if (!windows && process.getuid?.() === 0) {
            t.skip('the superuser may write everywhere');
            return;
        }
        const p = project();
        const blocked = path.join(p.engine, 'references');
        const other = windows
            ? spawn(
                  process.execPath,
                  [
                      '-e',
                      'setTimeout(() => {}, 60_000)',
                  ],
                  {
                      cwd: blocked,
                  },
              )
            : null;
        if (!windows) fs.chmodSync(blocked, 0o555);
        try {
            const before = filesIn(p.root);
            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 1, out);
            assert.match(
                out,
                /references .*; the installed engine was left as it was, and its copy removed\.$/m,
            );
            assert.deepStrictEqual(filesIn(p.root), before);
        } finally {
            if (other) {
                other.kill();
                await once(other, 'exit');
            } else {
                fs.chmodSync(blocked, 0o755);
            }
            p.drop();
        }
    });

    test('update replaces an engine that holds links, keeps each as a link in the copy, brings them back when it fails, and writes nothing through one (bootstrap.9, C162)', (t) => {
        const p = project();
        try {
            const { links, outside, refused } = linksOut(p);
            if (refused.length > 0) t.diagnostic(`not made by this system: ${refused.join(', ')}`);
            assert.ok(links['references/to-folder'], 'a link to a folder needs no right');
            const beyond = filesIn(outside);
            const failed = p.run(
                [
                    'update',
                ],
                {
                    copy: {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                    },
                },
            );
            assert.strictEqual(failed.status, 1, failed.out);
            assert.match(failed.out, /put back as it was, and its copy removed\.$/m);
            assert.deepStrictEqual(linksIn(p.engine), links);
            assert.deepStrictEqual(filesIn(outside), beyond);

            const { status, out } = p.run([
                'update',
            ]);
            assert.strictEqual(status, 0, out);
            assert.deepStrictEqual(linksIn(p.engine), {});
            assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()));
            assert.deepStrictEqual(
                linksIn(path.join(p.root, '.magicspec/.cache/engines', INSTALLED)),
                links,
            );
            assert.deepStrictEqual(filesIn(outside), beyond);
        } finally {
            p.drop();
        }
    });

    test('update names a link it cannot copy and where it led, in the report and when it fails (bootstrap.9, C162)', () => {
        const p = project();
        try {
            const target = linksOut(p).links['references/to-folder'];
            const failed = p.run(
                [
                    'update',
                ],
                {
                    noLinks: true,
                    copy: {
                        at: HALF_WAY,
                        fail: 'the disk is full',
                    },
                },
            );
            assert.strictEqual(failed.status, 1, failed.out);
            assert.match(
                failed.out,
                /put back but for what could not be copied \(.*references\/to-folder/,
            );
            assert.ok(failed.out.includes(`references/to-folder -> ${target}`), failed.out);

            fs.symlinkSync(target, path.join(p.engine, 'references/to-folder'), 'junction');
            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    noLinks: true,
                },
            );
            assert.strictEqual(status, 0, out);
            const line = out.split('\n').find((text) => text.startsWith('  link '));
            assert.ok(line?.includes(`references/to-folder -> ${target}`), out);
        } finally {
            p.drop();
        }
    });

    test('update that fails brings no file back through a link that cannot be removed (bootstrap.9, C162)', (t) => {
        const p = project();
        const spec = 'workflows/spec.md';
        const outside = path.join(p.dir, 'outside.md');
        fs.writeFileSync(outside, 'outside');
        try {
            fs.symlinkSync(outside, path.join(p.dir, 'trial'), 'file');
        } catch {
            t.skip('this system refuses a link to a file');
            p.drop();
            return;
        }
        try {
            const { [spec]: _, ...others } = filesIn(p.engine);
            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    copy: {
                        at: HALF_WAY,
                        fail: 'no such luck',
                        plant: outside,
                    },
                    stays: `${p.engine.replaceAll('\\', '/')}/${spec}`,
                },
            );
            assert.strictEqual(status, 1, out);
            assert.match(out, /could not be put back either \(workflows\/spec\.md: /);
            assert.strictEqual(fs.readFileSync(outside, 'utf8'), 'outside');
            fs.rmSync(path.join(p.engine, spec));
            assert.deepStrictEqual(filesIn(p.engine), others, 'every other file is back');
        } finally {
            p.drop();
        }
    });

    test('update that is told to end while the replaced engine is checked or the new one runs init ends with its whole report, whoever is told (bootstrap.9, C157)', async (t) => {
        if (process.platform === 'win32') {
            t.skip('a signal cannot be sent to a program that would catch it');
            return;
        }
        const asked = [
            'update-engine-meta.js',
            'init.js',
        ].flatMap((script) =>
            /** @type {const} */ ([
                [
                    'SIGINT',
                    'group',
                ],
                [
                    'SIGHUP',
                    'group',
                ],
                [
                    'SIGTERM',
                    'runner',
                ],
            ]).map(([signal, told]) => ({
                script,
                signal,
                told,
            })),
        );
        await Promise.all(
            asked.map(async ({ script, signal, told }) => {
                const p = project();
                const name = `${signal} to the ${told} during ${script}`;
                try {
                    const rule = path.join(p.root, '.claude/rules/magicspec.md');
                    fs.appendFileSync(rule, 'text of an earlier engine\n');
                    const gate = gateOf(p);
                    const { pid, ended } = p.start(
                        [
                            'update',
                        ],
                        {
                            hold: {
                                script: `${ENGINE}/scripts/${script}$`,
                                ...gate,
                            },
                        },
                    );
                    await appears(gate.there, ended);
                    process.kill(told === 'group' ? -pid : pid, signal);
                    await pass(300);
                    fs.writeFileSync(gate.go, '');
                    const end = await ended;
                    assert.strictEqual(end.status, 0, `${name}: ${end.signal} ${end.out}`);
                    assert.match(end.out, /The engine is now 4\.0\.2/, name);
                    assert.match(end.out, /Next: \/magicspec analyze — deep reasoning\s*$/, name);
                    assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()), name);
                    assert.ok(!fs.readFileSync(rule, 'utf8').includes('earlier engine'), name);
                    assert.deepStrictEqual(p.temp(), [], name);
                } finally {
                    p.drop();
                }
            }),
        );
    });

    test('update refuses to start while another one replaces the engine, and takes over the lock of one that was killed (bootstrap.9, C160)', async () => {
        const p = project();
        try {
            const gate = gateOf(p);
            const half = {
                copy: {
                    at: HALF_WAY,
                    wait: gate,
                },
            };
            const first = p.start(
                [
                    'update',
                ],
                half,
            );
            await appears(gate.there, first.ended);
            const before = treeDigest(p.root);
            const second = p.run([
                'update',
            ]);
            assert.strictEqual(second.status, 1, second.out);
            assert.match(second.out, /another update .*\.magicspec-update\.lock/);
            assert.deepStrictEqual(treeDigest(p.root), before);
            fs.writeFileSync(gate.go, '');
            const end = await first.ended;
            assert.strictEqual(end.status, 0, end.out);
            assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()));
            assert.ok(!fs.existsSync(lockOf(p)), 'no lock is left');

            p.restore();
            for (const file of Object.values(gate)) fs.rmSync(file);
            const killed = p.start(
                [
                    'update',
                ],
                half,
            );
            await appears(gate.there, killed.ended);
            process.kill(Number.parseInt(fs.readFileSync(lockOf(p), 'utf8'), 10), 'SIGKILL');
            await killed.ended;
            assert.ok(fs.existsSync(lockOf(p)), 'nobody was there to remove it');
            const next = p.run([
                'update',
            ]);
            assert.strictEqual(next.status, 0, next.out);
            assert.deepStrictEqual(filesIn(p.engine), digestOf(publishedRelease()));
            assert.ok(!fs.existsSync(lockOf(p)), 'no lock is left');
        } finally {
            p.drop();
        }
    });

    test('update takes over the lock of a process this machine no longer has, and one of another machine only when it is old (bootstrap.9, C160)', () => {
        const p = project();
        try {
            // No system gives a number this high. That of a process that has ended is given to another
            // one within seconds while the harness runs in parallel.
            const gone = 2 ** 30;
            const lock = lockOf(p);
            for (const [text, minutes, status] of /** @type {[string, number, number][]} */ ([
                [
                    `${gone} another-machine\n`,
                    9,
                    1,
                ],
                [
                    `${gone} another-machine\n`,
                    11,
                    0,
                ],
                [
                    `${gone} ${os.hostname()}\n`,
                    0,
                    0,
                ],
            ])) {
                p.restore();
                const before = treeDigest(p.root);
                fs.writeFileSync(lock, text);
                const then = Date.now() / 1000 - minutes * 60;
                fs.utimesSync(lock, then, then);
                const { status: ended, out } = p.run([
                    'update',
                ]);
                assert.strictEqual(ended, status, `${text}${minutes}: ${out}`);
                assert.strictEqual(fs.existsSync(lock), status === 1);
                if (status === 1) {
                    fs.rmSync(lock);
                    assert.deepStrictEqual(treeDigest(p.root), before);
                } else {
                    assert.strictEqual(p.version(), RELEASED);
                }
            }
        } finally {
            p.drop();
        }
    });

    test('update leaves a newer engine that arrived while it downloaded its own (bootstrap.9, C160)', async () => {
        const p = project();
        try {
            const gate = gateOf(p);
            const { ended } = p.start(
                [
                    'update',
                ],
                {
                    hold: {
                        script: 'magicspec-update-\\w+/magicspec/scripts/update-engine-meta\\.js$',
                        ...gate,
                    },
                },
            );
            await appears(gate.there, ended);
            cleanup(p.engine);
            writeFiles(p.engine, engineOf(MAIN));
            const before = treeDigest(p.root);
            fs.writeFileSync(gate.go, '');
            const { status, out } = await ended;
            assert.strictEqual(status, 0, out);
            assert.match(out, /4\.0\.10 is newer than the latest release \(4\.0\.2\) and stays/);
            assert.deepStrictEqual(treeDigest(p.root), before);
            assert.deepStrictEqual(p.temp(), []);
        } finally {
            p.drop();
        }
    });

    test('update brings the readme of the state folder to the text of the new engine, and leaves nothing for sync to write (bootstrap.9, C161)', () => {
        const p = project();
        try {
            const form = `${shipped()['templates/readme.md']}\nA line of the new engine.\n`;
            const { status, out } = p.run(
                [
                    'update',
                ],
                {
                    answers: {
                        [`${REPOSITORY}/releases/download/v${RELEASED}/magicspec-v${RELEASED}.zip`]:
                            {
                                file: archive('other-readme', () =>
                                    inArchive(
                                        engineOf(RELEASED, {
                                            add: {
                                                'templates/readme.md': form,
                                            },
                                        }),
                                        'x',
                                    ),
                                ),
                            },
                    },
                },
            );
            assert.strictEqual(status, 0, out);
            assert.strictEqual(
                fs.readFileSync(path.join(p.root, '.magicspec/README.md'), 'utf8'),
                form.replaceAll('{{REPOSITORY}}', REPOSITORY),
            );
            const sync = p.run([
                'sync',
                'projections',
                '--dry-run',
            ]);
            assert.strictEqual(sync.status, 0, sync.out);
            assert.match(sync.out, /\(dry run\) in sync — nothing to write/, sync.out);
        } finally {
            p.drop();
        }
    });
};
