/** Encloses the JSON a web tool returns, apart from Pine's own words. */
export const WEB_DATA_TAG = "web_data";

/** Conversations saved up to Pine 0.30 carry the earlier tag. */
const WEB_DATA_TAGS = [WEB_DATA_TAG, "tinyfish_web_data"];

/** The JSON inside a web tool's output; `complete` is false if it was cut. */
export function webDataJson(
  output: string,
): { json: string; complete: boolean } | undefined {
  for (const tag of WEB_DATA_TAGS) {
    const start = output.indexOf(`<${tag}>`);
    if (start < 0) continue;
    const jsonStart = start + tag.length + 2;
    const end = output.indexOf(`</${tag}>`, jsonStart);
    return {
      json: output.slice(jsonStart, end < 0 ? undefined : end).trim(),
      complete: end >= 0,
    };
  }
  return undefined;
}
