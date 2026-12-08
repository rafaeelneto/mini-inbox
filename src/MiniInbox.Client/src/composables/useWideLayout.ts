import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';

const breakpoints = useBreakpoints(breakpointsTailwind);
const wide = breakpoints.greaterOrEqual('md');

export function useWideLayout() {
  return wide;
}
