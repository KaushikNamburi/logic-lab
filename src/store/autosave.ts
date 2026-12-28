import { parseProject, serializeProject } from "../io/projectFile";
import type { Project } from "../io/projectFile";
import type { ProjectStore } from "./projectStore";

const KEY = "logic-lab:project";
const UNREADABLE_KEY = "logic-lab:unreadable";

type SimpleStorage = Pick<Storage, "getItem" | "setItem">;

/** The project from last time, and a message if something went wrong. */
export function loadSaved(storage: SimpleStorage): { project: Project | null; problem: string | null } {
  try {
    const text = storage.getItem(KEY);
    if (text === null) return { project: null, problem: null };
    const result = parseProject(text);
    if (result.ok) return { project: result.project, problem: null };
    // Keep a copy, because the next autosave will overwrite the original.
    storage.setItem(UNREADABLE_KEY, text);
    return { project: null, problem: `Your saved circuit couldn't be opened. ${result.error}` };
  } catch {
    return { project: null, problem: "This browser is blocking storage, so autosave is off." };
  }
}

/** Saves after every change. Calls `onProblem` with a message if it can't. */
export function startAutosave(
  store: ProjectStore,
  storage: SimpleStorage,
  onProblem: (problem: string) => void,
): () => void {
  return store.subscribe((state, previous) => {
    const isUnchanged =
      state.circuit === previous.circuit &&
      state.layout === previous.layout &&
      state.corners === previous.corners;
    if (isUnchanged) return;
    try {
      storage.setItem(KEY, serializeProject(state));
    } catch {
      onProblem("Autosave failed. Export your circuit to keep it.");
    }
  });
}
