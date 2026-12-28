import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { loadSaved, startAutosave } from "./autosave";
import { createProjectStore } from "./projectStore";
import type { ProjectState } from "./projectStore";

// Even touching localStorage can throw when a browser blocks it, so it is only
// touched inside these functions, where autosave.ts catches the error.
const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};

const saved = loadSaved(storage);

/** A message shown at the top of the page, or null. */
const messageStore = createStore<{ message: string | null }>()(() => ({ message: saved.problem }));
export const showMessage = (message: string | null) => messageStore.setState({ message });
export const useMessage = () => useStore(messageStore, (state) => state.message);

/** The one project store the whole page shares. */
export const projectStore = createProjectStore(saved.project ?? undefined);
startAutosave(projectStore, storage, showMessage);

/** Reads part of the project, and redraws the component when it changes. */
export function useProject<T>(select: (state: ProjectState) => T): T {
  return useStore(projectStore, select);
}
