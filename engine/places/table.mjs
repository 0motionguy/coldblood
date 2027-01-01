// The first three letters by which places.blood knows its words, in eight groups, and the six tables made of them:  node engine/places/table.mjs
// The groups were found by trying on 9 MB of programs of 15 websites: 2.3 % of all places are looked at, 0.5 % are really one of ours. After a change here put the tables into places.blood.
const WORD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_",
  QUOTE = "\"'`";
const GROUPS = [
  [
    [".", "i", "o"],
    [".", "d", "e"],
    ["v", "e", "k"],
    ["n", "C", "a"],
    ["n", "c", "a"],
    ["v", "i", "g"],
  ],
  [
    ["/", "s", "i"],
    ["y", "s", "o"],
    ["E", "R", "S"],
    ["E", "V", "I"],
    ["y", ".", "j"],
    ["u", "t", "a"],
    [".", "u", "="],
  ],
  [
    [".", "c", "l"],
    [".", "n", "e"],
    ["b", "s", "c"],
    ["j", "s", `${QUOTE}\\`],
  ],
  [
    [".", "c", "o"],
    [".", "a", "p"],
    [".", "o", "p"],
    ["t", "C", "o"],
    ["l", "C", "o"],
    ["o", "n", ":"],
    ["t", "h", ":"],
  ],
  [
    ["f", "e", "t"],
    ["e", "w", " "],
    ["e", "r", "a"],
  ],
  [
    [QUOTE, "h", "t"],
    [QUOTE, "w", "s"],
    ["l", "-", "t"],
    ["i", "f", "u"],
    ["p", "h", "x"],
  ],
  [
    ["s", "-", "w"],
    ["n", "B", "u"],
    ["y", "-", "w"],
    ["y", "-", "p"],
    ["b", "A", "s"],
    ["j", "q", "u"],
    ["r", "y", " "],
    ["r", "R", "e"],
  ],
  [
    [QUOTE, "/", `${WORD}$/{-`],
    ["`", "$", "{"],
    ["/", "*", "!* \n\r\t@\v\f\xa0"],
    ["e", "/", "v"],
  ],
];
for (const [k, name] of ["1", "2", "3"].entries())
  for (const [half, of] of [
    ["LOW", (c) => c & 15],
    ["HIGH", (c) => c >> 4],
  ]) {
    const table = Array(16).fill(0);
    GROUPS.forEach((group, g) => {
      for (const print of group) for (const c of print[k]) table[of(c.charCodeAt(0))] |= 1 << g;
    });
    console.log(`const ${half}_${name}: [u8; 16] = [${table.join(", ")}]`);
  }
