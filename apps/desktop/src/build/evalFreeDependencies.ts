import type { Plugin } from "vite";

/**
 * The page's Content-Security-Policy refuses `new Function`, which Typst
 * previews' dependencies use for code that is known ahead of time. Those calls
 * are rewritten as ordinary functions. Each piece of text must still be there,
 * so an upgrade that moves it fails the build rather than the preview.
 */
interface Rewrite {
  /** The end of the module's path. */
  file: string;
  replace: readonly (readonly [from: string, to: string])[];
  /** Declarations the replacements call. */
  prelude?: string;
}

/**
 * Every function the Typst modules build from text they carry: js-sys looks up
 * the global object, and the compiler starts with placeholder file access and
 * package registry callbacks.
 */
const WASM_FUNCTIONS = `
const pineWasmFunctions = {
  "return this": () => globalThis,
  "return 0": () => 0,
  "return true": () => true,
  "path=>return path": (path) => path,
  "throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')": () => {
    throw new Error("Dummy AccessModel, please initialize compiler with withAccessModel()");
  },
  "throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')": () => {
    throw new Error("Dummy Registry, please initialize compiler with withPackageRegistry()");
  },
};
function pineWasmFunction(source) {
  if (!Object.hasOwn(pineWasmFunctions, source))
    throw new Error("Typst asked for an unknown function: " + source);
  return pineWasmFunctions[source];
}
`;

const NO_ARGUMENTS = [
  "new Function(getStringFromWasm0(arg0, arg1))",
  "pineWasmFunction(getStringFromWasm0(arg0, arg1))",
] as const;

/**
 * Embind writes the text of a function for each C++ function it binds. This does
 * what that text does, with the values the text would have closed over.
 */
const EMBIND_INVOKER = `
function pineEmbindInvoker(name, values, types, usesDestructorStack, returns) {
  const [throwBindingError, invoker, fn, runDestructors, returnType] = values;
  return function (...args) {
    if (args.length !== types.length)
      throwBindingError("function " + name + " called with " + args.length + " arguments, expected " + types.length);
    const destructors = usesDestructorStack ? [] : null;
    const wired = types.map((type, index) => type.toWireType(destructors, args[index]));
    const result = invoker(fn, ...wired);
    if (destructors) runDestructors(destructors);
    else types.forEach((type, index) => type.destructorFunction?.(wired[index]));
    return returns ? returnType.fromWireType(result) : undefined;
  };
}
`;

const REWRITES: readonly Rewrite[] = [
  {
    file: "/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler.mjs",
    prelude: WASM_FUNCTIONS,
    replace: [
      NO_ARGUMENTS,
      [
        "new Function(getStringFromWasm0(arg0, arg1), getStringFromWasm0(arg2, arg3))",
        'pineWasmFunction(getStringFromWasm0(arg0, arg1) + "=>" + getStringFromWasm0(arg2, arg3))',
      ],
    ],
  },
  {
    file: "/@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer.mjs",
    prelude: WASM_FUNCTIONS,
    replace: [NO_ARGUMENTS],
  },
  {
    // Only reached without a global `fetch`, which the page always has.
    file: "/@myriaddreamin/typst.ts/dist/esm/init.mjs",
    replace: [
      [
        "const escapeImport = new Function('m', 'return import(m)');",
        "const escapeImport = async (m) => { throw new Error(`${m} is not available`); };",
      ],
    ],
  },
  {
    file: "/woff2-encoder/dist/decompress.js",
    prelude: EMBIND_INVOKER,
    replace: [
      [
        '(function(A,I){if(!(A instanceof Function))throw TypeError(`new_ called with constructor type ${typeof A} which is not a function`);var C=AG(A.name||"unknownFunctionName",function(){});C.prototype=A.prototype;var g=new C,B=A.apply(g,I);return B instanceof Object?B:g})(Function,m).apply(null,h)',
        "pineEmbindInvoker(A,h,I.slice(2),l,b)",
      ],
      [
        // The module's own promise rejects when it fails to start; without
        // this, whoever waits for the decoder would wait forever.
        "new Promise(A=>{I({onRuntimeInitialized(){A(this)}})})",
        "new Promise((A,C)=>{I({onRuntimeInitialized(){A(this)}}).catch(C)})",
      ],
    ],
  },
];

export function evalFreeDependenciesPlugin(): Plugin {
  return {
    name: "pine:eval-free-dependencies",
    transform(source, id) {
      const path = id.split("?")[0].replaceAll("\\", "/");
      const rewrite = REWRITES.find(({ file }) => path.endsWith(file));
      if (!rewrite) return;
      let code = source;
      for (const [from, to] of rewrite.replace) {
        if (code.split(from).length !== 2)
          throw new Error(
            `${rewrite.file} no longer contains the code Pine rewrites; update src/build/evalFreeDependencies.ts.`,
          );
        code = code.replace(from, () => to);
      }
      // Declarations are hoisted or run before any export is called.
      return { code: `${rewrite.prelude ?? ""}${code}`, map: null };
    },
  };
}
