/** A text by its letters and digits alone: how a program writes spaces, marks, stars and signs like &#x2019; makes no difference. */
export const letters = (s) =>
  s
    .replace(/&#(?:x([\da-f]{1,6})|(\d{1,7}));/gi, (_, hex, ten) => {
      const n = hex ? parseInt(hex, 16) : Number(ten);
      return n <= 0x10ffff ? String.fromCodePoint(n) : "";
    })
    .replace(/&[a-z]{2,8};/gi, "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
