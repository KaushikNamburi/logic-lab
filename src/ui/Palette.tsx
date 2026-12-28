import { useReactFlow } from "@xyflow/react";
import { COMPONENT_KINDS } from "../engine/circuit";
import { GateSymbol } from "./GateSymbol";
import { placeAt } from "./placement";

/** Marks a drag as coming from the palette, not from another page. */
export const DRAG_TYPE = "application/logic-lab-part";

export function Palette() {
  const { screenToFlowPosition } = useReactFlow();

  function centerOfCanvas() {
    const box = document.querySelector(".canvas")?.getBoundingClientRect() ?? new DOMRect();
    return screenToFlowPosition({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }

  return (
    <nav className="palette" aria-label="Parts">
      {COMPONENT_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className="palette-item"
          aria-label={`Add ${kind}`}
          draggable
          onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, kind)}
          onClick={() => placeAt(kind, centerOfCanvas())}
        >
          {kind === "INPUT" || kind === "OUTPUT" ? (
            <span className="palette-terminal">{kind === "INPUT" ? "0/1" : "Y"}</span>
          ) : (
            <GateSymbol kind={kind} />
          )}
          {kind}
        </button>
      ))}
    </nav>
  );
}
