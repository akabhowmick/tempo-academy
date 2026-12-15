import { useEffect, useLayoutEffect } from "react";

/** useLayoutEffect in the browser, useEffect on the server: React warns when a layout effect is declared during server rendering. */
export const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
