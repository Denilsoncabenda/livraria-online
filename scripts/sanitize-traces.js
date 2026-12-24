const fs = require("node:fs");
const path = require("node:path");

const projectRoot = process.cwd();
const traceRoot = path.join(projectRoot, ".next");
const excludedRoots = [
  path.join(projectRoot, "storage"),
  path.join(projectRoot, "public", "uploads"),
];
const excludedFiles = new Set([
  "1103874558716434362.jpeg",
  "2.jpeg",
  "23784704278150802.jpeg",
  "3.jpeg",
  "4.jpeg",
  "735705289180119823.jpeg",
]);

function isWithin(parent, target) {
  const relative = path.relative(parent, target);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function shouldExclude(tracePath, dependency) {
  const absolutePath = path.resolve(path.dirname(tracePath), dependency);
  if (excludedRoots.some((root) => isWithin(root, absolutePath))) return true;

  const publicImagesRoot = path.join(projectRoot, "public", "images");
  return isWithin(publicImagesRoot, absolutePath) && excludedFiles.has(path.basename(absolutePath));
}

function findTraceFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...findTraceFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith(".nft.json")) found.push(fullPath);
  }
  return found;
}

let removedReferences = 0;
for (const tracePath of findTraceFiles(traceRoot)) {
  const trace = JSON.parse(fs.readFileSync(tracePath, "utf8"));
  if (!Array.isArray(trace.files)) throw new Error(`Invalid Next trace file: ${tracePath}`);
  const files = trace.files.filter((dependency) => {
    const excluded = shouldExclude(tracePath, dependency);
    if (excluded) removedReferences += 1;
    return !excluded;
  });
  if (files.length !== trace.files.length) {
    fs.writeFileSync(tracePath, JSON.stringify({ ...trace, files }), "utf8");
  }
}

console.log(`Sanitized Next output traces; removed ${removedReferences} legacy file references.`);
