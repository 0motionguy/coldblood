# Security

Coldblood reads what strangers have written, on your computer. Please report a fault in it through [a private report on GitHub](https://github.com/0motionguy/coldblood/security/advisories/new), not in an open issue. Say which version, what the page or file looked like, and what happened.

What we want to hear of above all:

- a page, a PDF, an Office file or a name record that makes one of the sealed engines do more than give a wrong answer or none
- a page that makes Coldblood ask an address inside a private network, over a redirect, a name or the browser
- a page that holds the program up for longer than its time limit, or fills the memory
- anything that `connect` changes in a settings file besides its own entry

How it is built against this: the engines are WebAssembly files without a single import, so they have no way to a file, the network or the clock (`coldblood proof` shows it), with limits on their work and their memory built in. Every address is looked up first, and the connection goes to the very address that was checked; the browser asks through a gate of ours that does the same for everything a page loads or leads to (`src/gate.ts`). An agent can only read public web addresses, no files of yours.

The newest version is the one that gets repairs.
