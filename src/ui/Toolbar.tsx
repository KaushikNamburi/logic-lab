import { useReactFlow } from "@xyflow/react";
import { useEffect, useRef } from "react";
import { parseProject, serializeProject } from "../io/projectFile";
import { projectStore, showMessage, useProject } from "../store/instance";

function exportProject() {
  const text = serializeProject(projectStore.getState());
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "circuit.json";
  link.click();
  URL.revokeObjectURL(url);
}

/** Ctrl+Z and Ctrl+Y, except while typing, where the browser's own undo runs. */
function onShortcut(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  if (event.target instanceof HTMLInputElement) return;
  const key = event.key.toLowerCase();
  const { undo, redo } = projectStore.getState();
  if (key === "z") (event.shiftKey ? redo : undo)();
  else if (key === "y") redo();
  else return;
  event.preventDefault();
}

export function Toolbar() {
  const canUndo = useProject((state) => state.past.length > 0);
  const canRedo = useProject((state) => state.future.length > 0);
  const filePicker = useRef<HTMLInputElement>(null);
  const { fitView } = useReactFlow();

  useEffect(() => {
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  async function importFile(file: File) {
    const result = parseProject(await file.text());
    if (!result.ok) {
      showMessage(`Couldn't import ${file.name}. ${result.error}`);
      return;
    }
    projectStore.getState().replace(result.project);
    showMessage(null);
    void fitView({ maxZoom: 1.25 });
  }

  return (
    <header className="toolbar">
      <h1>Logic Lab</h1>
      <button type="button" disabled={!canUndo} onClick={() => projectStore.getState().undo()}>
        Undo
      </button>
      <button type="button" disabled={!canRedo} onClick={() => projectStore.getState().redo()}>
        Redo
      </button>
      <span className="toolbar-gap" />
      <button type="button" onClick={exportProject}>
        Export
      </button>
      <button type="button" onClick={() => filePicker.current?.click()}>
        Import
      </button>
      <input
        ref={filePicker}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // so picking the same file again still works
          if (file) void importFile(file);
        }}
      />
    </header>
  );
}
