# The engine for agents

What an agent says goes in line by line, and out comes what it is answered and which tool it wants. All of the Model Context Protocol is in here: the greeting of the older standards, the questions of 28 July 2026 that stand for themselves, the list of the tools with their schemas, progress, calling off, and what is said to a message that is none. Nothing in it can reach a file, the network or the clock.

The protocol itself is Blood's own core for it, `pkg/mcp` with `pkg/jsonrpc` (MIT), taken as they are at the commit of Blood 0.0.30. Ours are two files. `door.blood` is the way in from JavaScript: it lets somebody ask who never greeted, and it answers the two oldest standards, which the core no longer knows by their names, in their own. `arguments.blood` takes what a model meant: a number written as a word, one word where a list was asked for. What cannot be meant is told in a sentence the agent can act on.

The lines to the agent and the tools themselves stay outside, in `src/mcp.ts`: an engine that could open a page would not be sealed.

```sh
docker build -f engine/mcp/Dockerfile -o wasm engine      # from the root of this repository
```
