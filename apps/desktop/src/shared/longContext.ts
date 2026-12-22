/**
 * Past this many context tokens, losing the provider's prompt cache is worth
 * telling the user about: the whole context is processed again at full price.
 */
export const LONG_CONTEXT_TOKENS = 131_072;
