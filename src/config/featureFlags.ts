/**
 * Feature flags for reversible rollout of Direct Login and Global Markets Journal.
 * Both flags are evaluated at build time via Vite `import.meta.env`.
 */

/**
 * When `true`, signed-out visitors opening `/` see the marketing LandingPage.
 * Default is `false` so signed-out visitors go straight to AuthScreen (login mode).
 */
export const SHOW_LANDING_PAGE: boolean = import.meta.env.VITE_SHOW_LANDING_PAGE === 'true';

/**
 * Enables the isolated Perpetual Futures & Forex journal module alongside Indian Markets.
 * Default is `true`. Setting `VITE_ENABLE_GLOBAL_MARKETS=false` hides the module
 * cleanly without deleting or mutating any stored records.
 */
export const ENABLE_GLOBAL_MARKETS: boolean = import.meta.env.VITE_ENABLE_GLOBAL_MARKETS !== 'false';
