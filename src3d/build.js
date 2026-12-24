/* Builds simulator/bottle-jack-3d.html: one file, no network needed.
   npm install --no-save three@0.170.0 three-bvh-csg@0.0.16 three-mesh-bvh@0.7.8 esbuild@0.24.0
   node src3d/build.js */
const fs = require("fs"), path = require("path");
const r = require("esbuild").buildSync({ entryPoints: [path.join(__dirname, "main.js")], bundle: true, minify: true, format: "iife", target: "es2018", write: false, legalComments: "none", charset: "ascii", nodePaths: (process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean) });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const mit = fs.readFileSync(path.join(__dirname, "THIRD-PARTY-LICENSES.txt"), "utf8");
const lic = "/*\n" + mit + "*/\n";
const out = path.join(__dirname, "..", "simulator", "bottle-jack-3d.html");
fs.writeFileSync(out, fs.readFileSync(path.join(__dirname, "page.html"), "utf8").replace("/*BUNDLE*/", () => lic + js));
console.log("wrote", out, Math.round(fs.statSync(out).size / 1024), "kB");
