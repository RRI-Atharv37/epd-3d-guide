const query =
  typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined

export const prefersReducedMotion = () => query?.matches ?? false
