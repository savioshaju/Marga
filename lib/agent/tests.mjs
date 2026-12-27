// Runs the planner and agent tests in Node, without a browser: npm run test:plan
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../../", import.meta.url);

// Node wants full file names. Our code writes "@/lib/planner/dates", as the rest of the app does.
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return next(specifier, context);
    const base = specifier.startsWith("@/") ? new URL(specifier.slice(2), root) : new URL(specifier, context.parentURL);
    const found = ["", ".ts", ".tsx", "/index.ts"]
      .map((end) => fileURLToPath(base) + end)
      .find((path) => /\.\w+$/.test(path) && existsSync(path));
    if (!found) return next(specifier, context);
    const isJson = found.endsWith(".json");
    return {
      url: pathToFileURL(found).href,
      format: isJson ? "json" : "module-typescript",
      importAttributes: isJson ? { type: "json" } : {},
      shortCircuit: true,
    };
  },
});

const { planTests } = await import("../planner/tests.ts");
const { agentTests } = await import("./tests.ts");

let failed = 0;
for (const { name, wanted, got, passed } of [...planTests(), ...(await agentTests())]) {
  if (!passed) failed += 1;
  console.log(passed ? `  ok    ${name}` : `  FAIL  ${name}\n          wanted ${wanted}\n          got    ${got}`);
}
console.log(failed === 0 ? "\nAll passed." : `\n${failed} failed.`);
process.exitCode = failed === 0 ? 0 : 1;
