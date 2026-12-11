import { mkdir, copyFile, rm } from "node:fs/promises";
const root = new URL("./", import.meta.url);
await rm(new URL("dist/", root), { recursive: true, force: true });
await mkdir(new URL("dist/", root));
for (const file of ["index.mjs", "index.d.mts", "logic.mjs"]) {
  await copyFile(new URL("src/" + file, root), new URL("dist/" + file, root));
}
