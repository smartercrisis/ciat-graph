import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const promptPath = path.join(root, "intake-prompt.md");
const promptJsPath = path.join(root, "js", "prompt.js");

const prompt = fs.readFileSync(promptPath, "utf8");
let js = fs.readFileSync(promptJsPath, "utf8");

const re = /\/\* CIAT_PROMPT_START \*\/[\s\S]*?\/\* CIAT_PROMPT_END \*\//;
if (!re.test(js)) {
  console.error("Prompt markers not found in js/prompt.js");
  process.exit(1);
}

js = js.replace(
  re,
  `/* CIAT_PROMPT_START */${JSON.stringify(prompt)}/* CIAT_PROMPT_END */`
);

fs.writeFileSync(promptJsPath, js);
console.log("Synced js/prompt.js from intake-prompt.md");
