import type { MemberIndex, Multiplicity } from './generated/ast.js';

export function multiplicityLabel(value?: Pick<Multiplicity, 'lower' | 'upper' | 'unbounded'>): string {
    if (!value) return '';
    const upper = value.unbounded ? '*' : value.upper;
    return upper === undefined ? ` [${value.lower}]` : ` [${value.lower}..${upper}]`;
}

export function memberName(name: string, index?: MemberIndex): string {
    return index ? `${name}[${index.value}]` : name;
}

export function isSingleton(value?: Multiplicity): boolean {
    return !value || (value.lower === 1 && !value.unbounded && (value.upper ?? 1) === 1);
}
