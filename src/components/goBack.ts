"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

// Whether the user has moved to another page of the app since this page was loaded.
let movedInApp = false;

/** Call once in the app shell: notes the first move to another page after the app was loaded. */
export function useTrackNavigation() {
  const path = usePathname();
  const first = useRef(path);
  useEffect(() => {
    if (path !== first.current) movedInApp = true;
  }, [path]);
}

/**
 * Leaves a form after saving. Goes back when the form was opened from inside the app; otherwise
 * (the form was the first page loaded, e.g. Safari reloaded the tab) there may be nothing to go back
 * to, or only a page outside the app, so it goes to `fallback` instead of staying on a blocked form.
 */
export function useGoBack(fallback: string) {
  const router = useRouter();
  return useCallback(() => {
    if (movedInApp && window.history.length > 1) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}
