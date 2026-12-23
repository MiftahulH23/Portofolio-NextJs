// Usage: npm run models <name> [...]   Reads design/3d-builds/<name>/, writes public/models/<name>.glb
// A manifest's "stl" names the design whose shapes it takes, in place of its own.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const names = process.argv.slice(2);
if (!names.length) {
  console.error("Usage: npm run models <name> [...]");
  process.exit(1);
}
for (const name of names) {
  const dir = path.join(root, "design/3d-builds", name);
  try {
    const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
    const { glb, triangles } = await buildGlb(manifest, async (file) => {
      const b = await readFile(path.join(root, "design/3d-builds", manifest.stl ?? name, "stl", file));
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    });
    await mkdir(path.join(root, "public/models"), { recursive: true });
    await writeFile(path.join(root, "public/models", `${name}.glb`), glb);
    console.log(`${name}: ${triangles} triangles, ${(glb.byteLength / 1024).toFixed(1)} KB`);
  } catch (error) {
    console.error(`${name}: ${error.code === "ENOENT" ? `missing file ${error.path}` : error.message}`);
    process.exit(1);
  }
}
