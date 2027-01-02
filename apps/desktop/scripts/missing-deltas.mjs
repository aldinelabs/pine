// Prints, as a JSON list, the platforms for which patches could not be made:
// create-release-deltas.mjs reported failures there, or left nothing at all.
//
// Usage: missing-deltas.mjs <its OUTPUT_DIRECTORY> <platforms as a JSON list>
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const [directory, platforms] = process.argv.slice(2);
if (!directory || !platforms) {
  console.error("Usage: missing-deltas.mjs <directory> <platforms>");
  process.exit(2);
}
const missing = JSON.parse(platforms).filter((platform) => {
  const failed = path.join(directory, `failed-${platform}.json`);
  return (
    !existsSync(failed) || JSON.parse(readFileSync(failed, "utf8")).length > 0
  );
});
console.log(JSON.stringify(missing));
