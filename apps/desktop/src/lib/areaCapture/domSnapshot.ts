/**
 * Draws a laid-out element as an image without a screenshot: a copy of it,
 * with its computed styles written in and its pictures embedded, becomes the
 * content of an SVG image. Unlike a screenshot it includes what is scrolled
 * out of view, and it works in Pine opened in a browser too.
 */

const XHTML = "http://www.w3.org/1999/xhtml";
const SVG = "http://www.w3.org/2000/svg";
const XLINK = "http://www.w3.org/1999/xlink";
/** Characters XML 1.0 cannot carry. */

const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const EXTERNAL_URL = /url\((["']?)(?!["']?(?:#|data:))(.*?)\1\)/g;

type StyledElement = HTMLElement | SVGElement;

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable."));
    reader.readAsDataURL(blob);
  });
}

/** An address's content as a data URL: an SVG image loads nothing else. */
export async function fetchDataUrl(url: string): Promise<string> {
  if (url.startsWith("data:")) return url;
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Failed to read an image (${response.status}).`);
  return readDataUrl(await response.blob());
}

/** What the browser's own styles give each kind of element. */
class DefaultStyles {
  private readonly host: HTMLElement;
  private readonly known = new Map<string, Map<string, string>>();

  constructor(private readonly document: Document) {
    this.host = document.createElement("div");
    this.host.style.cssText =
      "all: initial; position: fixed; left: -9999px; visibility: hidden";
    document.body.append(this.host);
  }

  of(element: Element): Map<string, string> {
    const key = `${element.namespaceURI} ${element.localName}`;
    let styles = this.known.get(key);
    if (!styles) {
      const sample = this.document.createElementNS(
        element.namespaceURI,
        element.localName,
      ) as StyledElement;
      sample.style.cssText = "all: revert";
      this.host.append(sample);
      styles = new Map();
      const computed = getComputedStyle(sample);
      for (const property of computed)
        // The hidden host's visibility is inherited here, not a default.
        styles.set(
          property,
          property === "visibility"
            ? "visible"
            : computed.getPropertyValue(property),
        );
      sample.remove();
      this.known.set(key, styles);
    }
    return styles;
  }

  dispose(): void {
    this.host.remove();
  }
}

/** Copies an element's look into its clone's own style, then its children's. */
function copyStyles(
  source: StyledElement,
  clone: StyledElement,
  defaults: DefaultStyles,
  inherited: ReadonlyMap<string, string> | undefined,
): void {
  const own = defaults.of(source);
  const computed = getComputedStyle(source);
  const values = new Map<string, string>();
  let text = "";
  for (const property of computed) {
    const value = computed.getPropertyValue(property);
    values.set(property, value);
    // A default still has to be written where the parent would pass on
    // something else.
    if (
      value !== own.get(property) ||
      (inherited && inherited.get(property) !== value)
    )
      text += `${property}:${value};`;
  }
  clone.setAttribute("style", text);
  clone.removeAttribute("class");
  const children = [...source.children];
  const copies = [...clone.children];
  children.forEach((child, index) =>
    copyStyles(
      child as StyledElement,
      copies[index] as StyledElement,
      defaults,
      values,
    ),
  );
}

function withoutPicture(element: Element): void {
  element.removeAttribute("src");
  element.removeAttribute("href");
  element.removeAttributeNS(XLINK, "href");
}

/** Embeds the pictures a copy refers to; one that fails is left out. */
async function embedPictures(clone: StyledElement): Promise<void> {
  const cache = new Map<string, Promise<string | undefined>>();
  const load = (url: string) => {
    let data = cache.get(url);
    if (!data)
      cache.set(url, (data = fetchDataUrl(url).catch(() => undefined)));
    return data;
  };
  await Promise.all(
    [clone, ...clone.querySelectorAll<StyledElement>("*")].map(
      async (element) => {
        const name = element.localName;
        if (name === "img" || name === "image") {
          const url =
            element.getAttribute(name === "img" ? "src" : "href") ??
            element.getAttributeNS(XLINK, "href");
          const data = url ? await load(url) : undefined;
          withoutPicture(element);
          element.removeAttribute("srcset");
          element.removeAttribute("loading");
          if (data) element.setAttribute(name === "img" ? "src" : "href", data);
        }
        const style = element.getAttribute("style") ?? "";
        const urls = [...style.matchAll(EXTERNAL_URL)].map((match) => match[2]);
        if (!urls.length) return;
        const loaded = new Map(
          await Promise.all(
            urls.map(async (url) => [url, await load(url)] as const),
          ),
        );
        element.setAttribute(
          "style",
          style.replace(EXTERNAL_URL, (_match, _quote, url: string) => {
            const data = loaded.get(url);
            return data ? `url("${data}")` : "none";
          }),
        );
      },
    ),
  );
}

/** Canvases lose their pixels when copied; pictures of them stand in. */
function replaceCanvases(source: Element, clone: Element): void {
  const copies = [...clone.querySelectorAll("canvas")];
  [...source.querySelectorAll("canvas")].forEach((canvas, index) => {
    const copy = copies[index];
    if (!copy) return;
    const image = copy.ownerDocument.createElement("img");
    image.setAttribute("style", copy.getAttribute("style") ?? "");
    try {
      image.src = canvas.toDataURL();
    } catch {
      // Its pixels may not be read; the rest of the page still shows.
    }
    copy.replaceWith(image);
  });
}

/**
 * The element, `width` × `height` CSS pixels as laid out before transforms,
 * as an SVG image. The copy is made before this function first waits, so
 * what happens to the page afterwards does not show in it.
 */
export async function snapshotSvg(
  element: StyledElement,
  { width, height }: { width: number; height: number },
): Promise<string> {
  const document = element.ownerDocument;
  const clone = element.cloneNode(true) as StyledElement;
  const defaults = new DefaultStyles(document);
  try {
    copyStyles(element, clone, defaults, undefined);
  } finally {
    defaults.dispose();
  }
  replaceCanvases(element, clone);
  for (const extra of clone.querySelectorAll("script, style, iframe, video"))
    extra.remove();
  // Its place on the page is not part of the element.
  clone.style.cssText +=
    ";position:relative;inset:auto;margin:0;transform:none;translate:none;scale:none;rotate:none;zoom:1;visibility:visible;opacity:1;filter:none;";
  await embedPictures(clone);

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const holder = document.createElementNS(SVG, "foreignObject");
  holder.setAttribute("width", "100%");
  holder.setAttribute("height", "100%");
  const body = document.createElementNS(XHTML, "div");
  body.append(clone);
  holder.append(body);
  svg.append(holder);
  const markup = new XMLSerializer()
    .serializeToString(svg)
    .replace(NOT_XML, "");
  // A blob address would mark the canvas it is drawn on as unreadable.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}
