// Run from a separate checkout of main. Replace only Kishan's sample imports
// in the test runner. No source changes in the team checkout are necessary.
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const own=fileURLToPath(new URL("../lib/",import.meta.url));
export default {
  resolve:{alias:{"@":process.cwd()},extensions:[".ts",".tsx",".js",".jsx",".mts",".mjs",".json"]},
  plugins:[{
    name:"kishan-contract-check",
    enforce:"pre",
    resolveId(id,importer) {
      if(!importer?.replaceAll("\\","/").endsWith("/lib/agent/parts/index.ts")) return null;
      if(!/^\.\/(language|voice|refusals|sources)$/.test(id)) return null;
      return resolve(own,id,"index.ts");
    },
  }],
  // tests/pranav.test.mjs uses node:test and runs separately with node --test.
  test:{environment:"node",include:["**/*.test.{ts,tsx,js,jsx,mts}"]},
};
