"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

export type GlobeCallbacks = { onReady: () => void; onLost: () => void };

/** A scene's code and data. Kept after the first load, so the next page can start its globe at once. */
export type GlobeSource<T> = { load: () => Promise<T>; loaded?: T };

/** Starts the scene in the container and returns how to stop it. */
export type StartGlobe<T> = (container: HTMLElement, loaded: T, callbacks: GlobeCallbacks) => () => void;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Safari has no requestIdleCallback.
function whenIdle(callback: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 300);
  return () => window.clearTimeout(id);
}

/**
 * Starts a WebGL globe and reports when its first frame is up. The first globe
 * of a visit loads once the page is idle. After that, a globe on the next page
 * draws before the page is painted, so switching pages does not flash the
 * still image; `continued` is then true.
 *
 * It never starts for visitors who prefer reduced motion. If it cannot load,
 * or the browser drops it, `ready` is false and the still image shows.
 */
export function useGlobe<T>(containerRef: RefObject<HTMLElement | null>, source: GlobeSource<T>, start: StartGlobe<T>) {
  // Nothing is loaded during server rendering or hydration, so both start as false there.
  const [continued] = useState(() => source.loaded !== undefined && !prefersReducedMotion());
  const [ready, setReady] = useState(continued);

  // A layout effect, so that a loaded globe draws before the browser paints.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || prefersReducedMotion()) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    let cancelIdle: (() => void) | undefined;

    const fail = (error: unknown) => {
      // The still image stays up, so the visitor loses only the motion.
      console.warn("The globe animation could not start.", error);
      setReady(false);
    };
    const run = (loaded: T) => {
      dispose = start(container, loaded, { onReady: () => setReady(true), onLost: () => setReady(false) });
    };

    if (source.loaded !== undefined) {
      try {
        run(source.loaded);
      } catch (error) {
        fail(error);
      }
    } else {
      cancelIdle = whenIdle(() => {
        source
          .load()
          .then((loaded) => {
            source.loaded = loaded;
            if (!cancelled) run(loaded);
          })
          .catch(fail);
      });
    }

    return () => {
      cancelled = true;
      cancelIdle?.();
      dispose?.();
    };
  }, [containerRef, source, start]);

  return { ready, continued };
}

export async function fetchGlobeData<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json() as Promise<T>;
}
