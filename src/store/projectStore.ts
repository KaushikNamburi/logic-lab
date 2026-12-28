import { createStore } from "zustand/vanilla";
import {
  EMPTY_CIRCUIT,
  addComponent,
  connect,
  findComponent,
  labelProblem,
  nextLabel,
  removeItems,
  renameComponent,
} from "../engine/circuit";
import type { InputValues } from "../engine/evaluate";
import type { ComponentKind, PinRef } from "../engine/types";
import type { Project } from "../io/projectFile";

type Position = { x: number; y: number };

const MAX_UNDO_STEPS = 200;

export type ProjectState = Project & {
  /** Which inputs are switched on. Not saved, and not part of undo. */
  inputs: InputValues;
  past: Project[];
  future: Project[];

  add: (kind: ComponentKind, position: Position) => void;
  connect: (from: PinRef, to: PinRef) => void;
  remove: (componentIds: string[], wireIds: string[]) => void;
  move: (positions: Record<string, Position>) => void;
  /** Returns what is wrong with the name, or null if it was changed. */
  rename: (id: string, label: string) => string | null;
  toggleInput: (id: string) => void;
  /** Replaces the whole project, for example after an import. */
  replace: (project: Project) => void;
  undo: () => void;
  redo: () => void;
};

export const EMPTY_PROJECT: Project = { circuit: EMPTY_CIRCUIT, layout: {} };

export function createProjectStore(initial: Project = EMPTY_PROJECT) {
  return createStore<ProjectState>()((set, get) => {
    const current = (): Project => ({ circuit: get().circuit, layout: get().layout });

    /** Every undoable change goes through here, so history can't be missed. */
    const commit = (change: Partial<Project>) =>
      set((state) => ({
        ...change,
        past: [...state.past, current()].slice(-MAX_UNDO_STEPS),
        future: [],
      }));

    return {
      ...initial,
      inputs: {},
      past: [],
      future: [],

      add: (kind, position) => {
        const { circuit, layout } = get();
        const id = crypto.randomUUID();
        commit({
          circuit: addComponent(circuit, { id, kind, label: nextLabel(circuit, kind) }),
          layout: { ...layout, [id]: position },
        });
      },

      connect: (from, to) => {
        const { circuit } = get();
        const next = connect(circuit, { id: crypto.randomUUID(), from, to });
        if (next !== circuit) commit({ circuit: next });
      },

      remove: (componentIds, wireIds) => {
        if (componentIds.length + wireIds.length === 0) return;
        const { circuit, layout } = get();
        const gone = new Set(componentIds);
        commit({
          circuit: removeItems(circuit, gone, new Set(wireIds)),
          layout: Object.fromEntries(Object.entries(layout).filter(([id]) => !gone.has(id))),
        });
      },

      move: (positions) => {
        const { layout } = get();
        const moved = Object.entries(positions).filter(([id, { x, y }]) => {
          const old = layout[id];
          return old && (old.x !== x || old.y !== y);
        });
        if (moved.length > 0) commit({ layout: { ...layout, ...Object.fromEntries(moved) } });
      },

      rename: (id, label) => {
        const { circuit } = get();
        if (findComponent(circuit, id)?.label === label) return null;
        const problem = labelProblem(circuit, id, label);
        if (!problem) commit({ circuit: renameComponent(circuit, id, label) });
        return problem;
      },

      toggleInput: (id) =>
        set(({ inputs }) => ({ inputs: { ...inputs, [id]: inputs[id] === 1 ? 0 : 1 } })),

      replace: (project) => {
        commit(project);
        set({ inputs: {} });
      },

      undo: () =>
        set(({ past, future }) => {
          const previous = past.at(-1);
          if (!previous) return {};
          return { ...previous, past: past.slice(0, -1), future: [current(), ...future] };
        }),

      redo: () =>
        set(({ past, future }) => {
          const next = future[0];
          if (!next) return {};
          return { ...next, past: [...past, current()], future: future.slice(1) };
        }),
    };
  });
}

export type ProjectStore = ReturnType<typeof createProjectStore>;
