// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { TESTS_DIR, cleanup } = require('./lib/base');
const { listFilesUnder, writeTreeFiles, listShipped, readShipped, ruleFor } = require('./lib/sim');

/**
 * The Markdown files of the engine folder and of the documentation, by repository path.
 *
 * @returns {string[]}
 */
const shippedPages = () =>
    [
        'skills/magicspec',
        'docs',
    ].flatMap((root) =>
        listShipped(root, [
            '.md',
        ]),
    );

module.exports = () => {
    test('question routing: skills/magicspec/CONSTITUTION.md sends a mechanic named in a question to the specification text and a structural one to the graph, in both copies', () => {
        const repoRoot = path.resolve(TESTS_DIR, '..');
        const text = fs.readFileSync(
            path.join(repoRoot, 'skills', 'magicspec', 'CONSTITUTION.md'),
            'utf8',
        );
        const start = text.indexOf('## 2. Specification Knowledge Graph');
        const end = text.indexOf('\n## 3.', start);
        assert.ok(
            start >= 0 && end > start,
            'skills/magicspec/CONSTITUTION.md must carry the graph section',
        );
        const bullets = text.slice(start, end).split('\n- ');

        const graphBullet = bullets.find((b) => b.includes('build-spec-graph'));
        assert.ok(graphBullet, 'a bullet must send structural questions to the graph');
        assert.ok(
            !graphBullet.includes('what covers Z'),
            'a question about what covers a mechanic must not be sent to the graph',
        );

        const contentBullet = bullets.find((b) => b.includes('hold no specification text'));
        assert.ok(
            contentBullet,
            'a bullet must say the graph and the wiki hold no specification text',
        );
        for (const statement of [
            'names a mechanic',
            '.magicspec/{workspace}/spec/',
            'reading the matching section',
        ]) {
            assert.ok(
                contentBullet.replace(/\s+/g, ' ').includes(statement),
                `the routing bullet must state: ${statement}`,
            );
        }

        // The developer machine's projection is generated (by init, refreshed by update-engine-meta) and kept out of
        // version control, so a fresh clone has none; where it exists it must carry the same text.
        const twinPath = path.join(repoRoot, '.agents', 'rules', 'magicspec.md');
        if (fs.existsSync(twinPath)) {
            assert.strictEqual(
                fs.readFileSync(twinPath, 'utf8'),
                ruleFor(text, '.claude/skills'),
                'the projection under .agents/rules must carry the same routing',
            );
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5k. Setting parity.
    //     A setting that a shipped file defines or names is a promise to whoever
    //     writes its value; a setting with no reader breaks it silently. The rule
    //     is decided here over a tree root, so one function judges both a
    //     throwaway fixture and the shipped tree.
    // ───────────────────────────────────────────────────────────────────────────
    const SETTING_FILE_EXTENSIONS = new Set([
        'md',
        'js',
        'json',
        'sh',
        'ps1',
        'yml',
        'yaml',
        'txt',
        'html',
        'css',
        'mjs',
        'cjs',
    ]);

    /**
     * @param {string} source - JavaScript source.
     * @param {number} start - Offset of the line-comment marker.
     * @returns {number} Offset of the newline or the end of the source.
     */
    const lineCommentEnd = (source, start) => {
        const newline = source.indexOf('\n', start + 2);
        return newline < 0 ? source.length : newline;
    };

    /**
     * @param {string} source - JavaScript source.
     * @param {number} start - Offset of the block-comment marker.
     * @returns {number} Offset after the closing marker or the end of the source.
     */
    const blockCommentEnd = (source, start) => {
        const end = source.indexOf('*/', start + 2);
        return end < 0 ? source.length : end + 2;
    };

    /**
     * @param {string} source - JavaScript source.
     * @param {number} start - Offset of the opening quote.
     * @param {string} quote - Quote character.
     * @returns {number} Offset of the closing quote or the end of the source.
     */
    const quotedLiteralEnd = (source, start, quote) => {
        let end = start + 1;
        while (end < source.length && source[end] !== quote) {
            end += source[end] === '\\' ? 2 : 1;
        }
        return end;
    };

    /**
     * Separates source into comment-free views with literals blanked or preserved.
     * The `withStrings` view keeps bracket accesses by name visible.
     *
     * @param {string} source - JavaScript source text to scan.
     * @returns {{ code: string, withStrings: string }} Views with literals blanked and preserved.
     */
    const splitJavaScript = (source) => {
        let code = '';
        let withStrings = '';
        let i = 0;
        while (i < source.length) {
            const c = source[i];
            const next = source[i + 1];
            if (c === '/' && next === '/') {
                i = lineCommentEnd(source, i);
            } else if (c === '/' && next === '*') {
                i = blockCommentEnd(source, i);
            } else if (c === '"' || c === "'" || c === '`') {
                const end = quotedLiteralEnd(source, i, c);
                const literal = source.slice(i, end + 1);
                withStrings += literal;
                code += c + ' '.repeat(Math.max(0, literal.length - 2)) + c;
                i = end + 1;
            } else {
                code += c;
                withStrings += c;
                i++;
            }
        }
        return {
            code,
            withStrings,
        };
    };

    // The names a script reads off an object: `.name` and `['name']`, and the keys it asks the
    // settings reader for (`setting(root, 'a.b')`, `settingGroup(root, 'a')`, `values['a.b']`).
    const accessedNames = (source) => {
        const { code, withStrings } = splitJavaScript(source);
        const names = new Set();
        const add = (name) => {
            for (const segment of name.split('.')) names.add(segment);
        };
        for (const m of code.matchAll(/\.\s*([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
        for (const m of withStrings.matchAll(/\[\s*(['"])([^'"\\]+)\1\s*\]/g)) add(m[2]);
        for (const m of withStrings.matchAll(
            /\bsetting(?:Group)?\(\s*(?:[^,()]|\([^()]*\))+,\s*(['"])([^'"\\]+)\1/g,
        ))
            add(m[2]);
        return names;
    };

    // A reader is a script under `skills/magicspec/scripts/` that takes the section off the
    // parsed file and the key off the section — directly, through a defaults table merged over
    // it, or through the settings reader — or a rule of the constitution that names the key. A
    // comment, a string or a message that only names the key is not a read, a script anywhere
    // else does not count, and the settings reader's own table is not a reader.
    const settingReaders = (root) => {
        const engine = path.join(root, 'skills', 'magicspec');
        const scripts = listFilesUnder(path.join(engine, 'scripts'), (f) => f.endsWith('.js'))
            .filter((file) => !file.endsWith(path.join('lib', 'settings.js')))
            .map((file) => accessedNames(fs.readFileSync(file, 'utf8')));
        const rules = [
            path.join(engine, 'CONSTITUTION.md'),
            ...listFilesUnder(path.join(engine, 'references', 'rules'), (f) => f.endsWith('.md')),
        ]
            .filter((file) => fs.existsSync(file))
            .flatMap((file) => [
                ...fs.readFileSync(file, 'utf8').matchAll(/`([a-z]\w*(?:\.\w+)+)`/g),
            ])
            .map((m) => new Set(m[1].split('.')));
        return [
            ...scripts,
            ...rules,
        ];
    };

    const hasSettingReader = (key, readers) => {
        const segments = key.split('.');
        return readers.some((names) => segments.every((segment) => names.has(segment)));
    };

    // Every key of the settings form.
    const templateSettings = (root) => {
        const rel = 'skills/magicspec/templates/settings.json';
        const text = fs.readFileSync(path.join(root, rel), 'utf8');
        const lines = text.split('\n');
        const leaves = [];
        const walkValue = (value, parts) => {
            if (
                value &&
                typeof value === 'object' &&
                !Array.isArray(value) &&
                Object.keys(value).length > 0
            ) {
                for (const [k, v] of Object.entries(value))
                    walkValue(v, [
                        ...parts,
                        k,
                    ]);
            } else {
                leaves.push(parts);
            }
        };
        for (const [k, v] of Object.entries(JSON.parse(text))) {
            if (k === 'default' || k === 'workspaces') continue;
            walkValue(v, [
                k,
            ]);
        }
        return leaves.map((parts) => {
            const from = lines.findIndex((l) => l.includes(`"${parts[0]}"`));
            const at = lines.findIndex(
                (l, i) => i >= from && l.includes(`"${parts[parts.length - 1]}"`),
            );
            return {
                file: rel,
                line: at + 1,
                key: parts.join('.'),
            };
        });
    };

    // Every dotted key path that a line of shipped text names together with
    // `settings.json` or `workspace.json`. File names (`a.md`, `b.js`) are not paths.
    const textSettings = (root) => {
        const files = [
            'skills',
            'magicspec',
            'docs',
            'workflows',
            'rules',
        ].flatMap((d) => listFilesUnder(path.join(root, d), (f) => f.endsWith('.md')));
        const readme = path.join(root, 'README.md');
        if (fs.existsSync(readme)) files.push(readme);
        const found = [];
        for (const file of files) {
            const rel = path.relative(root, file).split(path.sep).join('/');
            fs.readFileSync(file, 'utf8')
                .split('\n')
                .forEach((line, index) => {
                    if (!/(settings|workspace)\.json/.test(line)) return;
                    const paths = line.matchAll(
                        /(?<![\w./-])([a-z][A-Za-z0-9]+(?:\.[a-zA-Z][A-Za-z0-9]+)+)(?![\w/-])/g,
                    );
                    for (const m of paths) {
                        if (SETTING_FILE_EXTENSIONS.has(m[1].split('.').pop())) continue;
                        found.push({
                            file: rel,
                            line: index + 1,
                            key: m[1],
                        });
                    }
                });
        }
        return found;
    };

    const settingParityFindings = (root) => {
        const readers = settingReaders(root);
        return [
            ...templateSettings(root),
            ...textSettings(root),
        ].filter((setting) => !hasSettingReader(setting.key, readers));
    };

    const makeSettingTree = (files) => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-setting-'));
        writeTreeFiles(root, files);
        return root;
    };

    const describeFinding = (f) => `${f.file}:${f.line} → ${f.key}`;

    test('setting parity: a key read through its section (with or without a defaults table) has a reader; a key named only in a comment, a string or a message does not, nor one read outside skills/magicspec/scripts or one whose section is never read', () => {
        const root = makeSettingTree({
            'skills/magicspec/templates/settings.json': JSON.stringify(
                {
                    default: 'main',
                    workspaces: {
                        main: {
                            description: 'x',
                        },
                    },
                    alpha: {
                        on: true,
                        level: 1,
                    },
                    beta: {
                        x: 1,
                    },
                    gamma: {
                        g: 1,
                    },
                    epsilon: {
                        enabled: true,
                    },
                },
                null,
                2,
            ),
            'skills/magicspec/scripts/reads.js':
                "'use strict';\n" +
                'const data = JSON.parse(text);\n' +
                'const defaults = { level: 1 };\n' +
                'const config = Object.assign({}, defaults, data.alpha || {});\n' +
                'if (data.alpha.on) use(config.level);\n' +
                '// data.beta.x is read somewhere else\n' +
                "const note = 'then read data.beta.x here';\n" +
                "console.log('data.beta.x is not read here');\n" +
                'if (other.enabled) use(1);\n',
            'scripts/elsewhere.js': 'const v = data.gamma.g;\n',
        });
        try {
            assert.deepStrictEqual(
                settingParityFindings(root)
                    .map((f) => f.key)
                    .sort(),
                [
                    'beta.x',
                    'epsilon.enabled',
                    'gamma.g',
                ],
                'the commented, quoted, out-of-tree and section-less keys are flagged, and the two read keys are not',
            );

            // A flagged key stops being flagged once a shipped script reads it.
            writeTreeFiles(root, {
                'skills/magicspec/scripts/later.js': 'const v = data.beta.x;\n',
            });
            assert.deepStrictEqual(
                settingParityFindings(root)
                    .map((f) => f.key)
                    .sort(),
                [
                    'epsilon.enabled',
                    'gamma.g',
                ],
                'a shipped reader clears beta.x',
            );
        } finally {
            cleanup(root);
        }
    });

    test('setting parity: a dotted path that shipped text names with a settings file needs a reader, reported with its file and line', () => {
        const root = makeSettingTree({
            'skills/magicspec/templates/settings.json': JSON.stringify(
                {
                    default: 'main',
                    workspaces: {
                        main: {},
                    },
                    alpha: {
                        on: true,
                    },
                },
                null,
                2,
            ),
            'skills/magicspec/scripts/reads.js': 'if (data.alpha.on) use(1);\n',
            'docs/page.md':
                'Set `alpha.on` to false in `.magicspec/workspace.json`.\n' +
                'Use `alpha.off` in `.magicspec/workspace.json`.\n' +
                'The executor.js script and `workspace.json` are unrelated to keys.\n' +
                'A key `ghost.setting` that no line ties to the file.\n',
            'README.md': 'Edit workspace.json and set `ghost.thing` there.\n',
        });
        try {
            assert.deepStrictEqual(
                settingParityFindings(root).map(describeFinding).sort(),
                [
                    'README.md:1 → ghost.thing',
                    'docs/page.md:2 → alpha.off',
                ],
                'a path with no reader is reported where it is named; file names and untied keys are not paths',
            );
        } finally {
            cleanup(root);
        }
    });

    test('setting parity: every setting of the shipped settings form and every path the shipped text names with it has a reader (standing check)', () => {
        const repoRoot = path.resolve(TESTS_DIR, '..');
        const findings = settingParityFindings(repoRoot);
        assert.deepStrictEqual(
            findings.map((f) => `PHANTOM_SETTING ${describeFinding(f)} has no reader`),
            [],
            'a setting a shipped file defines or names must be given its reader or removed in the change that finds it',
        );
        const known = templateSettings(repoRoot).map((s) => s.key);
        assert.ok(
            known.includes('feedback.channel') && known.includes('finalization.enabled'),
            'the check reads the shipped template (feedback.channel and finalization.enabled are in it)',
        );
    });

    const analyzeWorkflowLines = () =>
        fs
            .readFileSync(
                path.join(
                    path.resolve(TESTS_DIR, '..'),
                    'skills',
                    'magicspec',
                    'workflows',
                    'analyze.md',
                ),
                'utf8',
            )
            .split('\n');

    test('shipped text: ventilation carries the setting-parity check and its checklist entry', () => {
        const lines = analyzeWorkflowLines();

        const step = lines.find((l) => l.includes('**Setting Parity** (`PHANTOM_SETTING`)'));
        assert.ok(step, 'Mode C step 2 must carry the setting-parity check');
        for (const statement of [
            'PHANTOM_SETTING {file}:{line} → {key} has no reader',
            'a key of the settings form `templates/settings.json`',
            'this skill folder, `docs/`, `README.md`',
            'a script under `scripts/`',
            'only names the key is not a read',
            '(advisory, non-blocking)',
            'Environment variables and executor flags are outside this check',
        ]) {
            assert.ok(step.includes(statement), `the check must state: ${statement}`);
        }

        const checklistAt = lines.findIndex((l) => l.startsWith('Analysis Checklist — Mode C'));
        assert.ok(checklistAt >= 0, 'the Mode C checklist must exist');
        const entry = lines
            .slice(checklistAt)
            .find((l) => l.startsWith('  ☐ Setting Parity: PHANTOM_SETTING'));
        assert.ok(entry, 'the Mode C checklist must carry the setting-parity entry');
    });

    test('shipped text: each finding code a step of the audit defines has its line in the checklist, and the audit names no halt it does not have (T234, T237)', () => {
        const lines = analyzeWorkflowLines();
        const at = (/** @type {string} */ start) => lines.findIndex((l) => l.startsWith(start));
        const steps = lines.slice(at('### [Mode C]'), at('### [Mode D]')).join('\n');
        const checklist = lines
            .slice(at('Analysis Checklist — Mode C'), at('Analysis Checklist — Mode D'))
            .join('\n');
        // A code whose line says it in words; every other code stands in the checklist by its name.
        const words = {
            BROKEN_LINK: '☐ Link Integrity',
            BOUNDARY_DRIFT: 'Jaccard alignment and split suggestions reported',
            RULE_RETIRE_CANDIDATE: 'rule retirement findings reported',
            RULE_BLOAT: 'rule retirement findings reported',
            ENGINE_INTEGRITY: '☐ Self-check complete: engine integrity status noted',
        };
        const notFindings = [
            'COPY',
        ];
        const codes = [
            ...new Set(
                [
                    ...steps.matchAll(/`([A-Z]+(?:_[A-Z]+)*)(?: [^`]*)?`/g),
                ].map((m) => m[1]),
            ),
        ].filter((code) => !notFindings.includes(code));
        assert.ok(
            codes.includes('COHERENCE') && codes.includes('UNSCOPED'),
            'the scan reads the codes of the steps',
        );
        assert.deepStrictEqual(
            codes.filter((code) => !checklist.includes(words[code] ?? code)),
            [],
            'a finding code without a checklist line',
        );
        const policy = lines.find((l) => l.startsWith('> **Audit Policy**')) ?? '';
        for (const needle of [
            'before reporting, an `ENGINE_INTEGRITY` warning in scope among them',
            'An unrecognized pre-flight failure halts here as in every mode; past it, report delivery is the only HALT point.',
        ])
            assert.ok(policy.includes(needle), `the audit policy states: ${needle}`);
    });

    test('the page on checksums names exactly the commands whose body runs the pre-flight, and no shipped text or page puts that check into every workflow (integrity.5)', () => {
        const running = shippedPages()
            .filter((rel) => rel.startsWith('skills/magicspec/workflows/'))
            .filter((rel) => readShipped(rel).includes('executor.js check-prerequisites'))
            .map((rel) => path.basename(rel, '.md'));
        const named = /The commands that start with it are ([^\n]*?)\.(?:\s|$)/.exec(
            readShipped('docs/checksums.md'),
        );
        assert.deepStrictEqual(
            [
                ...(named?.[1] ?? '').matchAll(/`\/magicspec ([a-z]+)`/g),
            ]
                .map((m) => m[1])
                .sort(),
            running.sort(),
            'the commands the page names and the bodies that run the pre-flight',
        );
        assert.ok(
            readShipped('skills/magicspec/references/init.md').includes(
                'Each command whose body names it (*Auto-Init*, *Pre-flight*) runs it by itself.',
            ),
            'the module says who runs it',
        );
        const everyWorkflow = /Step 0\W+(?:of|in|into) (?:all|every)\b|halts all workflows/i;
        assert.deepStrictEqual(
            shippedPages().filter((rel) => everyWorkflow.test(readShipped(rel))),
            [],
            'a text that puts the check into every workflow',
        );
    });

    test('shipped text and pages: every integrity or drift code they name is one a script prints or the audit judges (T235)', () => {
        const printed = listShipped('skills/magicspec/scripts', [
            '.js',
        ])
            .map(readShipped)
            .join('\n');
        // The audit itself draws this one from the scores `detect-communities` prints.
        const judged = [
            'BOUNDARY_DRIFT',
        ];
        const unknown = (/** @type {string} */ text) =>
            [
                ...text.matchAll(/\b[A-Z]+(?:_[A-Z]+)*_(?:DRIFT|INTEGRITY|REGISTRY|MISMATCH)\b/g),
            ]
                .map((m) => m[0])
                .filter((code) => !printed.includes(code) && !judged.includes(code));
        assert.deepStrictEqual(
            unknown('a `NO_SUCH_DRIFT` beside `ENGINE_INTEGRITY` and `BOUNDARY_DRIFT`'),
            [
                'NO_SUCH_DRIFT',
            ],
            'the scan tells a code no script prints from the others',
        );
        assert.deepStrictEqual(
            shippedPages().flatMap((rel) =>
                unknown(readShipped(rel)).map((code) => `${rel}: ${code}`),
            ),
            [],
        );
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5l. Containment quoting boundary. The ventilation scan for SDD references is
    //     a cognitive grep whose rules are prose, so the prose is the
    //     implementation. A blanket "a quoted occurrence is a mention" ahead of the
    //     match classes hid 92 of 279 matches in measured consumer projects; the
    //     harness pins who the precondition covers and what a consumer's quoted
    //     occurrence becomes. The hook sentence is pinned beside it: the hook
    //     stays behind when the scaffold is deleted, so the text may not say it
    //     goes with it.
    // ───────────────────────────────────────────────────────────────────────────
    test("shipped text: the containment scan keeps the quoting precondition for the engine's own files only, and reports a code-quoted occurrence in a consumer's product markdown", () => {
        const lines = analyzeWorkflowLines();

        const bullet = lines.find((l) => l.includes('**Precondition'));
        assert.ok(bullet, 'step 6 must carry the quoting precondition');
        for (const statement of [
            "the engine's own authored files in this engine's own repository only",
            'In a consumer project the precondition does not apply',
            'an occurrence inside a code span or a fence in a markdown product file is **reported**',
            'in the contextual sub-list when the passage reads as an illustration of a forbidden form rather than a use of it',
            'A passage that stops making sense uses the reference; one that reads the same only shows what a leak looks like',
            'is never silently skipped',
            'When it is unclear which, report it',
        ]) {
            assert.ok(bullet.includes(statement), `the precondition must state: ${statement}`);
        }
        assert.ok(
            !bullet.includes('**Precondition**: in a markdown product file'),
            'the precondition must not be stated for every markdown product file',
        );

        // The bullet sits ahead of the match classes: whatever it says reaches them.
        const bulletAt = lines.indexOf(bullet);
        const classesAt = lines.findIndex((l) => l.includes('Match classes (unconditional)'));
        assert.ok(
            bulletAt >= 0 && classesAt > bulletAt,
            'the precondition precedes the match classes it qualifies',
        );
    });

    test('shipped text: the scaffold-removal exemption says the pre-commit hook disarms itself and never that it is removed with the scaffold, in step 6a and in the rules (both copies)', () => {
        const repoRoot = path.resolve(TESTS_DIR, '..');
        const stepLine = analyzeWorkflowLines().find((l) =>
            l.includes('**Exempt**: the git pre-commit hook'),
        );
        assert.ok(stepLine, 'step 6a must exempt the hook');

        const rules = fs.readFileSync(
            path.join(repoRoot, 'skills', 'magicspec', 'references', 'rules', 'containment.md'),
            'utf8',
        );
        const start = rules.indexOf('**Exempt**: the git pre-commit hook');
        assert.ok(start >= 0, 'the rules must exempt the hook');
        const paragraph = rules.slice(start, rules.indexOf('\n\n', start)).replace(/\s+/g, ' ');

        for (const [where, text] of [
            [
                'step 6a',
                stepLine,
            ],
            [
                'skills/magicspec/references/rules/containment.md',
                paragraph,
            ],
        ]) {
            assert.doesNotMatch(
                text,
                /removed with|goes away with/,
                `${where}: the hook does not go with the scaffold`,
            );
            assert.match(text, /it disarms itself/, `${where}: the hook disarms itself`);
            assert.match(
                text,
                /with the engine folder absent it says so once and lets the commit through/,
                `${where}: what disarming means`,
            );
            assert.match(
                text,
                /stays behind when the scaffold is deleted/,
                `${where}: why it must`,
            );
        }

        // Generated and ignored by version control: absent on a fresh clone, identical where present.
        const twinPath = path.join(repoRoot, '.agents', 'rules', 'magicspec.md');
        if (fs.existsSync(twinPath)) {
            assert.strictEqual(
                fs.readFileSync(twinPath, 'utf8'),
                ruleFor(
                    fs.readFileSync(
                        path.join(repoRoot, 'skills', 'magicspec', 'CONSTITUTION.md'),
                        'utf8',
                    ),
                    '.claude/skills',
                ),
                'the projection under .agents/rules must carry the rule of its host',
            );
        }
    });

    test('rule kernel: CONSTITUTION.md stays within its size budget, keeps every section heading, and names each rule module that exists', () => {
        const skill = path.join(path.resolve(TESTS_DIR, '..'), 'skills', 'magicspec');
        const kernel = fs.readFileSync(path.join(skill, 'CONSTITUTION.md'), 'utf8');

        // The kernel is loaded into every turn of every session: its size is the budget.
        assert.ok(
            Buffer.byteLength(kernel) <= 16 * 1024,
            `the always-on rule is ${Buffer.byteLength(kernel)} bytes; move a section that has a trigger into references/rules/`,
        );
        for (let n = 1; n <= 12; n++) {
            assert.match(kernel, new RegExp(`^## ${n}\\. `, 'm'), `section ${n} keeps its heading`);
        }

        const moduleDir = path.join(skill, 'references', 'rules');
        const modules = fs.readdirSync(moduleDir).filter((f) => f.endsWith('.md'));
        assert.ok(modules.length >= 6, 'the sections with a trigger live in rule modules');
        for (const file of modules) {
            assert.ok(
                kernel.includes(`(references/rules/${file})`),
                `the kernel must link references/rules/${file}, or the module is never read`,
            );
        }
    });
};
