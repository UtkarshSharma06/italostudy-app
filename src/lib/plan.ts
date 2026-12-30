/** Every plan that includes Global: Global itself, Global Plus, and Elite, its old name. Ask here instead of comparing with 'global'. */
export const hasGlobalPlan = (p?: { selected_plan?: string | null; subscription_tier?: string | null } | null) =>
  [p?.selected_plan, p?.subscription_tier].some((v) => /global|plus|elite/i.test(v || ''));
