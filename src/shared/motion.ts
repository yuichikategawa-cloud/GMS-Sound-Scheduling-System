/**
 * Shared Motion transition used by the app-wide MotionConfig and local
 * Motion components. Keep in sync with --motion-duration-panel and
 * --motion-ease-standard in src/styles/tokens.css.
 */
export const GMS_MOTION_TRANSITION = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
};
