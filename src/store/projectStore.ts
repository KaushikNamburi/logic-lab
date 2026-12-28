import { createStore } from "zustand/vanilla";
import {
  EMPTY_CIRCUIT,
  addComponent,
  canConnect,
  connect,
  findComponent,
  labelProblem,
  nextLabel,
  pinKey,
  removeItems,
  renameComponent,
} from "../engine/circuit";
import type { InputValues } from "../engine/evaluate";
import type { Circuit, ComponentKind, PinRef } from "../engine/types";
import type { Corners, Project } from "../io/projectFile";
import { moveCorners } from "../wiring/moveCorners";
import type { Point } from "../wiring/wirePath";

const MAX_UNDO_STEPS = 200;

export type ProjectState = Project & {
  /** Which inputs are switched on. Not saved, and not part of undo. */
  inputs: InputValues;
  past: Project[];
  future: Project[];

  add: (kind: ComponentKind, position: Point) => void;
  /**
   * Adds a wire, or gives an existing one new corners. `otherCorners` holds
   * changes to other wires that belong to the same undo step.
   */
  connect: (from: PinRef, to: PinRef, corners?: readonly Point[], otherCorners?: Corners) => void;
  remove: (componentIds: string[], wireIds: string[]) => void;
  move: (positions: Record<string, Point>) => void;
  /** Returns what is wrong with the name, or null if it was changed. */
  rename: (id: string, label: string) => string | null;
  toggleInput: (id: string) => void;
  /** Replaces the whole project, for example after an import. */
  replace: (project: Project) => void;
  undo: () => void;
  redo: () => void;
};

export const EMPTY_PROJECT: Project = { circuit: EMPTY_CIRCUIT, layout: {}, corners: {} };

/** Forgets the corners of wires that no longer exist. */
function keepUsed(corners: Corners, circuit: Circuit): Corners {
  const ids = new Set(circuit.wires.map((wire) => wire.id));
  return Object.fromEntries(Object.entries(corners).filter(([id]) => ids.has(id)));
}

export function createProjectStore(initial: Project = EMPTY_PROJECT) {
  return createStore<ProjectState>()((set, get) => {
    const current = (): Project => ({
      circuit: get().circuit,
      layout: get().layout,
      corners: get().corners,
    });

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

      connect: (from, to, newCorners = [], otherCorners = {}) => {
        if (!canConnect(get().circuit, from, to)) return;
        const circuit = connect(get().circuit, { id: crypto.randomUUID(), from, to });
        const wire = circuit.wires.find((other) => pinKey(other.to) === pinKey(to));
        if (!wire) return;
        // Drawing a wire that already exists only changes its corners.
        const isSame = JSON.stringify(get().corners[wire.id] ?? []) === JSON.stringify(newCorners);
        if (circuit === get().circuit && isSame) return;
        const corners = { ...get().corners, ...otherCorners, [wire.id]: newCorners };
        commit({ circuit, corners: keepUsed(corners, circuit) });
      },

      remove: (componentIds, wireIds) => {
        if (componentIds.length + wireIds.length === 0) return;
        const { layout, corners } = get();
        const gone = new Set(componentIds);
        const circuit = removeItems(get().circuit, gone, new Set(wireIds));
        commit({
          circuit,
          corners: keepUsed(corners, circuit),
          layout: Object.fromEntries(Object.entries(layout).filter(([id]) => !gone.has(id))),
        });
      },

      move: (positions) => {
        const { circuit, layout, corners } = get();
        const moved = Object.entries(positions).filter(([id, { x, y }]) => {
          const old = layout[id];
          return old && (old.x !== x || old.y !== y);
        });
        if (moved.length === 0) return;
        const newLayout = { ...layout, ...Object.fromEntries(moved) };
        commit({ layout: newLayout, corners: moveCorners(circuit, corners, layout, newLayout) });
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
