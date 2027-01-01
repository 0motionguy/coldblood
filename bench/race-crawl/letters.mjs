/** A text by its letters and digits alone: how a program writes spaces, marks and stars makes no difference. */
export const letters = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
