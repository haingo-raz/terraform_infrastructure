import { build } from "esbuild";

// @aws-sdk/* is provided by the Lambda nodejs22 runtime, so keep it external.
// zod is not provided, so it stays bundled.
const common = {
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  external: ["@aws-sdk/*"],
  logLevel: "info",
};

// Emit .cjs so the output is unambiguously CommonJS, even though this package
// is "type": "module". Lambda resolves the handler "collector.handler" to
// collector.cjs.
await build({ ...common, entryPoints: ["src/collector.ts"], outfile: "dist/collector.cjs" });
await build({ ...common, entryPoints: ["src/api.ts"], outfile: "dist/api.cjs" });

console.log("Built dist/collector.cjs and dist/api.cjs");
