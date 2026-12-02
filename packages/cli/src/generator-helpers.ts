import { isSingleton, memberName, multiplicityLabel, type Multiplicity, type Component, type Instance, type MemberIndex, type PartComponent,
    type PartPort, type Port } from 'sysla-language';

export interface PartView {
    instance: Pick<Instance, 'name' | 'multiplicity'>;
    component: PartComponent['component'];
}

export interface PortView extends Pick<PartPort, 'input' | 'output' | 'bidirectional' | 'conjugated' | 'shared' | 'signal'> {
    port: Pick<Port, 'name' | 'multiplicity' | 'subports'>;
}

export interface Anchor {
    partComponent: PartView;
    partPort: PortView;
}

export interface InternalConnection {
    anchor1: Anchor;
    anchor2: Anchor;
}

export interface InternalDelegation {
    port: PortView;
    anchor: Anchor;
}

/** Dense, one-based occurrences. Both ends of a connection and the target of a delegation allocate parts. */
export function concretePartCounts(component: Component): Map<Instance, number> {
    const counts = new Map(component.parts.map(({ instance }) => [instance, instance.multiplicity?.lower ?? 1]));
    function include(instance: Instance | undefined, index?: MemberIndex) {
        if (instance && index) counts.set(instance, Math.max(counts.get(instance)!, index.value));
    }
    for (const link of component.connections) {
        include(link.components1.ref, link.components1Index);
        include(link.components2.ref, link.components2Index);
    }
    for (const link of component.delegations) include(link.components2.ref, link.components2Index);
    return counts;
}

// A full composition also shows unwired members. Keep large or open ranges compact.
function remainingName(name: string, value: Multiplicity, used: number): string | undefined {
    const upper = (value.upper ?? value.lower) - used;
    if (!value.unbounded && upper === 0) return undefined;
    const count = multiplicityLabel({
        lower: value.lower - used, upper: value.upper === undefined ? undefined : upper, unbounded: value.unbounded
    });
    return `${name} (remaining)${count}`;
}

/** Intern referenced occurrences so tables, detail views and edges share endpoint identities. */
export class Composition {
    readonly connections: InternalConnection[];
    readonly delegations: InternalDelegation[];
    private readonly instances = new Map<PartComponent, Map<number, PartView>>();
    private readonly sockets = new Map<PartView | Component, Map<PartPort, Map<number, PortView>>>();

    constructor(readonly owner: Component) {
        this.connections = owner.connections.map(link => ({
            anchor1: this.anchor(link.components1.ref!, link.components1Index, link.port1.ref!, link.port1Index),
            anchor2: this.anchor(link.components2.ref!, link.components2Index, link.port2.ref!, link.port2Index)
        }));
        this.delegations = owner.delegations.map(link => ({
            port: this.socket(owner, link.port1.ref!, link.port1Index),
            anchor: this.anchor(link.components2.ref!, link.components2Index, link.port2.ref!, link.port2Index)
        }));
    }

    parts(): PartView[] {
        const counts = concretePartCounts(this.owner);
        return this.owner.parts.flatMap(part => {
            if (isSingleton(part.instance.multiplicity)) return [part];
            const members = this.instances.get(part);
            const views = members ? [...members.values()] : [];
            const remaining = counts.get(part.instance)! - views.length;
            if (remaining > 0) {
                const label = members ? ' (remaining)' : '';
                const name = `${part.instance.name}${label} [${remaining}]`;
                views.push({ component: part.component, instance: { name } });
            }
            return views;
        });
    }

    ports(part?: PartView): PortView[] {
        const ports = part ? part.component.ref!.ports : this.owner.ports;
        const sockets = this.sockets.get(part ?? this.owner);
        return ports.flatMap(port => {
            const members = sockets?.get(port);
            if (!members) return [port];
            const views = [...members.values()];
            const name = remainingName(port.port.name, port.port.multiplicity!, members.size);
            if (name) views.push({ ...port, port: { name, subports: port.port.subports } });
            return views;
        });
    }

    private anchor(instance: Instance, index: MemberIndex | undefined, port: Port, socketIndex?: MemberIndex): Anchor {
        const part = instance.$container;
        let view: PartView = part;
        if (index && !isSingleton(instance.multiplicity)) {
            const members = this.instances.get(part) ?? new Map<number, PartView>();
            view = members.get(index.value) ?? {
                component: part.component, instance: { name: memberName(instance.name, index) }
            };
            members.set(index.value, view);
            this.instances.set(part, members);
        }
        return { partComponent: view, partPort: this.socket(view, port, socketIndex) };
    }

    private socket(owner: PartView | Component, port: Port, index?: MemberIndex): PortView {
        const declaration = port.$container;
        if (declaration.$type !== 'PartPort') throw new Error('Expected a top-level port');
        if (!index || isSingleton(port.multiplicity)) return declaration;
        const ports = this.sockets.get(owner) ?? new Map<PartPort, Map<number, PortView>>();
        const members = ports.get(declaration) ?? new Map<number, PortView>();
        const view = members.get(index.value) ?? {
            ...declaration, port: { name: memberName(port.name, index), subports: port.subports }
        };
        members.set(index.value, view);
        ports.set(declaration, members);
        this.sockets.set(owner, ports);
        return view;
    }
}
