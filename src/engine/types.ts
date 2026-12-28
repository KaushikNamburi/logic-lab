/** The value on a wire. "X" means unknown, for example an unconnected pin. */
export type Signal = 0 | 1 | "X";

export type GateKind = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR";
export type ComponentKind = "INPUT" | "OUTPUT" | GateKind;

export type Component = { id: string; kind: ComponentKind; label: string };

/** One specific pin on one component: "in0", "in1" or "out". */
export type PinRef = { componentId: string; pin: string };

export type Wire = { id: string; from: PinRef; to: PinRef };

/** What is connected to what. Positions live elsewhere, in the layout. */
export type Circuit = { components: Component[]; wires: Wire[] };
