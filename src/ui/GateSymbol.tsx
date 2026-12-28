import type { GateKind } from "../engine/types";

type Shape = { body: string; tip: number; bubble: boolean; extra?: string };

const AND_BODY = "M14 2H34A18 18 0 0 1 34 38H14Z";
const OR_BODY = "M12 2H22Q42 2 54 20Q42 38 22 38H12Q21 20 12 2Z";
const EXTRA_CURVE = "M7 2Q16 20 7 38";

const SHAPES: Record<GateKind, Shape> = {
  AND: { body: AND_BODY, tip: 52, bubble: false },
  NAND: { body: AND_BODY, tip: 52, bubble: true },
  OR: { body: OR_BODY, tip: 54, bubble: false },
  NOR: { body: OR_BODY, tip: 54, bubble: true },
  XOR: { body: OR_BODY, tip: 54, bubble: false, extra: EXTRA_CURVE },
  XNOR: { body: OR_BODY, tip: 54, bubble: true, extra: EXTRA_CURVE },
  NOT: { body: "M16 5L46 20L16 35Z", tip: 46, bubble: true },
};

export const GATE_WIDTH = 70;
export const GATE_HEIGHT = 40;

/** The standard symbol for a gate, with short lines out to its pins. */
export function GateSymbol({ kind }: { kind: GateKind }) {
  const { body, tip, bubble, extra } = SHAPES[kind];
  const inputHeights = kind === "NOT" ? [20] : [10, 30];
  return (
    <svg
      className="gate-symbol"
      width={GATE_WIDTH}
      height={GATE_HEIGHT}
      viewBox={`0 0 ${GATE_WIDTH} ${GATE_HEIGHT}`}
      aria-hidden="true"
    >
      {inputHeights.map((y) => (
        <path key={y} d={`M0 ${y}H18`} />
      ))}
      <path d={`M${tip} 20H${GATE_WIDTH}`} />
      <path className="gate-body" d={body} />
      {extra && <path d={extra} />}
      {bubble && <circle className="gate-body" cx={tip + 4} cy={20} r={4} />}
    </svg>
  );
}
