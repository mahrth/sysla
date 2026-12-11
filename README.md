# SysLa

SysLa – A Textual DSL for AI-Assisted Model-Based Systems Engineering

SysLa describes the structure and behavior of hardware and software systems in `.sysla` files. Components have ports, contain parts, and own functions and state machines. Scenarios show how parts interact. The language is built with Langium and TypeScript.

You can edit and validate models in VSCodium/VS Code and generate text summaries and diagrams as Graphviz DOT files and PDFs. Behavioral models document system operation. Simulation and executable code generation are outside the current implementation.

Jump to: [Quick start](#quick-start) · [Installation](#installation-and-prerequisites) · [Editor](#starting-the-sysla-editor) · [Language](#writing-a-model) · [Behavior and states](#modeling-behavior-and-states) · [Diagrams and PDFs](#generating-diagrams-and-pdfs) · [Development](#developing-sysla) · [Troubleshooting](#known-limitations-and-troubleshooting) · [Ideas and TODOs](TODO.md)

## Quick start

Prerequisites: Git, Node.js, npm, Graphviz, and VSCodium or VS Code for the editor.
Run project commands from the repository root unless instructed otherwise.

```bash
git clone https://github.com/mahrth/sysla.git
cd sysla
npm install
npm run langium:generate
npm run build
npm run gen -- demos/Computer/Computer.sysla
```

Output is written to `generated/Computer/`. Generate PDFs:

```bash
cd generated/Computer
./gen-pdfs.sh
cd ../..
```

On Windows, run `.\generated\Computer\gen-pdfs.bat` from the repository root in PowerShell or Command Prompt. Install Graphviz for Windows and check that `dot -V` works in that terminal.

Start the editor:

```bash
codium .
```

In VSCodium, open **Run and Debug** (`Ctrl+Shift+D`), select **Run Extension (No Debug)**, and press `F5`. Open `demos/Computer/Computer.sysla` in the new window. For VS Code, use `code .` instead; the remaining steps are the same.

## Installation and prerequisites

### Node.js, npm, and Graphviz

Use Node.js 24 LTS for development. The workspace supports Node.js 22 from `22.12.0` and Node.js 24 or newer, with npm `10.2.3` or newer. The Volta entries pin the tested environment: Node.js `24.18.0` and npm `11.16.0`.
The editor extension requires VSCodium/VS Code `1.91.0` or newer.

Graphviz provides the `dot` command for PDF generation. On Ubuntu:

```bash
sudo apt install graphviz
```

Check your installations:

```bash
node --version
npm --version
dot -V
```

Python and pip are not required for the regular SysLa build.
Running `npm install` from the repository root installs the dependencies for all three workspace packages. Keep `package-lock.json` together with the package manifests in version control so that other machines use the same dependency versions. With a matching lockfile, use `npm ci` for reproducible installations.

### npm dependency and installation-script warnings

Check dependency advisories with `npm audit`. `npm audit fix` updates packages within the declared version ranges; advisories that require changes to these ranges need a deliberate update followed by grammar generation, a clean build, and tests:

```bash
npm run langium:generate
npm run build:clean
npm test
```

Avoid applying `npm audit fix --force` without reviewing its proposed changes.
The build uses native Node.js file operations instead of `shx`, avoiding its additional dependency chain.

Recent npm versions also warn about unreviewed dependency installation scripts.
The root `package.json` explicitly approves `esbuild@0.25.12`: its installer prepares and checks the native binary used to bundle the editor extension. After intentionally updating esbuild, review the new version's installer before approving it from the repository root:

```bash
npm approve-scripts --allow-scripts-pending
npm approve-scripts esbuild
```

The first command lists pending scripts; the second records approval for the installed esbuild version. See the [npm script-approval documentation](https://docs.npmjs.com/cli/v11/commands/npm-approve-scripts/). 
The message about packages "looking for funding" is informational.

### VSCodium or VS Code on Ubuntu

A native DEB/APT installation is recommended for this workflow.
VSCodium provides packages named `codium_…_amd64.deb` for x86-64 machines on its
[releases page](https://github.com/VSCodium/vscodium/releases).
Run this command from the download directory:

```bash
sudo apt install ./codium_*_amd64.deb
```

For automatic updates, configure the repository using the [VSCodium installation instructions](https://vscodium.com/install). Alternatively, install VS Code as a DEB/APT package using the [official Linux instructions](https://code.visualstudio.com/docs/setup/linux).

Flatpak uses an additional runtime environment, which may prevent direct access to development tools installed on the host. This can cause differences between the Linux terminal and the integrated terminal. The [VS Code Flatpak documentation](https://github.com/flathub/com.visualstudio.code) describes SDK extensions and how to use a host shell. The official [VS Code Snap](https://snapcraft.io/code) uses `--classic` and does not use the same sandbox as Flatpak.

On Ubuntu, a VSCodium Anylinux AppImage displayed a prompt to disable the user namespace restriction system-wide through `/etc/sysctl.d/20-fix-namespaces.conf`. A native VSCodium installation was used instead for the setup described here. Ubuntu uses AppArmor to restrict user namespaces to explicitly permitted applications. If needed, prefer an application-specific permission for the editor over disabling the restriction system-wide. See the [Ubuntu AppArmor documentation](https://documentation.ubuntu.com/security/security-features/privilege-restriction/apparmor/). Using `--no-sandbox` is also not recommended as a permanent solution.

If tool versions differ between the two terminals, compare:

```bash
type -a node npm python3
node --version
npm --version
```

Also check the shell, its startup files, `PATH`, and any activated Python virtual environments.

## Starting the SysLa editor

The SysLa extension is located in `packages/extension`. This workflow loads it directly from the source project; publishing it or installing it from an extension marketplace is not required.

1. Open the entire repository root with `codium .` or `code .`.
2. For the initial setup, run `npm run langium:generate` and `npm run build` in the integrated terminal.
3. Open **Run and Debug** (`Ctrl+Shift+D`).
4. Select **Run Extension (No Debug)** and press `F5`.
5. In the second window, the Extension Development Host, open a `.sysla` file or your model folder.

Launching the extension automatically runs the `build` task. The second window provides syntax highlighting, completion, reference navigation, and diagnostics for SysLa. For a model spread across multiple files, open their shared model folder so the language server can find all of them.

**Run Extension (Debug Mode)** sets `DEBUG_BREAK=1`, causing the language server to wait for a debugger. During development, use **Attach to Language Server** after launching it, or use the combined configuration **Run Extension + Attach to Server**. For normal model editing, choose **No Debug**.

Launch configurations are defined in [.vscode/launch.json](.vscode/launch.json), and build tasks in [.vscode/tasks.json](.vscode/tasks.json).

## Writing a model

A complete small example:

```sysla
Signal Data

Component Source
    Port Value Output Data

Component Sink
    Port Value Input Data

Component Device
    Port Value Input Data
    Part Sink as sink
    Delegation Value - sink:Value

Component System
    Part Source as source
    Part Device as device
    Connection source:Value - device:Value
```

`System` contains the instances `source` and `device`. The source supplies `Data` to the input port of `device`. That external port is delegated to the input port of the internal instance `sink`.

| Construct     | Meaning                                                | Example                                  |
| ------------- | ------------------------------------------------------ | ---------------------------------------- |
| `Signal`      | Named signal type, such as data, heat, or voltage      | `Signal Data`                            |
| `Component`   | Reusable component definition                          | `Component Source`                       |
| `Port`        | Interface with an optional direction and signal type   | `Port Value Output Data`                 |
| `Part … as …` | Instance of a component inside another component       | `Part Source as source`                  |
| `Connection`  | Connection between ports of two internal instances     | `Connection source:Value - device:Value` |
| `Delegation`  | Delegation of an external port to an internal instance | `Delegation Value - sink:Value`          |

Keywords are English and case-sensitive. The syntax uses no braces or semicolons; indentation is for readability. A new `Component` starts the next component definition. Names start with a letter or `_` and may include digits after the first character. Comments use `//` or `/* … */`.

A port can be `Input`, `Output`, or `Bidirectional`. If a direction is specified, a signal type must follow. Ports without a direction or signal type can be used for mechanical connections, for example:

```text
Port Screw
Port RJ45 [Port Ethernet] Bidirectional Data
```

Subports such as `Ethernet` can be represented. Connections and delegations currently resolve only ports defined directly on the component; addressing nested subports is not implemented.

### Composite signals on a physical port

Declare the messages exchanged on a single port from one endpoint's perspective (here, Client’s perspective):

```sysla
Signal Command
Signal Status
Signal CommandAndStatus
    Output Command
    Input Status

Component Client
    Port RJ45 [Port Ethernet] Bidirectional CommandAndStatus

Component Server
    Port RJ45 [Port Ethernet] Bidirectional CommandAndStatus conjugated
```

The client sends commands and receives status. At the server, `conjugated` reverses each message direction. A connection pairs opposite orientations of the same exchange type.
A delegation preserves the orientation. The port direction must agree with the effective
flows: use `Bidirectional` for a mix of inputs and outputs, or the matching direction for a one-way exchange. Composition diagrams label both ends of the physical link.

Each flow references an individual signal, which can also be used on other ports or in 
other exchanges. The declarations describe permitted directions. They impose no message order.

### Part and port multiplicities

Append a count or range to a part role or port name. An omitted multiplicity denotes exactly one.
Examples include `Part Drone as drones [1..*]`, `Part Sensor as sensor [0..1]` and
`Port RJ45 [8] Bidirectional EthernetFrame`. The upper bound can be finite or unbounded.
A range describes the permitted number of members in a configuration.

In a concrete composition, select sockets and parts with one-based indices:

```sysla
Part Switch as switches [3]
Connection switches[1]:RJ45[1] - switches[2]:RJ45[1]
Connection switches[1]:RJ45[3] - switches[3]:RJ45[1]
```

The decomposition declares the permitted part count. In the composition, connections and delegations determine the concrete count for each role: take the greater of the declared minimum and the highest part index used. For example, with `Part Drone as drones [1..*]`, using `drones[4]:WLAN` includes drones 1 through 4. Only explicit connections create links. With no wiring, the composition uses the declared minimum. A finite upper bound still applies.

Socket indices select ports guaranteed by their declaration. A part or port declared as exactly one can be used directly. Behavior and functional contexts currently require singleton references. Full compositions show wired members individually and group unwired members. Detail diagrams focus on the selected instance.

Each socket normally has one available connection. Mark a port `shared` to allow distinct
peers to use the same physical interface, as in `Port WLAN Bidirectional StatusReport shared`. Each `Connection` describes a peer pair. The signal still specifies the information exchanged.

### Validation rules

The editor checks references and model rules including the following:

- Both ports of a connection or delegation must have the same signal type, or neither port may have a signal type.
- Directed connections pair `Output` with `Input`.
- Delegations require matching directions: `Input` to `Input`, `Output` to `Output`.
- A bidirectional port can only be paired with another bidirectional port.
- Each port member can be connected once unless declared `shared`. Delegation reserves the port member exclusively.

The implementation is in [sysla-validator.ts](packages/language/src/sysla-validator.ts).

### Splitting models across files

The CLI automatically loads all `.sysla` files directly in the directory of the specified file. No `import` statements are needed. This CLI loading mechanism does not search subdirectories recursively.

Keep related definitions in one folder and independent models in separate folders. By default, the selected file determines the output folder name; all models in the same directory are processed. See [demos/DemoMulti1](demos/DemoMulti1) for a complete example.

## Modeling behavior and states

The [AlarmSystem tutorial](demos/AlarmSystem/README.md) follows an alarm from its neighbors' perspective down to the detector that processes camera frames. The excerpts below come from its final stage. Declare a `Function`, `Scenario`, or `StateMachine` inside its owning component. To define its behavior, start a top-level definition with the qualified name, such as `Function AlarmSystem.startWarning`. The declaration and definition can live in different files in the same model folder.

### External functions and scenarios

Which services does the alarm offer its neighbors? A `FunctionalContext` selects one part of the enclosing component with `for`. Each row connects a neighboring part to a function declared by the selected part's component type.

```sysla
FunctionalContext Supersystem.AlarmContext for alarm
    user <-> monitorEnvironment
    environment -> monitorEnvironment
    user -> resetAlarm
    user -> setDetectionSensitivity
```

Read each arrow from the neighbor's position on the left. The environment contributes to monitoring (`->`), and the user both interacts with monitoring and observes its result (`<->`). Use `<-` for an interaction directed only toward the neighbor.

A `Scenario` shows one sequence across parts. Declare `Scenario MotionAlarmAndReset` in `Component Supersystem`. Each step of its definition names a part and a function that part provides. Steps follow the written order. A `Parallel` … `Join` block groups concurrent steps. [Supersystem model](demos/AlarmSystem/v04-integrated-behavior/Supersystem.sysla)

```sysla
Scenario Supersystem.MotionAlarmAndReset
    environment.startMovement
    alarm.startWarning
    user.perceiveAlarm
    user.reset
    alarm.stopWarning
```

### From a signal to an event

The alarm receives a signal of type `OperatingCommand [on, off]` at its physical `OperatingSwitch` port. It declares two events, `Event SwitchOnRequested` and `Event SwitchOffRequested`. Its handler translates the received value into the corresponding event.

```sysla
Function AlarmSystem.handleOperatingCommand
    Receive OperatingCommand at OperatingSwitch as command
    Case command
        on  -> Emit SwitchOnRequested
        off -> Emit SwitchOffRequested
```

`Receive` binds the received value to a local name. `Case` selects a branch by that value, and `Emit` raises an event of the component. When reception itself is the trigger, declare the signal `as Event`. For example, receiving `Signal ResetCommand as Event` at the alarm's input lets a transition use `on ResetCommand` directly.

### States, guards, and actions

`Component AlarmSystem` declares `StateMachine AlarmBehavior`. Its definition identifies the initial state and the events that can change it. [AlarmSystem model](demos/AlarmSystem/v04-integrated-behavior/AlarmSystem.sysla)

```sysla
StateMachine AlarmSystem.AlarmBehavior
    Initial Off
    State Off
    State Normal
    State Alarm
        Entry startWarning
        Exit stopWarning

    Transition Off -> Normal on SwitchOnRequested [camera.isReady()] / logStart()
    Transition Normal -> Alarm on AlarmDetected
    Transition Alarm -> Normal on ResetCommand
    Transition Normal -> Off on SwitchOffRequested
    Transition Alarm -> Off on SwitchOffRequested
```

Read the first transition from left to right. In `Off`, a switch-on request can take the alarm to `Normal` if the camera is ready. The guard in brackets calls a parameterless function declared by the camera as `Function isReady() returns Boolean query`. The function after `/` runs when that transition is taken. A reset that returns the alarm to `Normal` therefore skips `logStart()`.

`Entry`, `Do`, and `Exit` associate functions with entering, occupying, and leaving a state. Here, every transition into `Alarm` starts the warning, and either way out stops it. The declaration `Event AlarmDetected from detector.MotionDetected` maps the detector's event to the alarm's own trigger.

### Function flows and state preconditions

What happens on entry to `Alarm`? The definition of `startWarning` refines that single function into two concurrent calls on the same component. The branches meet at `Join`.

```sysla
Function AlarmSystem.startWarning
    Parallel
        Call sirenOn
        Call warningLampOn
    Join
```

A function can accept typed arguments and declare when it may start. For example, the alarm passes the observation received at its camera port to `Call evaluateObservation(observation)`. The precondition belongs to the function declaration, so it applies wherever the function is called.

```sysla
Function evaluateObservation(observation: EnvironmentalLight) requires AlarmBehavior.Normal or AlarmBehavior.Alarm
```

Here either state satisfies `requires`. For a flow with repetition and a decision, see `Detector.monitorFrames`. Inside `Loop` … `EndLoop`, it receives the next frame. `If differenceExceedsThreshold(frame)` … `EndIf` emits `MotionDetected` when the Boolean query succeeds. The detector then updates its average on either path. [Detector model](demos/AlarmSystem/v04-integrated-behavior/Detector.sysla)

Generate the complete example and open the function flow and state machine side by side. In the output folder, both `AlarmSystem_Function_startWarning.pdf` and `AlarmSystem_StateMachine_AlarmBehavior.pdf` are under `Supersystem/AlarmSystem/`.

```bash
npm run gen -- demos/AlarmSystem/v04-integrated-behavior/Supersystem.sysla --source-root demos
(cd generated/AlarmSystem/v04-integrated-behavior && ./gen-pdfs.sh)
```

## Generating diagrams and PDFs

From the repository root, in the Linux terminal or the integrated terminal:

```bash
npm run gen -- demos/Computer/Computer.sysla
```

Alternatively, invoke the CLI directly:

```bash
node packages/cli/bin/cli.js generate demos/Computer/Computer.sysla
```

By default, output is written to `generated/<filename>/`, relative to the current working directory. Dots and hyphens are removed from the base name.
Component folders reflect the part hierarchy, for example:

```text
generated/Computer/
├── Computer.txt
├── gen-pdfs.sh
├── gen-pdfs.bat
└── Supersystem/
    ├── Supersystem_Decomposition.dot
    ├── Supersystem_Composition.dot
    ├── Supersystem_Composition_computer.dot
    └── Computer/
        ├── Computer_Decomposition.dot
        └── Computer_Composition.dot
```

| Output                         | Contents                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `<filename>.txt`               | Text summary of the model's structure and behavior                            |
| `*_Decomposition.dot`          | Decomposition of a component into its own ports and parts                      |
| `*_Composition.dot`            | Component and part ports with their connections and delegations                |
| `*_Composition_<instance>.dot` | An instance's connections to its neighbors and delegations to external ports   |
| `*_FunctionalContext_<name>.dot` | External functions of one part and its interactions with neighboring parts  |
| `*_Scenario_<name>.dot`        | Ordered or parallel function calls across participating parts                 |
| `*_StateMachine_<name>.dot`    | States, state actions, transitions, triggers, guards, and effects             |
| `*_Function_<name>.dot`        | Flow of a function with a definition, including its declared state precondition |
| `gen-pdfs.sh`, `gen-pdfs.bat`   | PDF rendering scripts for Unix shells and Windows, respectively                |

Structural diagrams use compact component boxes with integrated ports. Instance headers use `instance : ComponentType`, optionally split across two lines. Input and output ports share a row when both are present; a single port on a row spans the entire box, as do bidirectional and untyped ports. Port text is centered and includes directions, signal types, and subports. The decomposition view shows the component's own ports and its direct part instances, linked by structural edges.

Both composition views draw each modeled `Connection` as a separate edge between the corresponding port cells. Connections use a uniform gray color. Neither connections nor delegations carry signal labels; the signal types remain visible in the ports. Arrows run from output to input ports; bidirectional connections and delegations have arrowheads at both ends, while untyped relationships have no arrows. External inputs appear on the left and external outputs on the right. These external boxes represent the enclosing component's interface and use paler backgrounds for both headers and ports. Delegations appear as dashed edges with arrows following the signal flow. Unconnected ports remain visible in the general composition view but have no connection edges. Component membership is shown by the boxes rather than additional edges, so the composition layout follows the actual connections.

The individual instance views include its connections to immediate neighbors and its delegations to the enclosing component's external ports. Only ports involved in these relationships are shown. An instance with delegations but no connections also receives a view; instances with neither receive none.

Generate PDFs:

```bash
cd generated/Computer
./gen-pdfs.sh
```

Run the shell script from the generated model folder. On Windows, run `gen-pdfs.bat` from Explorer or invoke it by path. The batch file searches its own folder and all subfolders. Both scripts write each PDF next to its DOT file. After changing a model, run the CLI again and then regenerate the PDFs.

To specify a different output directory, run this from the repository root:

```bash
npm run gen -- /path/MyModel.sysla -d /path/diagrams
```

The results are written to `/path/diagrams/MyModel/`.

### Generating diagrams for model variants

If two variants both use `Supersystem.sysla` as their entry file, the default command writes both to `generated/Supersystem/`. Use `--source-root <dir>` to give each variant its own output folder. The CLI takes the model folder's path relative to the source root and appends it to the output directory.

For example, given the following layout, run these commands from the repository root.

```bash
npm run gen -- demos/AlarmSystem/v01-functional-context/Supersystem.sysla --source-root demos
npm run gen -- demos/AlarmSystem/v02-decomposition/Supersystem.sysla --source-root demos
```

| Model folder                                | Output folder                                   |
| ------------------------------------------- | ----------------------------------------------- |
| `demos/AlarmSystem/v01-functional-context/` | `generated/AlarmSystem/v01-functional-context/` |
| `demos/AlarmSystem/v02-decomposition/`      | `generated/AlarmSystem/v02-decomposition/`      |

Each output folder contains its own `Supersystem.txt`, component diagrams and
both PDF rendering scripts. Choosing another entry file in the same model folder keeps the same output folder and names the text summary after that file.

Combine `--source-root demos` with `-d diagrams` to write the second variant to
`diagrams/AlarmSystem/v02-decomposition/`. The selected model folder must be inside the source root or equal to it. In the latter case the CLI writes directly into the output directory.

## Examples and local models

| Example                                                  | Purpose                                                                       |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Demo1](demos/Demo1/Demo1.sysla)                         | Small model with a hierarchy, connections, and delegations                    |
| [DemoMulti1](demos/DemoMulti1/DemoMulti1.sysla)          | The same model split across several files                                     |
| [DroneSwarm](demos/DroneSwarm/DroneSwarm.sysla)          | Variable swarm size and a three-drone composition with shared WLAN interfaces |
| [SwitchNetwork](demos/SwitchNetwork/SwitchNetwork.sysla) | Variable switch count and individual cables between indexed physical sockets  |
| [ClientServer](demos/ClientServer/ClientServer.sysla)    | A single physical link carrying commands and status in opposite directions    |
| [Computer](demos/Computer/Computer.sysla)                | Larger example with mechanical, directed, and bidirectional ports             |
| [AlarmSystem](demos/AlarmSystem/README.md)               | Modeling in four stages, from the functional context to integrated behavior.  |

`generated/`, `node_modules/`, build output, and Langium-generated sources are excluded through `.gitignore` and can be regenerated. Keep private model sources outside these output folders, exclude them from Git locally if needed, and back them up separately.

## Developing SysLa

| Path                                                                                           | Purpose                                                     |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [packages/language/src/sysla.langium](packages/language/src/sysla.langium)                     | Grammar and starting point for language development         |
| [packages/language/src/sysla-scope-provider.ts](packages/language/src/sysla-scope-provider.ts) | Resolution of instance and port references in their context |
| [packages/language/src/sysla-validator.ts](packages/language/src/sysla-validator.ts)           | Semantic validation rules                                   |
| [packages/language/src/sysla-module.ts](packages/language/src/sysla-module.ts)                 | Language service registration                               |
| [packages/cli/src](packages/cli/src)                                                           | Model loading, text output, and diagram generators          |
| [packages/extension/src](packages/extension/src)                                               | VSCodium/VS Code extension and language server              |

After changing the grammar:

```bash
npm run langium:generate
npm run build
```

`npm run build` alone does not regenerate the grammar. Files under `packages/language/src/generated/` are generated from the grammar and should
not be edited manually.

For ongoing development, use two terminals:

```bash
npm run langium:watch
```

```bash
npm run watch
```

The second command watches TypeScript compilation. After changing the extension, also run `npm run build` and restart the Extension Development Host so that the bundled `.cjs` files are updated as well.

### Running tests

From the repository root:

```bash
npm test
```

This builds the workspace and runs the language and CLI tests. The language tests cover parsing, reference resolution across components and files, signal compatibility, port directions, and multiple connections or delegations. The CLI integration tests run the actual command in temporary directories, check the versioned examples, and verify that invalid input produces an error exit status without creating or overwriting generated artifacts.
They also check the compact diagram structure and the exact port endpoints of connections and delegations. When Graphviz is installed, an additional test renders all versioned demo diagrams and checks for errors or port warnings; that rendering test is skipped when Graphviz is unavailable.

After building, individual suites can also be run with:

```bash
npm run --workspace packages/language test
npm run --workspace packages/cli test
```

## Known limitations and troubleshooting

- **CLI rejects an invalid model:** Validation errors in the selected file or any companion `.sysla` file abort generation with exit status 1. Diagnostics include the source file, line, and column. Fix the reported errors and rerun the command. Existing output remains untouched when validation fails.
- **Editor does not recognize SysLa:** Open the file in the second window launched with `F5` and check that its extension is `.sysla`.
- **References to other files are missing:** Open the shared model folder in the Extension Development Host. For the CLI, files must be directly in the same directory.
- **Language server waits on startup:** Use **Run Extension (No Debug)** or attach the debugger to the debug configuration.
- **Build cannot find generated files:** Run `npm run langium:generate` before `npm run build`. Warnings about the unused rules `INT` and `STRING` do not prevent grammar generation.
- **`dot: not found`:** Install Graphviz and check `dot -V` in the terminal you are using.
- **Old diagrams remain:** Generation overwrites current files but does not remove files for deleted or renamed model elements. If needed, delete the relevant generated model folder and regenerate it. Do not store manually maintained files there.
- **Components used more than once:** Hierarchical output generates diagrams
  once per component definition, under the first path visited. Individual
  instances appear in their parent component's diagrams.

See [LICENSE](LICENSE) for the license.
