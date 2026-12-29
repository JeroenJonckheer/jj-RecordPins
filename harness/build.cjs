// Author: Jeroen Jonckheer
// Bundles the demo page. The English texts come straight from the resx file, so the demo never drifts from the control.
const fs = require("fs");
const resx = fs.readFileSync("RecordPins/strings/RecordPins.1033.resx", "utf8");
require("esbuild").buildSync({
    entryPoints: ["harness/demo.tsx"],
    outfile: "harness/demo.js",
    bundle: true,
    define: { RESX: JSON.stringify(resx), "process.env.NODE_ENV": '"production"' },
});
