import { portFlows, memberName, multiplicityLabel, type Model, type Component, type PartPort, type ScenarioAction } from 'sysla-language';
import { concretePartCounts } from './generator-helpers.js';
import * as fs from 'node:fs';
import * as path from 'node:path';

export class GeneratorText {
    generate(model: Model, outputDir: string, baseName: string): string {
        const filePath = path.join(outputDir, `${baseName}.txt`);
        
        let output = `=== SysLa Model ${baseName} ===\n\n`;
        
        output += '--- Signals ---\n';
        for (const signal of model.signals) {
            output += `Signal: ${signal.name}\n`;
            for (const flow of signal.flows) output += `  ${flow.direction} ${flow.signal.$refText}\n`;
        }
        output += '\n';
        
        output += '--- Components ---\n';
        for (const component of model.components) {
            output += this.generateComponent(component);
            output += '\n';
        }
        
        // Preserve the modeled order and nesting of state actions and function steps.
        for (const definition of [...model.machines, ...model.functions]) {
            if (definition.$cstNode) output += `${definition.$cstNode.text}\n\n`;
        }
        for (const view of model.contexts) {
            output += `FunctionalContext ${view.owner.$refText}.${view.name} for ${view.subject.$refText}\n`;
            for (const interaction of view.interactions) {
                output += `    ${interaction.neighbor.$refText} ${interaction.direction} ${interaction.operation.$refText}\n`;
            }
            output += '\n';
        }
        const actionName = (action: ScenarioAction) => `${action.part.$refText}.${action.callee.$refText}`;
        for (const scenario of model.scenarios) {
            output += `Scenario ${scenario.owner.$refText}.${scenario.declaration.$refText}\n`;
            for (const step of scenario.steps) {
                if (step.$type === 'ScenarioAction') {
                    output += `    ${actionName(step)}\n`;
                } else {
                    output += '    Parallel\n';
                    for (const action of step.actions) output += `        ${actionName(action)}\n`;
                    output += '    Join\n';
                }
            }
            output += '\n';
        }

        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }
        fs.writeFileSync(filePath, output);
        
        return filePath;
    }

    private generateComponent(component: Component): string {
        let output = `\nComponent: ${component.name}\n`;
        
        for (const event of component.events) {
            const origin = event.part && event.source ? ` from ${event.part.$refText}.${event.source.$refText}` : '';
            output += `  Event ${event.name}${origin}\n`;
        }
        for (const operation of component.functions) {
            output += `  ${operation.$cstNode?.text ?? operation.name}\n`;
        }

        // Ports
        if (component.ports.length > 0) {
            output += '  Ports:\n';
            for (const partPort of component.ports) {
                output += this.generatePort(partPort, '    ');
            }
        }
        
        // Parts
        if (component.parts.length > 0) {
            const counts = concretePartCounts(component);
            output += '  Parts:\n';
            for (const part of component.parts) {
                const range = part.instance.multiplicity;
                const count = range && (range.unbounded || range.upper !== undefined)
                    ? ` (composition: ${counts.get(part.instance)})` : '';
                output += `    - ${part.component.ref?.name || '???'} as ${part.instance.name}${multiplicityLabel(range)}${count}\n`;
            }
        }
        
        // Connections
        if (component.connections.length > 0) {
            output += '  Connections:\n';
            for (const connection of component.connections) {
                const component1 = memberName(connection.components1.$refText, connection.components1Index);
                const component2 = memberName(connection.components2.$refText, connection.components2Index);
                const port1 = memberName(connection.port1.$refText, connection.port1Index);
                const port2 = memberName(connection.port2.$refText, connection.port2Index);
                
                output += `    - ${component1}:${port1} -> ${component2}:${port2}\n`;
            }
        }

        // Delegations
        if (component.delegations.length > 0) {
            output += '  Delegations:\n';
            for (const delegation of component.delegations) {
                const component2 = memberName(delegation.components2.$refText, delegation.components2Index);
                const port1 = memberName(delegation.port1.$refText, delegation.port1Index);
                const port2 = memberName(delegation.port2.$refText, delegation.port2Index);
                
                output += `    - ${port1} -> ${component2}:${port2}\n`;
            }
        }
        
        return output;
    }

    private generatePort(partPort: PartPort, indent: string): string {
        const port = partPort.port;
        let output = `${indent}Port ${port.name}${multiplicityLabel(port.multiplicity)}`;
        
        // Direction
        if (partPort.output) {
            output += ' (Output)';
        } else if (partPort.input) {
            output += ' (Input)';
        } else if (partPort.bidirectional) {
            output += ' (Bidirectional)';
        }
        
        // Signal
        if (partPort.signal) {
            output += ` Signal: ${partPort.signal.ref?.name || '???'}`;
        }
        
        if (partPort.conjugated) output += ' conjugated';
        if (partPort.shared) output += ' (shared)';
        output += '\n';
        
        for (const flow of portFlows(partPort)) output += `${indent}  ${flow.direction} ${flow.name}\n`;

        // Subports (if present)
        if (port.subports && port.subports.length > 0) {
            for (const subport of port.subports) {
                output += `${indent}  [${subport.name}${multiplicityLabel(subport.multiplicity)}]\n`;
            }
        }
        
        return output;
    }
}
