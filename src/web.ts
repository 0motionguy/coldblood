// For a browser or an edge worker: the same two readers without anything of Node. Hand over the compiled engines first:
//   useEngines({ page: await WebAssembly.compileStreaming(fetch("/page.wasm")), pdf: await WebAssembly.compileStreaming(fetch("/pdf.wasm")) })
// (`paper` as well, the better of the two readers of PDFs; `eyes` for pages and files that are pictures; `site` for whoever asks for the `foot` of a page)
export { select, useEngines } from "./engine.ts";
export { isPicture, readPicture } from "./eyes.ts";
export { needsBrowser, isWall } from "./look.ts";
export { officeKind, readOffice, type Office, type OfficeKind } from "./office.ts";
export { plain, readPage, type Page } from "./page.ts";
export { isPdf, pdfWords, readPdf, type Pdf, type PdfWord } from "./pdf.ts";
