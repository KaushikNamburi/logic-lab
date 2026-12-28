import { ReactFlowProvider } from "@xyflow/react";
import { useMemo } from "react";
import { evaluateCircuit, findLoops } from "../engine/evaluate";
import { showMessage, useMessage, useProject } from "../store/instance";
import { AnalysisPanel } from "./AnalysisPanel";
import { Canvas } from "./Canvas";
import { LiveValuesContext } from "./liveValues";
import { Palette } from "./Palette";
import { Toolbar } from "./Toolbar";

export function App() {
  const circuit = useProject((state) => state.circuit);
  const inputs = useProject((state) => state.inputs);
  const message = useMessage();

  // This is where the page meets the engine: any change to the circuit or the
  // switches runs evaluateCircuit again, and everything below reads the result.
  const pins = useMemo(() => evaluateCircuit(circuit, inputs), [circuit, inputs]);
  const loops = useMemo(() => findLoops(circuit), [circuit]);
  const live = useMemo(() => ({ pins, loops }), [pins, loops]);

  return (
    <ReactFlowProvider>
      <LiveValuesContext value={live}>
        <div className="app">
          <Toolbar />
          <div className="banners" role="status">
            {message && (
              <p className="banner">
                {message}
                <button type="button" onClick={() => showMessage(null)}>
                  Dismiss
                </button>
              </p>
            )}
            {loops.size > 0 && (
              <p className="banner">
                Feedback loop: the gates outlined in red feed back into themselves, so their value
                can be X. Logic Lab doesn't simulate circuits with memory yet.
              </p>
            )}
          </div>
          <div className="workspace">
            <Palette />
            <Canvas />
            <AnalysisPanel />
          </div>
        </div>
      </LiveValuesContext>
    </ReactFlowProvider>
  );
}
