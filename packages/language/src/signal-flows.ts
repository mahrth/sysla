import type { PartPort, SignalFlow } from './generated/ast.js';

/** Message directions as seen by the component that owns the port. */
export function portFlows(port: Pick<PartPort, 'signal' | 'conjugated'>) {
    return (port.signal?.ref?.flows ?? []).map(flow => {
        let direction: SignalFlow['direction'] = flow.direction;
        if (port.conjugated) direction = direction === 'Output' ? 'Input' : 'Output';
        return { direction, name: flow.signal.$refText };
    });
}
