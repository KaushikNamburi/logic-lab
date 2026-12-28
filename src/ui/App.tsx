import { Background, Controls, ReactFlow } from "@xyflow/react";

export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Logic Lab</h1>
      </header>
      <main className="canvas">
        <ReactFlow nodes={[]} edges={[]} forceColorMode="light">
          <Background />
          <Controls />
        </ReactFlow>
      </main>
    </div>
  );
}
