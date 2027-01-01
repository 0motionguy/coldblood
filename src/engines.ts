// In Node the engines come out of the package by themselves, each with the first page or file that needs it.
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { useEngines } from "./engine.ts";

useEngines((which) => new WebAssembly.Module(brotliDecompressSync(readFileSync(new URL(`../wasm/${which}.wasm.br`, import.meta.url)))));
