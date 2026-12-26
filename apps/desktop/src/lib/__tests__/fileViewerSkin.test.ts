import { afterEach, describe, expect, it } from "vitest";
import { skinFileViewerCss, skinFileViewerStyles } from "../fileViewerSkin";

describe("file-viewer skin", () => {
  it("maps neutral chrome colors to Pine tokens by role", () => {
    expect(
      skinFileViewerCss(
        "[data-viewer-theme='dark'] .archive-sidebar{background:#151b23;color:#e6edf3;border:1px solid rgba(139,148,158,.2)}",
      ),
    ).toBe(
      "[data-viewer-theme='dark'] .archive-sidebar{background:var(--pine-fv-card);color:var(--pine-fv-foreground);border:1px solid color-mix(in oklch, var(--pine-fv-border) 20%, transparent)}",
    );
    expect(
      skinFileViewerCss(
        ".viewer{background:#f8fafc;color:#64748b}.row:hover{background:#eef1f4}.dark{background:#0d1117}",
      ),
    ).toBe(
      ".viewer{background:var(--pine-fv-background);color:var(--pine-fv-muted-foreground)}.row:hover{background:var(--pine-fv-muted)}.dark{background:var(--pine-fv-background)}",
    );
  });

  it("maps the teal accent to the primary color and its text", () => {
    expect(
      skinFileViewerCss(
        ".tab.active{background:#0f766e;color:#fff}.link{color:#5eead4}.soft{background:rgba(45,212,191,.14)}",
      ),
    ).toBe(
      ".tab.active{background:var(--pine-fv-primary);color:var(--pine-fv-primary-foreground)}.link{color:var(--pine-fv-primary)}.soft{background:color-mix(in oklch, var(--pine-fv-primary) 14%, transparent)}",
    );
  });

  it("keeps document content as authored", () => {
    const content = [
      ".docx-page{background:#fff;color:#000}",
      ".hljs-keyword{color:#d73a49}",
      ".drawing-svg path{fill:#64748b;stroke:#172033}",
      ".alert{background:#fff5ad}",
    ].join("");
    expect(skinFileViewerCss(content)).toBe(content);
  });

  it("keeps the colors a slide gives its text, shapes and table cells", () => {
    // The classes the PPTX renderer writes for a document, on white slides.
    const slide = [
      ".flyfish-pptx-content ._css_3{color:#333333;font-family:Arial,sans-serif}",
      ".flyfish-pptx-content ._svg_css_4_812_effects{color:#f2f2f2}",
      ".flyfish-pptx-content ._tbl_cell_css_5{background-color:#0f766e;color:rgb(38,38,38)}",
    ].join("\n");
    expect(skinFileViewerCss(slide)).toBe(slide);
  });

  it("treats white and black outside the document as chrome", () => {
    expect(
      skinFileViewerCss(
        ".toolbar button{background:#fff;color:#000;border-color:white}",
      ),
    ).toBe(
      ".toolbar button{background:var(--pine-fv-card);color:var(--pine-fv-foreground);border-color:var(--pine-fv-border)}",
    );
  });

  it("lays every renderer's stage on Pine's page background", () => {
    expect(
      skinFileViewerCss(
        ".email-viewer{background:#f3f6f8}.cad-shell{background:#f5f7fb}.dwfv-stage{position:relative;background:#e5e7eb}.ofd-viewer{display:block;background:#fff!important}.geo-map-frame{background:#f8fafc}",
      ),
    ).toBe(
      ".email-viewer{background:var(--pine-fv-background)}.cad-shell{background:var(--pine-fv-background)}.dwfv-stage{position:relative;background:var(--pine-fv-background)}.ofd-viewer{display:block;background:var(--pine-fv-background)!important}.geo-map-frame{background:var(--pine-fv-background)}",
    );
    // Panels inside a stage, and paper framed on it, keep their roles.
    expect(
      skinFileViewerCss(
        ".excel-wrapper .toolbar{background:#f8fafc}.cad-shell:hover{background:#eef1f4}.tiff-frame{background:#fff}",
      ),
    ).toBe(
      ".excel-wrapper .toolbar{background:var(--pine-fv-background)}.cad-shell:hover{background:var(--pine-fv-muted)}.tiff-frame{background:#fff}",
    );
  });

  it("swaps renderer font stacks for Pine's", () => {
    expect(
      skinFileViewerCss(
        '.ui{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.code{font-family:"SF Mono",Menlo,monospace}.page{font-family:"Times New Roman",serif}',
      ),
    ).toBe(
      '.ui{font-family: var(--font-sans)}.code{font-family: var(--font-mono)}.page{font-family:"Times New Roman",serif}',
    );
  });

  it("flattens card shadows, outlining pages and softening floating layers", () => {
    expect(
      skinFileViewerCss(
        ".data-card{box-shadow:0 18px 48px rgba(15,23,42,.12)}.odf-page{box-shadow:0 16px 38px rgba(15,23,42,.12)}.epub-toc{box-shadow:18px 0 40px rgba(15,23,42,.16)}.input:focus{box-shadow:0 0 0 3px rgba(31,122,88,.12)}",
      ),
    ).toBe(
      ".data-card{box-shadow: none}.odf-page{box-shadow: 0 0 0 1px var(--pine-fv-border)}.epub-toc{box-shadow: 0 4px 12px color-mix(in oklch, var(--pine-fv-foreground) 10%, transparent)}.input:focus{box-shadow:0 0 0 3px rgba(31,122,88,.12)}",
    );
  });

  it("leaves keyframes and font faces alone", () => {
    const css =
      "@font-face{font-family:X;src:url(x.woff)}@keyframes spin{to{transform:rotate(1turn)}}";
    expect(skinFileViewerCss(css)).toBe(css);
  });

  describe("observer", () => {
    afterEach(() => {
      document.body.replaceChildren();
    });

    it("rewrites stylesheets present and added later", async () => {
      const root = document.createElement("div");
      const early = document.createElement("style");
      early.textContent = ".a{background:#0d1117}";
      root.append(early);
      document.body.append(root);
      const stop = skinFileViewerStyles(root);
      expect(early.textContent).toBe(
        ".a{background:var(--pine-fv-background)}",
      );

      const late = document.createElement("style");
      late.textContent = ".b{color:#94a3b8}";
      const wrapper = document.createElement("section");
      wrapper.append(late);
      root.append(wrapper);
      await Promise.resolve();
      expect(late.textContent).toBe(
        ".b{color:var(--pine-fv-muted-foreground)}",
      );

      late.textContent = ".c{border-color:#334155}";
      await Promise.resolve();
      expect(late.textContent).toBe(".c{border-color:var(--pine-fv-border)}");
      stop();
    });
  });
});
