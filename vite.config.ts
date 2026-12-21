import path from "node:path";

import cloudflareLintConfig from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { withPayload } from "@payloadcms/tanstack-start";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import rsc from "@vitejs/plugin-rsc";
import ultracite from "ultracite/oxfmt";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
import shadcn from "ultracite/oxlint/shadcn";
import tanstack from "ultracite/oxlint/tanstack";
import vitest from "ultracite/oxlint/vitest";
import { defineConfig, lazyPlugins } from "vite-plus";
import type { UserConfig } from "vite-plus";

const __dirname = import.meta.dirname;

const fmt: UserConfig["fmt"] = {
  ...ultracite,
  ignorePatterns: [
    ".agents/*",
    "src/routeTree.gen.ts",
    "src/app/_payload/*",
    "worker-configuration.d.ts",
  ],
};

const lint: UserConfig["lint"] = {
  extends: [
    cloudflareLintConfig,
    core,
    react,
    tanstack,
    vitest,
    shadcn,
    antiSlop,
  ],
  env: cloudflareLintConfig.env,
  ignorePatterns: [
    "src/routeTree.gen.ts",
    "src/app/_payload/*",
    "worker-configuration.d.ts",
    ...cloudflareLintConfig.ignorePatterns,
  ],
  jsPlugins: [
    { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
    ...shadcn.jsPlugins,
  ],
  rules: {
    "no-console": ["error", { allow: ["error"] }],
    "func-style": "off",
    "typescript/no-non-null-assertion": "off",
    "vite-plus/prefer-vite-plus-imports": "error",
  },
  options: { typeCheck: true },
};

const alias = {
  "@/": `${path.resolve(__dirname, "src")}/`,
};

const resolve: UserConfig["resolve"] = {
  tsconfigPaths: true,
  alias,
};

// Tests run inside workerd through Cloudflare's Vitest plugin. The dev-only plugins below (the
// Cloudflare dev Worker and Payload's wrapper, which syncs the database schema on start) must
// not load there.
const testConfig = defineConfig({
  fmt,
  lint,
  resolve: {
    ...resolve,
    alias: {
      ...alias,
      "json-schema-to-typescript": path.resolve(
        __dirname,
        "src/test/stubs/json-schema-to-typescript.ts"
      ),
    },
  },
  test: {
    setupFiles: ["./src/test/setup.ts"],
  },
  plugins: [
    cloudflareTest({
      main: "./src/test/worker.ts",
      wrangler: { configPath: "./wrangler.jsonc" },
      remoteBindings: false,
    }),
  ],
});

const appConfig = defineConfig(
  withPayload(
    ({ pluginOptions }) => ({
      fmt,
      lint,
      build: {
        // Vite doesn't minify server builds by default. Minifying the Worker halves its
        // size, which shortens upload and startup.
        minify: true,
      },
      resolve,
      server: {
        port: 3000,
      },
      environments: {
        rsc: {
          optimizeDeps: {
            // The RSC environment runs in workerd, where Payload only pre-bundles `payload/*`.
            // Vite would find these one by one on the first admin request, re-optimizing and
            // reloading each time, and in-flight requests then ask for files of the old pass.
            include: [
              "@tanstack/router-core",
              "@tanstack/router-core/isServer",
              "@tanstack/start-client-core",
              "@tanstack/start-server-core/createServerRpc",
              "@tanstack/start-server-core/request-response",
              "@tanstack/start-storage-context",
              "@payloadcms/graphql",
              "@payloadcms/translations",
              "graphql-http/lib/use/fetch",
              "lexical",
              "@lexical/headless",
              "@lexical/html",
              "@lexical/list",
              "@lexical/markdown",
              "@lexical/rich-text",
              "@lexical/table",
              "@lexical/utils",
              "@date-fns/tz/date/mini",
              "date-fns",
              "dequal",
              "dequal/lite",
              "escape-html",
              "jsox",
              "path-to-regexp",
              "qs-esm",
              "uuid",
            ],
          },
        },
      },
      plugins: lazyPlugins(() => [
        devtools(),
        cloudflare({
          remoteBindings: false,
          viteEnvironment: {
            name: "ssr",
            childEnvironments: ["rsc"],
          },
        }),
        tailwindcss(),
        rsc(pluginOptions.rsc),
        tanstackStart(pluginOptions.tanstackStart),
        viteReact(pluginOptions.react),
      ]),
    }),
    { payloadConfigPath: path.resolve(__dirname, "src", "payload.config.ts") }
  )
);

export default process.env.VITEST === "true" ? testConfig : appConfig;
