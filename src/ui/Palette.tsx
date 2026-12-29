import { useReactFlow } from "@xyflow/react";
import { useState } from "react";
import type { PointerEvent } from "react";
import { COMPONENT_KINDS } from "../engine/circuit";
import type { ComponentKind } from "../engine/types";
import { GateSymbol } from "./GateSymbol";
import { placeAt } from "./placement";

function PartIcon({ kind }: { kind: ComponentKind }) {
  if (kind === "INPUT" || kind === "OUTPUT") {
    return <span className="palette-terminal">{kind === "INPUT" ? "0/1" : "Y"}</span>;
  }
  return <GateSymbol kind={kind} />;
}

/** The part being dragged, and where the pointer is on the screen. */
type PartDrag = { kind: ComponentKind; x: number; y: number };

export function Palette() {
  const { screenToFlowPosition } = useReactFlow();
  const [drag, setDrag] = useState<PartDrag | null>(null);

  function centerOfCanvas() {
    const box = document.querySelector(".canvas")?.getBoundingClientRect() ?? new DOMRect();
    return screenToFlowPosition({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }

  // Pointer events cover mouse, pen and touch. Capturing the pointer keeps them
  // coming to this button after the pointer has left it.
  function pickUp(event: PointerEvent, kind: ComponentKind) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ kind, x: event.clientX, y: event.clientY });
  }

  function drop(event: PointerEvent) {
    if (!drag) return;
    setDrag(null);
    const point = { x: event.clientX, y: event.clientY };
    const isOverCanvas = document.elementFromPoint(point.x, point.y)?.closest(".canvas");
    // placeAt lines the part up with the grid. Rounding here as well would shift it.
    if (isOverCanvas) placeAt(drag.kind, screenToFlowPosition(point, { snapToGrid: false }));
  }

  return (
    <nav className="palette" aria-label="Parts">
      {COMPONENT_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className="palette-item"
          aria-label={`Add ${kind}`}
          title="Drag onto the canvas"
          onPointerDown={(event) => pickUp(event, kind)}
          onPointerMove={(event) => {
            if (drag) setDrag({ ...drag, x: event.clientX, y: event.clientY });
          }}
          onPointerUp={drop}
          onPointerCancel={() => setDrag(null)}
          onClick={(event) => {
            // Only Enter and Space add a part here, for people who can't use a
            // mouse: those clicks have a count of 0.
            if (event.detail === 0) placeAt(kind, centerOfCanvas());
          }}
        >
          <PartIcon kind={kind} />
          {kind}
        </button>
      ))}
      {drag && (
        <div className="palette-ghost" style={{ left: drag.x, top: drag.y }}>
          <PartIcon kind={drag.kind} />
        </div>
      )}
    </nav>
  );
}
