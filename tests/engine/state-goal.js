// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { createTempWorkspace, requireFromFixture, cleanup } = require('./lib/base');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // 7g. update-state.js — the goal block of live memory (GM-3)
    // ───────────────────────────────────────────────────────────────────────────
    const GOAL_FIXTURE = {
        statement: 'the import works end to end for all three formats',
        phase: 3,
        phaseTo: 5,
        taskLimit: 5,
        bound: 'give up after 5 rounds without progress',
        withoutProgress: 1,
        tasksDone: 2,
        iterations: 4,
        phasesDone: 1,
        started: '2026-11-12 09:00',
        criteria: [
            {
                state: 'met',
                text: 'CSV import round-trips',
                check: 'scenario S-1 passes',
            },
            {
                state: 'open',
                text: 'JSON import round-trips',
                check: 'scenario S-2 passes',
            },
            {
                state: 'blocked',
                text: 'XML import - namespaces',
                check: 'a decision on the parser',
            },
        ],
        consents: [
            {
                action: 'delete the old importer',
                reason: 'a destructive action',
            },
        ],
        premises: [
            {
                premise: 'JSON numbers are read as decimals',
                override: '/magicspec spec amend l1-import.md "read as floats"',
            },
        ],
    };

    test('the goal block renders and parses to the same object, a separator inside a text cannot split a line wrongly, and a file with no named goal reads as none (GM-3)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { normalizeGoal, renderGoalSection, parseGoalSection } = requireFromFixture(
                tempDir,
                'lib',
                'goal-block.js',
            );
            const goal = normalizeGoal({
                ...GOAL_FIXTURE,
                criteria: [
                    {
                        state: 'open',
                        text: 'one — two',
                        check: 'a — b',
                    },
                ],
            });
            assert.strictEqual(
                goal.criteria[0].text,
                'one - two',
                'the separator inside a text is replaced',
            );
            assert.deepStrictEqual(
                parseGoalSection(`# State\n\n${renderGoalSection(goal)}\n## Progress\n`),
                goal,
            );
            // Phase and count forms record without a statement.
            const phaseOnly = normalizeGoal({
                phase: 4,
            });
            assert.deepStrictEqual(parseGoalSection(renderGoalSection(phaseOnly)), phaseOnly);
            assert.strictEqual(parseGoalSection('# Goal\n\n<!-- nothing recorded -->\n'), null);
            assert.strictEqual(parseGoalSection('# State\n'), null);
        } finally {
            cleanup(tempDir);
        }
    });

    test('a goal names a range of phases, records the premises the pursuit accepted, gives way to the criteria and never to a refusal when the block is full, and reads a block that predates both (GM-3, GM-9, GM-11)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { normalizeGoal, renderGoalSection, parseGoalSection, describeScope, GoalError } =
                requireFromFixture(tempDir, 'lib', 'goal-block.js');
            const refusedFor = (goal, label) =>
                assert.throws(
                    () => normalizeGoal(goal),
                    (error) =>
                        error instanceof GoalError &&
                        /phaseTo/.test(/** @type {Error} */ (error).message),
                    label,
                );

            // A range names itself the way the commands spell it, and reads back to the same goal.
            const range = normalizeGoal({
                phase: 3,
                phaseTo: 5,
                taskLimit: 5,
            });
            assert.ok(renderGoalSection(range).includes('- **Target phase:** 3..5\n'));
            assert.deepStrictEqual(parseGoalSection(renderGoalSection(range)), range);
            assert.strictEqual(describeScope(range), 'M3..M5 5 tasks');
            assert.strictEqual(
                describeScope(
                    normalizeGoal({
                        phase: 3,
                        phaseTo: 5,
                    }),
                ),
                'M3..M5',
            );
            refusedFor(
                {
                    statement: 'g',
                    phaseTo: 5,
                },
                'a range with no first phase',
            );
            refusedFor(
                {
                    phase: 5,
                    phaseTo: 3,
                },
                'a range that ends before it starts',
            );
            refusedFor(
                {
                    phase: 3,
                    phaseTo: 4.5,
                },
                'a last phase that is not whole',
            );
            refusedFor(
                {
                    phase: 3,
                    phaseTo: 0,
                },
                'a last phase below one',
            );
            const single = normalizeGoal({
                phase: 3,
                phaseTo: 3,
            });
            assert.strictEqual(single.phaseTo, null, 'a range of one phase is no range');
            assert.ok(renderGoalSection(single).includes('- **Target phase:** 3\n'));

            // A premise is two texts, rendered after the consents, oldest first, with the same separator rule.
            const premised = normalizeGoal({
                statement: 'g',
                consents: [
                    {
                        action: 'a',
                        reason: 'r',
                    },
                ],
                premises: [
                    {
                        premise: 'one — two',
                        override: 'a — b',
                    },
                    {
                        premise: 'second',
                        override: 'c',
                    },
                ],
            });
            assert.deepStrictEqual(premised.premises[0], {
                premise: 'one - two',
                override: 'a - b',
            });
            const text = renderGoalSection(premised);
            assert.ok(text.includes('- [premise] one - two — a - b\n'));
            assert.ok(
                text.indexOf('- [consent]') < text.indexOf('- [premise] one - two') &&
                    text.indexOf('- [premise] one - two') < text.indexOf('- [premise] second'),
                'the premises follow the consents, the oldest first',
            );
            assert.deepStrictEqual(parseGoalSection(text), premised);
            assert.throws(
                () =>
                    normalizeGoal({
                        statement: 'g',
                        premises: [
                            {
                                premise: 'only one text',
                            },
                        ],
                    }),
                GoalError,
            );

            // A full block drops the oldest premises and counts them; it is refused only for what is not a premise.
            const open = (count) =>
                Array.from(
                    {
                        length: count,
                    },
                    (_, i) => ({
                        state: 'open',
                        text: `criterion ${i}`,
                        check: 'c',
                    }),
                );
            const ten = Array.from(
                {
                    length: 10,
                },
                (_, i) => ({
                    premise: `premise ${i}`,
                    override: `o${i}`,
                }),
            );
            const linesOf = (goal) => renderGoalSection(normalizeGoal(goal)).trimEnd().split('\n');
            const crowded = linesOf({
                statement: 'g',
                criteria: open(12),
                premises: ten,
                premisesDropped: 3,
            });
            assert.strictEqual(crowded.length, 28, 'the block fills its bound and no more');
            assert.deepStrictEqual(
                crowded.filter((line) => line.startsWith('- [premise]')),
                [
                    4,
                    5,
                    6,
                    7,
                    8,
                    9,
                ].map((i) => `- [premise] premise ${i} — o${i}`),
                'the oldest four gave way, the newest six stay',
            );
            assert.ok(
                crowded.includes('- **Premises dropped:** 7'),
                'the count adds to the one already recorded',
            );
            const oneLeft = linesOf({
                statement: 'g',
                criteria: open(18),
                premises: [
                    ten[0],
                    ten[1],
                ],
            });
            assert.deepStrictEqual(
                oneLeft.slice(-1),
                [
                    '- **Premises dropped:** 2',
                ],
                'with one line left the count takes it and no premise is kept',
            );
            const none = linesOf({
                statement: 'g',
                criteria: open(19),
                premises: ten,
            });
            assert.strictEqual(none.length, 28);
            assert.ok(
                !none.some((line) => /premise/i.test(line)),
                'with no line left no premise and no count is written, and the write is not refused',
            );
            assert.throws(
                () =>
                    renderGoalSection(
                        normalizeGoal({
                            statement: 'g',
                            criteria: open(30),
                        }),
                    ),
                GoalError,
                'criteria over the bound are still refused',
            );

            // A block with no premises reads with those fields empty.
            const old = parseGoalSection(
                '# Goal\n\n- **Goal:** g\n- **Target phase:** 3\n- **Without progress:** 1\n- [open] a — b\n',
            );
            assert.strictEqual(old.phase, 3);
            assert.strictEqual(old.withoutProgress, 1);
            assert.deepStrictEqual(old.criteria, [
                {
                    state: 'open',
                    text: 'a',
                    check: 'b',
                },
            ]);
            assert.strictEqual(old.phaseTo, null);
            assert.deepStrictEqual(old.premises, []);
            assert.strictEqual(old.premisesDropped, 0);
        } finally {
            cleanup(tempDir);
        }
    });
};
