/**
 * markstream-vue's stylesheet changes at 640, 768, 1024, 1280 and 1536px, and
 * it also holds its fonts and keyframes. When a media query in such a sheet
 * flips, Chromium takes the fonts and keyframes as changed and restyles the
 * whole window. Toggling a sidebar resizes the window by 256px, which is the
 * gap between those widths, so almost every toggle paid for it mid-slide.
 *
 * Nothing uses the `.container` utility, so its steps go. The narrow list
 * spacing stays, from the width where Pine itself changes to its phone layout.
 */

/** Where `SidebarProvider` turns the sidebar into a sheet. */
const PHONE_WIDTH = "(max-width: 768px)";

interface MediaRule {
  name: string;
  params: string;
  nodes?: { type: string; selector?: string }[];
  source?: { input: { file?: string } };
  remove: () => void;
}

const isContainerRule = (node: { type: string; selector?: string }) =>
  node.type === "rule" && /^\.(\\!)?container$/.test(node.selector ?? "");

/** PostCSS plugin limiting markstream's width queries to the phone layout. */
export function markstreamWidthMediaPlugin() {
  return {
    postcssPlugin: "pine-markstream-width-media",
    AtRule: {
      media(rule: MediaRule) {
        if (!rule.source?.input.file?.includes("markstream-vue")) return;
        if (rule.nodes?.length && rule.nodes.every(isContainerRule))
          rule.remove();
        else if (/^\(max-width:\s*1023px\)$/.test(rule.params))
          rule.params = PHONE_WIDTH;
      },
    },
  };
}
