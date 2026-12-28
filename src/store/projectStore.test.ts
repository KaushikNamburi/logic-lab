import { describe, expect, test, vi } from "vitest";
import { loadSaved, startAutosave } from "./autosave";
import { createProjectStore } from "./projectStore";

function storeWithInverter() {
  const store = createProjectStore();
  const { add } = store.getState();
  add("INPUT", { x: 0, y: 0 });
  add("NOT", { x: 100, y: 0 });
  const [input, gate] = store.getState().circuit.components.map((c) => c.id) as [string, string];
  store.getState().connect({ componentId: input, pin: "out" }, { componentId: gate, pin: "in0" });
  return { store, input, gate };
}

const project = (store: ReturnType<typeof createProjectStore>) => {
  const { circuit, layout, corners } = store.getState();
  return { circuit, layout, corners };
};

describe("undo and redo", () => {
  test("deleting a gate takes its wires, and one undo restores both", () => {
    const { store, gate } = storeWithInverter();
    const before = project(store);
    store.getState().remove([gate], []);
    expect(store.getState().circuit.wires).toEqual([]);
    expect(store.getState().layout[gate]).toBeUndefined();
    store.getState().undo();
    expect(project(store)).toEqual(before);
    store.getState().redo();
    expect(store.getState().circuit.components).toHaveLength(1);
  });

  test("undoing everything gets back to empty, and redo returns", () => {
    const { store } = storeWithInverter();
    const end = project(store);
    for (let i = 0; i < 10; i++) store.getState().undo();
    expect(store.getState().circuit.components).toEqual([]);
    for (let i = 0; i < 10; i++) store.getState().redo();
    expect(project(store)).toEqual(end);
  });

  test("a new change clears redo", () => {
    const { store } = storeWithInverter();
    store.getState().undo();
    store.getState().add("AND", { x: 0, y: 0 });
    expect(store.getState().future).toEqual([]);
  });

  test("changes that do nothing are not undo steps", () => {
    const { store, input, gate } = storeWithInverter();
    const steps = store.getState().past.length;
    store.getState().move({ [input]: { x: 0, y: 0 } });
    store.getState().connect({ componentId: input, pin: "out" }, { componentId: gate, pin: "in0" });
    store.getState().connect({ componentId: input, pin: "out" }, { componentId: gate, pin: "in1" });
    expect(store.getState().rename(input, "A")).toBeNull();
    store.getState().toggleInput(input);
    expect(store.getState().past.length).toBe(steps);
  });
});

test("a new wire to a used pin replaces the old one", () => {
  const { store, gate } = storeWithInverter();
  store.getState().add("INPUT", { x: 0, y: 50 });
  const second = store.getState().circuit.components[2]?.id ?? "";
  store.getState().connect({ componentId: second, pin: "out" }, { componentId: gate, pin: "in0" });
  expect(store.getState().circuit.wires.map((w) => w.from.componentId)).toEqual([second]);
});

test("names must be valid and unique", () => {
  const { store, input } = storeWithInverter();
  store.getState().add("INPUT", { x: 0, y: 0 });
  expect(store.getState().rename(input, "B")).toMatch(/already used/);
  expect(store.getState().rename(input, "2x")).toMatch(/start with a letter/);
  expect(store.getState().rename(input, "Cin")).toBeNull();
  expect(store.getState().circuit.components[0]?.label).toBe("Cin");
});

describe("autosave", () => {
  function fakeStorage() {
    const items = new Map<string, string>();
    return {
      items,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    };
  }

  test("brings back the same project", () => {
    const { store, input } = storeWithInverter();
    const storage = fakeStorage();
    startAutosave(store, storage, () => {});
    store.getState().move({ [input]: { x: 5, y: 6 } });
    expect(loadSaved(storage)).toEqual({ project: project(store), problem: null });
  });

  test("keeps a copy of a save it can't read", () => {
    const storage = fakeStorage();
    storage.setItem("logic-lab:project", "broken");
    expect(loadSaved(storage).problem).toMatch(/couldn't be opened/);
    expect(storage.items.get("logic-lab:unreadable")).toBe("broken");
  });

  test("reports a full or blocked storage", () => {
    const { store } = storeWithInverter();
    const onProblem = vi.fn();
    startAutosave(store, { getItem: () => null, setItem: () => { throw new Error("full"); } }, onProblem);
    store.getState().undo();
    expect(onProblem).toHaveBeenCalledOnce();
  });
});

describe("wire corners", () => {
  const corners = [{ x: 60, y: 20 }, { x: 60, y: 50 }];
  function storeWithCorners() {
    const made = storeWithInverter();
    const from = { componentId: made.input, pin: "out" };
    const to = { componentId: made.gate, pin: "in0" };
    made.store.getState().connect(from, to, corners);
    return { ...made, from, to, wireId: made.store.getState().circuit.wires[0]?.id ?? "" };
  }

  test("drawing the same wire again only changes its corners, and undoes", () => {
    const { store, wireId } = storeWithCorners();
    expect(store.getState().circuit.wires).toHaveLength(1);
    expect(store.getState().corners).toEqual({ [wireId]: corners });
    store.getState().undo();
    expect(store.getState().corners[wireId]).toEqual([]);
  });

  test("corners go when their wire goes, and come back with undo", () => {
    const { store, wireId } = storeWithCorners();
    store.getState().remove([], [wireId]);
    expect(store.getState().corners).toEqual({});
    store.getState().undo();
    expect(store.getState().corners).toEqual({ [wireId]: corners });
  });

  test("replacing a wire forgets the old one's corners", () => {
    const { store, wireId, to } = storeWithCorners();
    store.getState().add("INPUT", { x: 0, y: 200 });
    const second = store.getState().circuit.components[2]?.id ?? "";
    store.getState().connect({ componentId: second, pin: "out" }, to);
    expect(store.getState().corners[wireId]).toBeUndefined();
  });

  test("corners move only when both ends move together", () => {
    const { store, input, gate, wireId } = storeWithCorners();
    store.getState().move({ [input]: { x: 0, y: 10 } });
    expect(store.getState().corners[wireId]).toEqual(corners);
    store.getState().move({ [input]: { x: 10, y: 10 }, [gate]: { x: 110, y: 0 } });
    expect(store.getState().corners[wireId]).toEqual([{ x: 70, y: 20 }, { x: 70, y: 50 }]);
  });
});
