// @ts-check
// @does Runs the regression harness in several processes at once and prints one total and every failure.
// @use the whole harness, or several of its modules, have to run and the time counts
// @args [module]... names of files in tests/engine without .js; none runs all of them
// @changes a temporary folder of the system, removed at the end
'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

/**
 * How many parts the slow modules are cut into. A case belongs to a part by its position in the
 * module, so each case runs in exactly one.
 */
const PARTS = {
    'document-set': 4,
    'command-line-contract': 4,
    steward: 3,
    'finalize-session': 3,
    'resume-and-checkpoint': 2,
    'project-root-and-graph-folder': 2,
    'sync-command': 2,
    feedback: 2,
    'update-command': 3,
    'init-sync-context': 2,
    'skill-folder': 2,
    'finalize-state': 2,
};

/** One process for each 350 MB of free memory, from three to six. */
const WORKERS = Math.min(6, Math.max(3, Math.floor(os.freemem() / 350e6)));

const known = Array.from(
    fs
        .readFileSync(path.join(ROOT, 'tests', 'engine.js'), 'utf8')
        .matchAll(/require\('\.\/engine\/([\w-]+)'\)\(\)/g),
    (match) => match[1],
);
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !known.includes(name));
if (unknown.length > 0) {
    console.error(`No such module: ${unknown.join(', ')}. There is: ${known.join(', ')}`);
    process.exit(1);
}
const modules = asked.length > 0 ? asked : known;
const jobs = modules
    .flatMap((name) => {
        const parts = PARTS[name] || 1;
        return Array.from(
            {
                length: parts,
            },
            (_, part) => ({
                name,
                part,
                parts,
            }),
        );
    })
    .sort((a, b) => b.parts - a.parts);

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'parallel-suite-'));
const total = {
    pass: 0,
    fail: 0,
    other: 0,
};
/** @type {string[]} */
const failures = [];

/**
 * Runs one part of a module in a process of its own and adds its counts to the total.
 *
 * @param {{name: string, part: number, parts: number}} job - The module and the part.
 * @returns {Promise<void>}
 */
function run({ name, part, parts }) {
    const id = `${name}.${part + 1}`;
    const file = path.join(folder, `${id}.js`);
    fs.writeFileSync(
        file,
        `const nt = require('node:test');
const real = nt.test;
let position = 0;
nt.test = Object.assign((...args) => (position++ % ${parts} === ${part} ? real(...args) : undefined), real);
nt.describe('${id}', () => require(${JSON.stringify(path.join(ROOT, 'tests', 'engine', name))})());
`,
    );
    return new Promise((resolve) => {
        const child = spawn(
            process.execPath,
            [
                '--test',
                '--test-reporter=spec',
                file,
            ],
            {
                cwd: ROOT,
            },
        );
        let output = '';
        for (const stream of [
            child.stdout,
            child.stderr,
        ])
            stream.on('data', (chunk) => {
                output += chunk;
            });
        child.on('close', (code) => {
            const count = (/** @type {string} */ word) =>
                Number(new RegExp(`^ℹ ${word} (\\d+)`, 'm').exec(output)?.[1] || 0);
            total.pass += count('pass');
            total.fail += count('fail');
            total.other += count('skipped') + count('cancelled') + count('todo');
            if (code !== 0)
                failures.push(
                    `## ${id} (exit ${code})\n${output.slice(Math.max(0, output.indexOf('failing tests')))}`,
                );
            resolve();
        });
    });
}

(async () => {
    const started = Date.now();
    const worker = async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) await run(job);
    };
    await Promise.all(
        Array.from(
            {
                length: WORKERS,
            },
            worker,
        ),
    );
    fs.rmSync(folder, {
        recursive: true,
        force: true,
    });
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(
        `modules ${modules.length}, pass ${total.pass}, fail ${total.fail}, skipped or cancelled ${total.other}, ${seconds} s in ${WORKERS} processes`,
    );
    for (const failure of failures) console.log(failure);
    process.exitCode = failures.length > 0 ? 1 : 0;
})();
