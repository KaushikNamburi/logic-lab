import { createContext, use } from "react";
import type { PinValues } from "../engine/evaluate";
import type { Signal } from "../engine/types";

export type LiveValues = { pins: PinValues; loops: ReadonlySet<string> };

/** The current value of every pin, worked out once in App and shared. */
export const LiveValuesContext = createContext<LiveValues>({ pins: new Map(), loops: new Set() });

export function usePinValue(key: string): Signal {
  return use(LiveValuesContext).pins.get(key) ?? "X";
}

/** The CSS class that colours a 0, 1 or X. */
export function signalClass(signal: Signal): string {
  return `signal-${signal}`;
}
