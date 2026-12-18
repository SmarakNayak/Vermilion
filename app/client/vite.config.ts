import { transformAsync } from "@babel/core";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

const target = process.env.API_ORIGIN || "https://vermilion.place";
const upstream = { target, changeOrigin: true };
const local = process.env.LOCAL_SOCIAL === "1";

export default defineConfig(({ isSsrBuild }) => ({
  optimizeDeps: {
    entries: ["src/entry.client.tsx", "src/root.tsx", "src/pages/*.{tsx,jsx}"],
    include: ["styled-components", "react-ga4", "react-infinite-scroll-component"],
  },
  server: {
    port: 3000,
    fs: { allow: [".", "../shared"] },
    proxy: {
      "^/(api|content|search_api|r|blockheight|blockhash|blocktime|ord_api)(/|$)": upstream,
      "/bun/social/": local ? {
        target: "http://127.0.0.1:1082", rewrite: path => path.slice(4)
      } : upstream,
      "/bun/": upstream,
      "/effect/": local ? {
        target: "http://127.0.0.1:1083", rewrite: path => path.slice(7)
      } : upstream,
    }
  },
  resolve: { dedupe: ["react", "react-dom", "effect", "@effect/platform", "styled-components"] },
  ssr: { noExternal: ["@emotion/is-prop-valid", "styled-components", "react-infinite-scroll-component"] },
  plugins: [
    {
      // Emit identical component IDs for the client and server, independent of import order.
      name: "styled-components",
      enforce: "pre",
      async transform(code, id) {
        const filename = id.split("?")[0]!;
        if (!/\/src\/.*\.[jt]sx?$/.test(filename) || filename.includes("/node_modules/") ||
            !code.includes("styled-components")) return;
        const result = await transformAsync(code, {
          filename, sourceMaps: true, babelrc: false, configFile: false,
          parserOpts: { plugins: ["jsx", "typescript"] },
          plugins: [["babel-plugin-styled-components", { ssr: true, displayName: false }]]
        });
        if (result?.code) return { code: result.code, map: result.map ?? null };
        return;
      }
    },
    !isSsrBuild && nodePolyfills({ include: ["buffer", "process", "stream", "events", "util", "assert", "crypto", "vm"] }),
    reactRouter(),
  ],
}));
