// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// CONTRAST OF A FOREGROUND ON ITS BACKGROUND (WCAG 2.2)
// ═══════════════════════════════════════════════════════════════════════════
//
// Started by `role-check ui-ux-designer contrast "{foreground} on {background} [use] [level]"…`.
// A value it cannot read is an error, never a guess: a pass that nobody computed is worth less
// than no answer.

/** The ratio each use needs at each level. A part of the interface has a requirement at AA only. */
const NEEDED = {
    text: {
        aa: 4.5,
        aaa: 7,
    },
    large: {
        aa: 3,
        aaa: 4.5,
    },
    ui: {
        aa: 3,
    },
};

const PAIR = /^(\S.*?) on (\S.*?)(?: (text|large|ui))?(?: (aa|aaa))?$/;
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
const RGB = /^rgba?\((\d+(?:\.\d+)?), ?(\d+(?:\.\d+)?), ?(\d+(?:\.\d+)?)(?:, ?(\d*\.?\d+))?\)$/;

/**
 * Reads a colour as a stylesheet writes it in hexadecimal or as a browser reports it.
 *
 * @param {string} text - The colour, in lower case.
 * @returns {{channels: number[], alpha: number}} Red, green and blue from 0 to 255, and the opacity from 0 to 1.
 */
function readColour(text) {
    if (HEX.test(text)) {
        const digits = text.slice(1);
        const pairs =
            digits.length < 6
                ? Array.from(digits, (digit) => digit + digit)
                : digits.match(/../g) || [];
        const [red, green, blue, alpha = 255] = pairs.map((pair) => Number.parseInt(pair, 16));
        return {
            channels: [
                red,
                green,
                blue,
            ],
            alpha: alpha / 255,
        };
    }
    const [, ...parts] = RGB.exec(text) || [];
    const channels = parts.slice(0, 3).map(Number);
    const alpha = Number(parts[3] ?? 1);
    if (channels.length < 3 || channels.some((value) => value > 255) || alpha > 1)
        throw new Error(
            `'${text}' is no colour this check reads: #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(r, g, b) or rgba(r, g, b, a)`,
        );
    return {
        channels,
        alpha,
    };
}

/**
 * The relative luminance of an opaque colour.
 *
 * @param {number[]} channels - Red, green and blue from 0 to 255.
 * @returns {number} From 0 (black) to 1 (white).
 */
function luminance(channels) {
    const [red, green, blue] = channels.map((value) => {
        const share = value / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * The contrast ratio of two opaque colours, cut to two decimals: a ratio a little under what is
 * needed is never shown as reaching it.
 *
 * @param {number[]} one - Red, green and blue from 0 to 255.
 * @param {number[]} other - The same of the second colour.
 * @returns {number} From 1 to 21.
 */
function contrastRatio(one, other) {
    const lights = [
        luminance(one),
        luminance(other),
    ];
    const ratio = (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
    // The addend absorbs the error of the arithmetic, which would cut 21 to 20.99.
    return Math.floor(ratio * 100 + 1e-9) / 100;
}

/**
 * Judges one pair.
 *
 * @param {string} value - `{foreground} on {background} [text|large|ui] [aa|aaa]`.
 * @returns {{line: string, ok: boolean}} The answer in words, and whether the pair passes.
 */
function judge(value) {
    const read = PAIR.exec(value.trim().replace(/\s+/g, ' ').toLowerCase());
    if (!read)
        throw new Error(
            `'${value}' is no pair: write "{foreground} on {background} [text|large|ui] [aa|aaa]"`,
        );
    const [, front, back, use = 'text', level = 'aa'] = read;
    const needed = NEEDED[use][level];
    if (needed === undefined)
        throw new Error(
            `'${value}': a part of the interface has no requirement at AAA, only at AA`,
        );
    const over = readColour(front);
    const under = readColour(back);
    if (under.alpha < 1)
        throw new Error(
            `'${value}': the background is translucent, so its colour depends on what lies under it; give the colour that is seen, the least favourable one where it varies`,
        );
    const seen = over.channels.map(
        (channel, index) => channel * over.alpha + under.channels[index] * (1 - over.alpha),
    );
    const ratio = contrastRatio(seen, under.channels);
    const ok = ratio >= needed;
    return {
        line: `${front} on ${back}: ${ratio}, needs ${needed} (${use}, ${level.toUpperCase()}) — ${ok ? 'passes' : 'fails'}`,
        ok,
    };
}

/**
 * Judges every pair it is given.
 *
 * @param {string[]} values - The pairs.
 * @returns {{lines: string[], ok: boolean}} One line for each pair, and whether all of them pass.
 */
function run(values) {
    if (values.length === 0)
        throw new Error(
            'give at least one pair: "{foreground} on {background} [text|large|ui] [aa|aaa]"',
        );
    const verdicts = values.map(judge);
    return {
        lines: verdicts.map((verdict) => verdict.line),
        ok: verdicts.every((verdict) => verdict.ok),
    };
}

module.exports = {
    run,
};
