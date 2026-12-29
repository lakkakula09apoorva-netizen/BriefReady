const fs = require("fs");
const js = require("esbuild").buildSync({
  entryPoints: ["main.jsx"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
const css = fs
  .readFileSync("style.css", "utf8")
  .replace(
    "FONTDATA",
    fs
      .readFileSync(
        "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
      )
      .toString("base64"),
  )
  .replace(
    "ARCHIVODATA",
    fs
      .readFileSync(
        "node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2",
      )
      .toString("base64"),
  );
fs.writeFileSync(
  "BriefReady.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BriefReady · Project Studio</title><style>' +
    css +
    '</style><div id="root"></div><script>' +
    js +
    "</script></html>",
);
