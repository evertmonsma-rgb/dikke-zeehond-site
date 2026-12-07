import type { Plugin } from "vite";
import { build } from "esbuild";
import { createRequire } from "node:module";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

// Render the actual homepage at build time so visitors and crawlers receive
// the same content before JavaScript. No separate SEO copy to keep in sync.
export function prerenderHomepage(): Plugin {
  let root: string;
  return {
    name: "prerender-homepage",
    apply: "build",
    configResolved(config) { root = config.root; },
    transformIndexHtml: {
      order: "pre",
      async handler(html) {
        const result = await build({
          entryPoints: [path.join(root, "src/pages/Home.tsx")],
          bundle: true,
          write: false,
          platform: "node",
          format: "cjs",
          packages: "external",
          jsx: "automatic",
          alias: { "@": path.join(root, "src") },
        });
        const renderedModule = { exports: {} as { default: React.ComponentType } };
        const require = createRequire(path.join(root, "package.json"));
        new Function("require", "module", "exports", result.outputFiles[0].text)(
          require, renderedModule, renderedModule.exports,
        );
        const content = renderToString(createElement(renderedModule.exports.default));
        if ((content.match(/<h1\b/g) || []).length !== 1) {
          throw new Error("Homepage must render exactly one H1.");
        }
        if (!html.includes('<div id="root"></div>')) {
          throw new Error("Homepage root placeholder missing.");
        }
        return html.replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
      },
    },
  };
}
