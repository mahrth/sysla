import type { Model, Component } from 'sysla-language';
import { GraphVizGeneratorBase, type GraphGenerator } from './graphviz-generator.js';
import { Composition } from './generator-helpers.js';

export class GeneratorCompositionFull extends GraphVizGeneratorBase implements GraphGenerator {

    generate(model: Model, outputDir: string): string[] {
        return this.generateGraphs(model.components, {
            outputDir,
            getName: component => `${component.name}_Composition`,
            compile: component => this.compileComponent(component)
        });
    }

    generateForComponent(component: Component, args: { outputDir: string; model?: Model }): string[] {
        return this.generateGraphs([component], {
            outputDir: args.outputDir,
            getName: c => `${c.name}_Composition`,
            compile: c => this.compileComponent(c)
        });
    }

    private compileComponent(component: Component): string {
        let output = this.beginGraph(`${component.name} — Composition`);
        if (component.parts.length === 0) {
            return output + this.renderComponentNode(component) + '}\n';
        }

        const view = new Composition(component);
        const external = this.renderExternalPorts(component, view.ports());
        output += external.output;

        for (const part of view.parts()) {
            if (part.component.ref) {
                output += this.renderComponentNode(part.component.ref, part, view.ports(part));
            }
        }
        for (const connection of view.connections) {
            output += this.renderConnection(connection);
        }

        for (const resolved of view.delegations) {
            output += this.renderDelegation(resolved, external.nodes.get(resolved.port)!);
        }
        return output + '}\n';
    }
}
