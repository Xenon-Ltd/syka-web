"use client";

import { useEffect, useState } from "react";

// False until the first page of the visit is up. Stays false on the server.
let firstPageShown = false;

/** Call from the layout, which mounts once per visit and stays between pages. */
export function useMarkFirstPage() {
  useEffect(() => {
    firstPageShown = true;
  }, []);
}

/**
 * True when the visitor came to this component from another page of the site.
 * Heroes then skip their entrance, so switching pages is calm.
 */
export function useIsPageSwitch() {
  const [isPageSwitch] = useState(() => firstPageShown);
  return isPageSwitch;
}
