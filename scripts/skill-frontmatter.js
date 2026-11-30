#!/usr/bin/env node
// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// SKILL FRONTMATTER CHECKER
// ═══════════════════════════════════════════════════════════════════════════
//
// The validity limits and the Selection Signal rules of the frontmatter of a skill's
// router (l2-skill-wrappers.md §2.3), as one checker the harness runs over every
// router of the repository. The wrapper generator this code was written for is gone;
// the rules are not.

const NAME_MAX_LENGTH = 64;
const DESCRIPTION_MAX_LENGTH = 1024;
const NAME_GRAMMAR = /^[a-z0-9-]+$/;

/** Words the target skill format reserves inside a `name`. Kept here and nowhere else. */
const RESERVED_NAME_WORDS = [
    'anthropic',
    'claude',
];

/** First- and second-person words a third-person description never contains. */
const PERSON_WORD = /\b(?:I|we|my|you|your)\b/i;

/** The "when" half of a description: a sentence that begins `Use when`. */
const USE_WHEN_SENTENCE = /(?:^|[.!?]\s+)Use when\b/;

/**
 * Collects indented continuation lines belonging to one top-level scalar.
 *
 * @param {string[]} lines - Frontmatter lines.
 * @param {number} start - Line containing the scalar key.
 * @returns {string[]} Non-empty continuation lines, trimmed.
 */
function continuationOf(lines, start) {
    const tail = [];
    for (let i = start + 1; i < lines.length; i++) {
        if (lines[i].trim() === '') {
            tail.push('');
            continue;
        }
        if (!/^\s/.test(lines[i])) break;
        tail.push(lines[i].trim());
    }
    return tail.filter(Boolean);
}

/**
 * @param {string} head - Scalar text after the key.
 * @param {string[]} continuation - Indented continuation lines.
 * @returns {{ present: true, parsed: boolean, value: string }}
 */
function parseQuotedScalar(head, continuation) {
    const text = [
        head,
        ...continuation,
    ].join(' ');
    const quote = text[0];
    let value = '';
    for (let i = 1; i < text.length; i++) {
        const ch = text[i];
        if (quote === '"' && ch === '\\') {
            value += text[i + 1] ?? '';
            i++;
            continue;
        }
        if (ch !== quote) {
            value += ch;
            continue;
        }
        if (quote === "'" && text[i + 1] === "'") {
            value += "'";
            i++;
            continue;
        }
        const after = text.slice(i + 1).trim();
        return {
            present: true,
            parsed: after === '' || after.startsWith('#'),
            value,
        };
    }
    return {
        present: true,
        parsed: false,
        value,
    };
}

/**
 * @param {string} head - Scalar text after the key.
 * @param {string[]} continuation - Indented continuation lines.
 * @returns {{ present: true, parsed: boolean, value: string }}
 */
function parsePlainScalar(head, continuation) {
    const value = [
        head,
        ...continuation,
    ]
        .join(' ')
        .replace(/\s+#.*$/, '')
        .trim();
    const unparsable = /:(\s|$)/.test(value) || /^[[{*&!%@`]/.test(value);
    return {
        present: true,
        parsed: !unparsable,
        value,
    };
}

/**
 * Reads one top-level scalar from a frontmatter block as its parsed value, so
 * a quoted or folded multi-line value is measured as its text and not as its
 * first line. This is not a YAML parser: it understands plain, quoted and
 * block (`>` / `|`) scalars and flags the plain-scalar shapes YAML itself
 * rejects (a colon followed by a space, a leading indicator character), which
 * is what an unparsable description looks like to a host.
 *
 * @param {string} frontmatterBody - Text between the `---` fences.
 * @param {string} key - Top-level key to read.
 * @returns {{ present: boolean, parsed: boolean, value: string }}
 */
function readScalar(frontmatterBody, key) {
    const lines = frontmatterBody.split(/\r?\n/);
    const start = lines.findIndex((line) => line.startsWith(`${key}:`));
    if (start === -1) {
        return {
            present: false,
            parsed: true,
            value: '',
        };
    }

    const head = lines[start].slice(key.length + 1).trim();
    const continuation = continuationOf(lines, start);
    if (/^[>|][+-]?\d*[+-]?$/.test(head)) {
        return {
            present: true,
            parsed: true,
            value: continuation.join(' '),
        };
    }
    if (head.startsWith('"') || head.startsWith("'")) {
        return parseQuotedScalar(head, continuation);
    }
    return parsePlainScalar(head, continuation);
}

/**
 * @param {{ name: string, frontmatter: string, synthesized: boolean }} projection
 * @returns {Array<{ field: string, rule: string }>}
 */
function checkName(projection) {
    const problems = [];
    const name = readScalar(projection.frontmatter, 'name');
    if (!name.present || !name.parsed || name.value === '') {
        return [
            {
                field: 'name',
                rule: name.present && !name.parsed ? 'does not parse' : 'missing or blank',
            },
        ];
    }

    if (name.value.length > NAME_MAX_LENGTH) {
        problems.push({
            field: 'name',
            rule: `${name.value.length.toLocaleString('en-US')} characters, limit ${NAME_MAX_LENGTH}`,
        });
    }
    if (!NAME_GRAMMAR.test(name.value)) {
        problems.push({
            field: 'name',
            rule: 'only lowercase letters, digits and hyphens are allowed',
        });
    }
    if (RESERVED_NAME_WORDS.some((word) => name.value.includes(word))) {
        problems.push({
            field: 'name',
            rule: 'contains a word the target skill format reserves',
        });
    }
    if (name.value !== projection.name) {
        problems.push({
            field: 'name',
            rule: `differs from the workflow file name (expected ${projection.name})`,
        });
    }
    return problems;
}

/**
 * @param {{ name: string, frontmatter: string, synthesized: boolean }} projection
 * @returns {Array<{ field: string, rule: string }>}
 */
function checkDescription(projection) {
    const problems = [];
    const description = readScalar(projection.frontmatter, 'description');
    if (!description.present || !description.parsed || description.value === '') {
        return [
            {
                field: 'description',
                rule:
                    description.present && !description.parsed
                        ? 'does not parse'
                        : 'missing or blank',
            },
        ];
    }

    const text = description.value;
    if (text.length > DESCRIPTION_MAX_LENGTH) {
        problems.push({
            field: 'description',
            rule: `${text.length.toLocaleString('en-US')} characters, limit ${DESCRIPTION_MAX_LENGTH.toLocaleString('en-US')}`,
        });
    }
    if (/[<>]/.test(text)) {
        problems.push({
            field: 'description',
            rule: 'contains a "<" or ">" character',
        });
    }
    if (projection.synthesized) {
        problems.push({
            field: 'description',
            rule: 'synthesized by the generator: the workflow has no frontmatter block',
        });
        return problems;
    }
    if (!USE_WHEN_SENTENCE.test(text)) {
        problems.push({
            field: 'description',
            rule: 'no "Use when" sentence',
        });
    }
    const person = text.match(PERSON_WORD);
    if (person) {
        problems.push({
            field: 'description',
            rule: `first- or second-person word "${person[0]}"`,
        });
    }
    return problems;
}

/**
 * Checks the frontmatter a wrapper is about to be written with: the format's
 * validity limits and the form rules a script can decide. The judgment rules
 * (a discriminating `Use when` sentence, leading with the primary use) stay
 * with review and the selection cases.
 *
 * @param {{ name: string, frontmatter: string, synthesized: boolean }} projection
 * @returns {Array<{ field: string, rule: string }>} One entry per violated rule; empty when valid.
 */
function checkProjection(projection) {
    const problems = checkName(projection);
    return [
        ...problems,
        ...checkDescription(projection),
    ];
}

module.exports = {
    checkProjection,
    readScalar,
    RESERVED_NAME_WORDS,
};
