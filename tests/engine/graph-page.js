// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// THE PAGE OF THE GRAPH (what a person sees and operates in a browser)
// ═══════════════════════════════════════════════════════════════════════════
//
// The page is built through the executor from the fixture set `good`, and its own script is run
// against a stand-in of the document and of the drawing library, which records what it is told.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { TESTS_DIR, cleanup, scriptsDir } = require('./lib/base');
const { simExec } = require('./lib/sim');
const { makeSetProject } = require('./lib/doc-set');

/**
 * Builds the page of the fixture set.
 *
 * @returns {string} The page.
 */
function buildPage() {
    const dir = makeSetProject('good');
    try {
        const built = simExec(dir, [
            'build-spec-graph',
            '--html',
        ]);
        assert.strictEqual(built.status, 0, built.stdout + built.stderr);
        return fs.readFileSync(path.join(dir, '.magicspec', '.graph', 'graph.html'), 'utf8');
    } finally {
        cleanup(dir);
    }
}

/**
 * A stand-in of one element: it keeps what the page writes and the handlers the page adds.
 *
 * @returns {any} The element.
 */
function element() {
    /** @type {Record<string, (event: any) => void>} */
    const handlers = {};
    /** @type {Record<string, string>} */
    const attributes = {};
    const classes = new Set();
    /** @type {any} */
    const self = {
        innerHTML: '',
        textContent: '',
        value: '',
        handlers,
        attributes,
        classList: {
            toggle: (/** @type {string} */ name, /** @type {boolean} */ on) =>
                on ? classes.add(name) : classes.delete(name),
            contains: (/** @type {string} */ name) => classes.has(name),
        },
        setAttribute: (/** @type {string} */ name, /** @type {string} */ value) => {
            attributes[name] = value;
        },
        addEventListener: (/** @type {string} */ name, /** @type {any} */ handler) => {
            handlers[name] = handler;
        },
    };
    return self;
}

/**
 * Runs the script of a page.
 *
 * @param {string} html - The page.
 * @param {string[]} [media] - The media queries that match.
 * @returns {any} What the page made: its elements, the two data sets and the network.
 */
function openPage(html, media = []) {
    /** @type {Record<string, any>} */
    const elements = {};
    const frame = element();
    const byId = (/** @type {string} */ id) => {
        elements[id] ||= element();
        return elements[id];
    };
    byId('graph').querySelector = () => frame;
    /** @type {any[]} */
    const sets = [];
    class DataSet {
        /** @param {any[]} items */
        constructor(items) {
            this.items = new Map(
                items.map((item) => [
                    item.id,
                    {
                        ...item,
                    },
                ]),
            );
            this.updates = 0;
            sets.push(this);
        }
        /** @param {any} change */
        update(change) {
            this.updates++;
            for (const item of [
                change,
            ].flat())
                this.items.set(item.id, {
                    ...this.items.get(item.id),
                    ...item,
                });
        }
        /** @param {any} visit */
        forEach(visit) {
            this.items.forEach(visit);
        }
        /** @param {any} id */
        get(id) {
            return this.items.get(id);
        }
    }
    /** @type {any} */
    const network = {
        handlers: {},
        told: [],
    };
    class Network {
        /** @param {any} _container @param {any} _data @param {any} options */
        constructor(_container, _data, options) {
            network.options = options;
        }
    }
    /** @type {any} */ for (const name of [
        'on',
        'once',
    ])
        Network.prototype[name] = (/** @type {string} */ event, /** @type {any} */ handler) => {
            network.handlers[event] = handler;
        };
    /** @type {any} */ for (const name of [
        'selectNodes',
        'focus',
        'setOptions',
    ])
        Network.prototype[name] = (/** @type {any[]} */ ...args) => {
            network.told.push([
                name,
                ...args,
            ]);
        };

    const script = /<script>\n([\s\S]*?)<\/script>/.exec(html);
    assert.ok(script, 'the page holds its script');
    /** @type {any} */
    const sandbox = {
        document: {
            getElementById: byId,
            body: element(),
        },
        vis: {
            DataSet,
            Network,
        },
        setTimeout: (/** @type {() => void} */ run) => run(),
        clearTimeout: () => {},
    };
    sandbox.window = {
        matchMedia: (/** @type {string} */ query) => ({
            matches: media.some((part) => query.includes(part)),
        }),
    };
    // The text is the generator's own source, run with nothing of the harness in reach.
    vm.runInNewContext(script[1], sandbox);
    const [nodes, edges] = sets;
    return {
        elements,
        frame,
        nodes,
        edges,
        network,
        /** @param {string} text */
        type(text) {
            elements.search.value = text;
            elements.search.handlers.input.call(elements.search, {});
        },
        /** @param {number} index */
        choose(index) {
            const button = {
                getAttribute: () => String(index),
            };
            elements['search-results'].handlers.click({
                target: {
                    closest: () => button,
                },
            });
        },
    };
}

/** The labels the page lists as matches, in their order. @param {any} page */
const listed = (page) =>
    [
        ...page.elements['search-results'].innerHTML.matchAll(/<span>([^<]*)<\/span>/g),
    ].map((m) => m[1]);

module.exports = () => {
    test('graph page: a search changes the nodes and the edges in one batch each, keeps the colour of a type and leaves nothing behind when it is emptied (graph.7)', () => {
        const page = openPage(buildPage());
        const colours = () =>
            [
                ...page.nodes.items.values(),
            ].map((n) => [
                n.id,
                n.color.background,
                n.shape,
                n.group,
            ]);
        const drawn = colours();
        const fresh = JSON.stringify([
            ...page.nodes.items.values(),
        ]);
        assert.ok(drawn.length > 10, 'the fixture has nodes to search');
        assert.ok(
            drawn.every(([, , , group]) => group === undefined),
            'no node is in a group: the library lays the colours of a group over its own',
        );

        page.type('hello.1');
        assert.strictEqual(page.nodes.updates, 1, 'one call for all the nodes');
        assert.strictEqual(page.edges.updates, 1, 'one call for all the edges');
        assert.deepStrictEqual(colours(), drawn, 'the colours and the shapes stay');
        const states = [
            ...page.nodes.items.values(),
        ];
        const back = states.filter((n) => n.opacity < 1);
        assert.ok(back.length > 0 && back.length < states.length, 'the others step back');
        assert.ok(back.every((n) => !n.id.includes('hello.1')));
        const matching = new Set(states.filter((n) => n.opacity === 1).map((n) => n.id));
        for (const edge of page.edges.items.values())
            assert.strictEqual(
                edge.hidden,
                !matching.has(edge.from) && !matching.has(edge.to),
                `${edge.from} → ${edge.to}`,
            );

        page.type('');
        assert.strictEqual(page.elements['search-status'].textContent, '');
        assert.strictEqual(page.elements['search-results'].innerHTML, '');
        assert.ok(
            [
                ...page.edges.items.values(),
            ].every((e) => e.hidden === false),
            'every edge is drawn again',
        );
        assert.strictEqual(
            JSON.stringify(
                [
                    ...page.nodes.items.values(),
                ].map(({ opacity, ...rest }) => {
                    assert.strictEqual(opacity, 1);
                    return rest;
                }),
            ),
            fresh,
            'each node is as it was drawn',
        );
    });

    test('graph page: a search says how many nodes match or that none does, lists the nearest first and opens one without a pointer (graph.7)', () => {
        const page = openPage(buildPage());
        const status = () => page.elements['search-status'].textContent;
        const total = page.nodes.items.size;

        page.type('  HELLO ');
        const found = listed(page);
        assert.strictEqual(status(), `${found.length} of ${total} nodes match.`);
        assert.strictEqual(found[0], 'hello', 'the exact name comes first');

        page.choose(0);
        const [selected, focused] = page.network.told;
        assert.strictEqual(selected[0], 'selectNodes');
        assert.strictEqual(focused[0], 'focus');
        assert.strictEqual(
            selected[1][0],
            focused[1],
            'the node opened is the one brought into view',
        );
        assert.match(page.elements['inspector-content'].innerHTML, /Label: <\/span>.*?>hello</);
        assert.match(status(), /nodes match\. hello is in the inspector\.$/);

        page.type('no such node');
        assert.strictEqual(status(), 'No node matches.');
        assert.deepStrictEqual(listed(page), []);

        page.network.handlers.click({
            nodes: [
                focused[1],
            ],
        });
        assert.match(page.elements['inspector-content'].innerHTML, /Label: <\/span>.*?>hello</);
        page.network.handlers.click({
            nodes: [],
        });
        assert.match(page.elements['inspector-content'].innerHTML, /open one from the search/);
    });

    /** Puts other nodes into a built page. @param {string} html @param {any[]} nodes */
    const withNodes = (html, nodes) =>
        html.replace(
            /var rawNodes = .*;/,
            () => `var rawNodes = ${JSON.stringify(nodes).replace(/</g, '\\u003c')};`,
        );
    /** @param {string} label @param {number} degree */
    const unit = (label, degree) => ({
        id: `unit:${degree}`,
        label,
        type: 'unit',
        degree,
    });

    test('graph page: a long list is cut and says so, the exact name comes first, then those that begin with the word, and what is listed is escaped (graph.7)', () => {
        const html = buildPage();
        const long = openPage(
            withNodes(
                html,
                Array.from(
                    {
                        length: 60,
                    },
                    (_, i) => unit(`<i>port ${i}</i>`, i),
                ),
            ),
        );
        long.type('port');
        assert.strictEqual(
            long.elements['search-status'].textContent,
            '60 of 60 nodes match, the first 50 listed.',
        );
        const list = long.elements['search-results'].innerHTML;
        assert.strictEqual((list.match(/<li>/g) || []).length, 50);
        assert.ok(list.includes('&lt;i&gt;port 59&lt;/i&gt;') && !list.includes('<i>'));

        const mixed = openPage(
            withNodes(html, [
                unit('an airport', 9),
                unit('port 1', 2),
                unit('port 2', 5),
                unit('Port', 1),
                unit('other', 3),
            ]),
        );
        mixed.type('port');
        assert.deepStrictEqual(listed(mixed), [
            'Port',
            'port 2',
            'port 1',
            'an airport',
        ]);
    });

    test('graph page: the graph takes keys only while it has the focus, has a name, and rests for a person who asked for less motion (graph.7)', () => {
        const html = buildPage();
        const page = openPage(html);
        assert.deepStrictEqual(
            {
                ...page.network.options.interaction.keyboard,
            },
            {
                enabled: true,
                bindToWindow: false,
            },
            'a key typed into the search is no command of the graph',
        );
        assert.strictEqual(page.frame.attributes.role, 'application');
        assert.match(page.frame.attributes['aria-label'], /arrow keys/);
        assert.match(html, /\.vis-network:focus-visible \{ outline: 2px/);
        assert.strictEqual(page.network.handlers.stabilizationIterationsDone, undefined);
        page.type('hello');
        page.choose(0);
        assert.strictEqual(page.network.told[1][2].animation.duration, 300);

        const calm = openPage(html, [
            'prefers-reduced-motion',
        ]);
        calm.network.handlers.stabilizationIterationsDone();
        assert.strictEqual(
            JSON.stringify(calm.network.told),
            '[["setOptions",{"physics":false}]]',
            'the layout done, nothing moves',
        );
        calm.type('hello');
        calm.choose(0);
        assert.strictEqual(calm.network.told[2][2].animation, false);

        const narrow = openPage(html, [
            'max-width: 700px',
        ]);
        narrow.elements['summary-toggle'].handlers.click();
        assert.strictEqual(narrow.elements['summary-toggle'].attributes['aria-expanded'], 'true');
        narrow.type('hello');
        narrow.choose(0);
        assert.strictEqual(
            narrow.elements['summary-toggle'].attributes['aria-expanded'],
            'false',
            'the summary leaves the place of the inspector free',
        );
    });

    test('graph page: every colour of the page passes the contrast check, and a name has an outline (graph.7)', () => {
        const html = buildPage();
        const contrast = require(
            path.join(scriptsDir, '..', 'roles', 'ui-ux-designer', 'checks', 'contrast.cjs'),
        );
        /** @param {RegExp} pattern */
        const colour = (pattern) => {
            const found = pattern.exec(html);
            assert.ok(found, String(pattern));
            return found[1];
        };
        const page = colour(/body \{ background: (#\w+)/);
        const field = colour(/#search-box input \{[^}]*background: (#\w+)/);
        const button = colour(/#search-box button \{[^}]*background: (#\w+)/);
        const drawn = openPage(html);
        const pairs = [
            `${colour(/input::placeholder \{ color: (#\w+)/)} on ${field}`,
            `${colour(/#search-box input \{[^}]*border: 1px solid (#\w+)/)} on ${field} ui`,
            `${colour(/#search-box button \{[^}]*border: 1px solid (#\w+)/)} on ${button} ui`,
            `${colour(/\.muted \{ color: (#\w+)/)} on ${page}`,
            ...[
                ...drawn.edges.items.values(),
            ].map((e) => `${e.color.color} on ${page} ui`),
            ...[
                ...drawn.nodes.items.values(),
            ].flatMap((n) => [
                `${n.color.background} on ${page} ui`,
                `${n.font.color} on ${n.font.strokeColor}`,
            ]),
        ];
        const verdict = contrast.run([
            ...new Set(pairs),
        ]);
        assert.ok(verdict.ok, verdict.lines.join('\n'));
        assert.ok(
            [
                ...drawn.nodes.items.values(),
            ].every((n) => n.font.strokeWidth >= 3 && n.font.strokeColor === page),
            'a name is readable over another node',
        );
    });

    test('graph page: the body and the guide say what its colours mean and that its library is loaded (graph.7)', () => {
        const body = fs.readFileSync(
            path.join(scriptsDir, '..', 'workflows', 'analyze.md'),
            'utf8',
        );
        const guide = fs.readFileSync(path.join(TESTS_DIR, '..', 'docs', 'graph.md'), 'utf8');
        const places = {
            body: body
                .split('\n')
                .filter((line) => line.includes('.magicspec/.graph/graph.html'))
                .join('\n'),
            guide: guide.slice(
                guide.indexOf('## 7. Visualization'),
                guide.indexOf('## 8. Advisory Signal'),
            ),
        };
        for (const [name, place] of Object.entries(places)) {
            assert.match(place, /type of a node/, name);
            assert.match(place, /unpkg\.com/, name);
            assert.doesNotMatch(place, /self-contained|community colou?r/i, name);
        }
    });
};
