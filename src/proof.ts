// Do not take our word for it: what the engines could reach, read out of the very files that are used.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { ENGINES } from "./engine.ts";

/** One line for each engine: its size, its fingerprint, everything it may ask its host for, and the limits built into it. */
export function proof(): string {
  return ENGINES.map((which) => {
    const bytes = brotliDecompressSync(readFileSync(new URL(`../wasm/${which}.wasm.br`, import.meta.url))),
      mod = new WebAssembly.Module(bytes);
    const asks = WebAssembly.Module.imports(mod).map((i) => `${i.module}.${i.name}`),
      gives = WebAssembly.Module.exports(mod).map((e) => e.name);
    const limits = [gives.includes("work_left") && "on its work", gives.includes("memory_pages") && "on its memory"]
      .filter(Boolean)
      .join(" and ");
    return [
      `${which}.wasm  ${(bytes.length / 1e6).toFixed(2)} MB  sha256 ${createHash("sha256").update(bytes).digest("hex")}`,
      `  asks its host for:  ${asks.length ? asks.join(", ") : "nothing. No files, no network, no clock, no randomness"}`,
      `  limits built in:    ${limits || "NONE"}`,
    ].join("\n");
  }).join("\n\n");
}
