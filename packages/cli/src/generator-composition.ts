import type { Model, Component } from 'sysla-language';
import { GraphVizGeneratorBase, type GraphGenerator } from './graphviz-generator.js';
import { Composition, type InternalConnection, type InternalDelegation, type PartView, type PortView } from './generator-helpers.js';

export class GeneratorComposition extends GraphVizGeneratorBase implements GraphGenerator {

    generate(model: Model, outputDir: string): string[] {
        this.resetIds();
        const graphNames: string[] = [];

        for (const component of model.components) {
            const componentGraphNames = this.generateForComponent(component, {
                model,
                outputDir
            });
            graphNames.push(...componentGraphNames);
        }

        return graphNames;
    }

    generateForComponent(component: Component, args: { outputDir: string; model?: Model }): string[] {
        this.resetIds();
        const graphNames: string[] = [];
        const view = new Composition(component);
        const neighborhoods = new Map<PartView, { connections: InternalConnection[]; delegations: InternalDelegation[] }>();
        function neighborhood(part: PartView) {
            let group = neighborhoods.get(part);
            if (!group) {
                group = { connections: [], delegations: [] };
                neighborhoods.set(part, group);
            }
            return group;
        }
        for (const link of view.connections) {
            neighborhood(link.anchor1.partComponent).connections.push(link);
            if (link.anchor2.partComponent !== link.anchor1.partComponent) {
                neighborhood(link.anchor2.partComponent).connections.push(link);
            }
        }
        for (const link of view.delegations) {
            neighborhood(link.anchor.partComponent).delegations.push(link);
        }
        for (const [part, { connections, delegations }] of neighborhoods) {
            this.resetIds();
            const name = `${component.name}_Composition_${part.instance.name}`;
            this.writeDotFile(args.outputDir, name, this.compileNeighbors(component, part, connections, delegations));
            graphNames.push(name);
        }
        return graphNames;
    }

    private compileNeighbors(
        parent: Component,
        partComponent: PartView,
        connections: InternalConnection[],
        delegations: InternalDelegation[]
    ): string {
        let output = this.beginGraph(`${partComponent.instance.name} : ${partComponent.component.ref?.name} — Connections`);
        const portsByInstance = new Map<PartView, Set<PortView>>();
        portsByInstance.set(partComponent, new Set(delegations.map(delegation => delegation.anchor.partPort)));
        for (const connection of connections) {
            for (const anchor of [connection.anchor1, connection.anchor2]) {
                const ports = portsByInstance.get(anchor.partComponent) ?? new Set<PortView>();
                ports.add(anchor.partPort);
                portsByInstance.set(anchor.partComponent, ports);
            }
        }
        for (const [instance, ports] of portsByInstance) {
            const component = instance.component.ref;
            if (component) {
                output += this.renderComponentNode(component, instance, [...ports]);
            }
        }
        for (const connection of connections) {
            output += this.renderConnection(connection);
        }
        const external = this.renderExternalPorts(parent, [...new Set(delegations.map(delegation => delegation.port))]);
        output += external.output;
        for (const delegation of delegations) {
            output += this.renderDelegation(delegation, external.nodes.get(delegation.port)!);
        }
        return output + '}\n';
    }
}
