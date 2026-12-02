import { describe, expect, test } from 'vitest';
import { parseModel } from './helpers.js';

async function errorMessages(text: string): Promise<string[]> {
    const document = await parseModel(text);
    expect(document.parseResult.parserErrors).toHaveLength(0);
    return (document.diagnostics ?? []).filter(diagnostic => diagnostic.severity === 1)
        .map(diagnostic => typeof diagnostic.message === 'string' ? diagnostic.message : diagnostic.message.value);
}

describe('Validating connections', () => {
    test.each([
        ['Output Data', 'Input Data', true],
        ['Input Data', 'Output Data', true],
        ['Bidirectional Data', 'Bidirectional Data', true],
        ['', '', true],
        ['Output Data', 'Output Data', false],
        ['Input Data', 'Input Data', false],
        ['Output Data', 'Input Other', false],
        ['Bidirectional Data', 'Input Data', false],
        ['Output Data', '', false]
    ])('%s to %s: valid=%s', async (source, sink, valid) => {
        const errors = await errorMessages(`
            Signal Data
            Signal Other
            Component Source Port P ${source}
            Component Sink Port P ${sink}
            Component Root
                Part Source as source
                Part Sink as sink
                Connection source:P - sink:P
        `);
        expect(errors.length === 0).toBe(valid);
    });

    test('rejects multiple connections to one instance port', async () => {
        const errors = await errorMessages(`
            Signal Data
            Component Source Port P Output Data
            Component Sink Port P Input Data
            Component Root
                Part Source as source
                Part Sink as a
                Part Sink as b
                Connection source:P - a:P
                Connection source:P - b:P
        `);
        expect(errors).toContain('Port ist mehrfach verbunden.');
    });

    test('allows the same port on separate instances', async () => {
        const errors = await errorMessages(`
            Signal Data
            Component Source Port P Output Data
            Component Sink Port P Input Data
            Component Root
                Part Source as source1
                Part Source as source2
                Part Sink as a
                Part Sink as b
                Connection source1:P - a:P
                Connection source2:P - b:P
        `);
        expect(errors).toHaveLength(0);
    });

    test.each([
        ['Connection a_b:c - x:P', 'Connection a:b_c - y:P'],
        ['Connection x:P - a_b:c', 'Connection y:P - a:b_c']
    ])('distinguishes underscore-containing endpoint names: %s; %s', async (first, second) => {
        const errors = await errorMessages(`
            Component Device Port c Port b_c
            Component Peer Port P
            Component Root
                Part Device as a_b
                Part Device as a
                Part Peer as x
                Part Peer as y
                ${first}
                ${second}
        `);
        expect(errors).toHaveLength(0);
    });

    test('rejects reuse of an underscore-containing endpoint on either connection side', async () => {
        const errors = await errorMessages(`
            Component Device Port data_port
            Component Root
                Part Device as source_device
                Part Device as a
                Part Device as b
                Connection source_device:data_port - a:data_port
                Connection b:data_port - source_device:data_port
        `);
        expect(errors).toEqual(['Port ist mehrfach verbunden.']);
    });
});

describe('Validating delegations', () => {
    test.each([
        ['Input Data', 'Input Data', true],
        ['Output Data', 'Output Data', true],
        ['Bidirectional Data', 'Bidirectional Data', true],
        ['', '', true],
        ['Input Data', 'Output Data', false],
        ['Output Data', 'Input Data', false],
        ['Input Data', 'Input Other', false],
        ['Bidirectional Data', 'Input Data', false]
    ])('%s to %s: valid=%s', async (outer, inner, valid) => {
        const errors = await errorMessages(`
            Signal Data
            Signal Other
            Component Leaf Port P ${inner}
            Component Root
                Port P ${outer}
                Part Leaf as leaf
                Delegation P - leaf:P
        `);
        expect(errors.length === 0).toBe(valid);
    });

    test('rejects delegating a port that is already connected', async () => {
        const errors = await errorMessages(`
            Signal Data
            Component Source Port P Output Data
            Component Sink Port P Input Data
            Component Root
                Port P Input Data
                Part Source as source
                Part Sink as sink
                Connection source:P - sink:P
                Delegation P - sink:P
        `);
        expect(errors).toContain('Port ist mehrfach verbunden.');
    });

    test('rejects multiple delegations of the same external port', async () => {
        const errors = await errorMessages(`
            Signal Data
            Component Sink Port P Input Data
            Component Root
                Port P Input Data
                Part Sink as a
                Part Sink as b
                Delegation P - a:P
                Delegation P - b:P
        `);
        expect(errors).toContain('Port ist mehrfach verbunden.');
    });

    test('distinguishes underscore-containing endpoints of separate delegations', async () => {
        const errors = await errorMessages(`
            Component Device Port c Port b_c
            Component Root
                Port First Port Second
                Part Device as a_b
                Part Device as a
                Delegation First - a_b:c
                Delegation Second - a:b_c
        `);
        expect(errors).toHaveLength(0);
    });

    test('allows delegating the same port definition on separate instances', async () => {
        const errors = await errorMessages(`
            Component Device Port data_port
            Component Root
                Port First Port Second
                Part Device as a
                Part Device as b
                Delegation First - a:data_port
                Delegation Second - b:data_port
        `);
        expect(errors).toHaveLength(0);
    });

    test('distinguishes underscore-containing endpoints across a connection and a delegation', async () => {
        const errors = await errorMessages(`
            Component Device Port c Port b_c
            Component Peer Port P
            Component Root
                Port External
                Part Device as a_b
                Part Device as a
                Part Peer as peer
                Connection a_b:c - peer:P
                Delegation External - a:b_c
        `);
        expect(errors).toHaveLength(0);
    });

    test('rejects multiple delegations to an underscore-containing instance port', async () => {
        const errors = await errorMessages(`
            Component Device Port data_port
            Component Root
                Port First Port Second
                Part Device as child_device
                Delegation First - child_device:data_port
                Delegation Second - child_device:data_port
        `);
        expect(errors).toEqual(['Port ist mehrfach verbunden.']);
    });

    test('rejects connecting and delegating the same underscore-containing endpoint', async () => {
        const errors = await errorMessages(`
            Component Device Port data_port
            Component Root
                Port External
                Part Device as child_device
                Part Device as peer
                Connection peer:data_port - child_device:data_port
                Delegation External - child_device:data_port
        `);
        expect(errors).toEqual(['Port ist mehrfach verbunden.']);
    });
});

describe('Part and port multiplicities', () => {
    const model = `Signal Data
        Component Device Port Socket [4] [Port Pin] Bidirectional Data
        Component Root Port External [2] Bidirectional Data Part Device as units [2..*]
    `;
    test('resolves concrete part and port members in connections and delegations', async () => {
        expect(await errorMessages(model + `
            Connection units[2]:Socket[1] - units[1]:Socket[1]
            Delegation External[2] - units[4]:Socket[2]
        `)).toEqual([]);
    });
    test.each([
        'Connection units:Socket[1] - units[2]:Socket[2]',
        'Connection units[1]:Socket - units[2]:Socket[2]',
        'Connection units[0]:Socket[1] - units[2]:Socket[2]',
        'Connection units[9007199254740992]:Socket[1] - units[2]:Socket[2]',
        'Delegation External[1] - units[2]:Socket[5]',
        'Delegation External - units[2]:Socket[2]',
        'Delegation External[1] - units[1]:Socket[1] Connection units[1]:Socket[1] - units[2]:Socket[2]'
    ])('rejects invalid selection or reuse: %s', async wiring => {
        expect((await errorMessages(model + wiring)).length).toBeGreaterThan(0);
    });
    test('allows part indices up to a finite upper bound, including optional members', async () => {
        for (const range of ['[0..1]', '[0..3]', '[2..3]', '[3]']) {
            const last = range === '[0..1]' ? 1 : 3;
            const declaration = `Component A Port P Component Root Port External Part A as a ${range}`;
            expect(await errorMessages(declaration + ` Delegation External - a[${last}]:P`)).toEqual([]);
            expect(await errorMessages(declaration + ` Delegation External - a[${last + 1}]:P`)).toHaveLength(1);
        }
    });
    test('rejects inverted and unsafe bounds', async () => {
        const errors = await errorMessages('Component A Port P [5..2] Component B Part A as a [9007199254740992]');
        expect(errors).toHaveLength(2);
    });
    test('reserves an optional part for configurations that guarantee its existence', async () => {
        expect(await errorMessages('Component A Port P Component Root Part A as a [0..1]')).toEqual([]);
        expect(await errorMessages('Component A Port P Function f() Component Root Part A as a [0..1] Scenario S Scenario Root.S a.f')).toHaveLength(1);
    });
    test('treats a singleton and its explicit first member as the same socket', async () => {
        expect(await errorMessages(`Component A Port P [1] Component R Part A as a [1] Part A as b Part A as c
            Connection a:P - b:P Connection a[1]:P[1] - c:P`)).toContain('Port ist mehrfach verbunden.');
    });
    test('shared allows distinct peers, rejects duplicate links and exclusive delegation', async () => {
        const shared = `Signal Data Component A Port P Bidirectional Data shared
            Component Root Port Boundary Bidirectional Data Part A as a [3]
            Connection a[1]:P - a[2]:P Connection a[3]:P - a[1]:P `;
        expect(await errorMessages(shared)).toEqual([]);
        expect(await errorMessages(shared + 'Connection a[2]:P - a[1]:P')).toHaveLength(1);
        expect(await errorMessages(shared + 'Delegation Boundary - a[1]:P')).toContain('Port ist mehrfach verbunden.');
    });
});

describe('Static composite signals', () => {
    const signals = `Signal Command [start, stop]
        Signal Status as Event
        Signal ClientExchange Output Command Input Status`;
    const connection = (client: string, server: string) => `${signals}
        Component Client Port RJ45 ${client}
        Component Server Port RJ45 ${server}
        Component System Part Client as client Part Server as server
        Connection client:RJ45 - server:RJ45`;
    const normal = 'Bidirectional ClientExchange';
    const conjugate = normal + ' conjugated';

    test('connects opposite orientations and reuses a message in another exchange', async () => {
        expect(await errorMessages(connection(normal, conjugate) + ' Signal MonitorExchange Output Status')).toEqual([]);
        expect(await errorMessages(connection(conjugate, normal))).toEqual([]);
    });

    test.each([normal, conjugate])('rejects equal orientations: %s', async port => {
        expect(await errorMessages(connection(port, port))).toHaveLength(1);
    });

    test('checks nominal type and overall port direction', async () => {
        expect(await errorMessages(connection(normal, 'Bidirectional Other conjugated') +
            ' Signal Other Output Command Input Status')).toHaveLength(1);
        expect(await errorMessages(`${signals} Component Client Port RJ45 Output ClientExchange`))
            .toEqual(['The flows of ClientExchange at this port require direction Bidirectional.']);
        expect(await errorMessages(`${signals} Signal Updates Output Status
            Component Consumer Port RX Input Updates conjugated`)).toEqual([]);
        expect(await errorMessages(`${signals} Signal Updates Output Status
            Component Producer Port TX Bidirectional Updates`)).toHaveLength(1);
    });

    test('requires a message reference and reports repeated declarations', async () => {
        expect(await errorMessages('Signal A Output A')).toHaveLength(1);
        expect(await errorMessages('Signal A Output B Signal B Input A')).toHaveLength(2);
        expect(await errorMessages('Signal Exchange Output Unknown')).toHaveLength(1);
        expect(await errorMessages('Signal Message Signal Exchange Input Message Input Message')).toHaveLength(1);
        expect(await errorMessages('Signal Message Component A Port P Output Message conjugated')).toHaveLength(1);
    });

    test('preserves the orientation across a delegation', async () => {
        const delegated = (outer: string) => `${signals}
            Component Worker Port P ${conjugate}
            Component Server Port P ${outer} Part Worker as worker Delegation P - worker:P`;
        expect(await errorMessages(delegated(conjugate))).toEqual([]);
        expect(await errorMessages(delegated(normal))).toHaveLength(1);
    });

    test('preserves conjugated as a name in existing models', async () => {
        expect(await errorMessages('Signal conjugated Component A Port conjugated Input conjugated')).toEqual([]);
    });
});
