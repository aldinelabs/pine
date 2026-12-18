/**
 * Splits an id such as "deepseek-v4.1-flash:fast" into the model, which is
 * what catalogs list, and the variant after the last colon.
 */
export function splitModelVariant(id: string): {
  modelId: string;
  variant?: string;
} {
  const match = /^(.*[^:/]):([^:/]+)$/.exec(id.trim());
  return match
    ? { modelId: match[1], variant: match[2] }
    : { modelId: id.trim() };
}

/** The model's name with the variant behind it: "DeepSeek V4.1 Flash (Fast)". */
export function nameWithVariant(name: string, variant?: string): string {
  if (!variant) return name;
  const words = variant
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  return `${name} (${words.join(" ") || variant})`;
}
