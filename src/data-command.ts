import { createReadStream } from "node:fs";
import { querySource, question, savedSource } from "./sources.ts";

const help = `coldblood data <source> <job> "<subject>"  returns JSON
  monid    reddit (search), community, post, comments, captions   COLDBLOOD_MONID_KEY
  treg     web (search), community, comments, captions            COLDBLOOD_TREG_TOKEN

Give a search phrase, subreddit, Reddit post URL or YouTube URL / video ID.
Only the chosen provider receives the public subject. Never put keys on the command line.
Free routes only. No fallback.
--saved <path> reads a saved provider JSON response offline.
coldblood mcp --sources monid,treg enables the free routes for an agent.`;

type Options = { help?: boolean; json?: boolean; saved?: string };
export async function dataCommand(args: string[], options: Options) {
  if (options.help) return console.log(help);
  if (args.length !== 3 || Object.keys(options).some((k) => !["json", "saved"].includes(k)))
    throw new Error("Expected a source, job and subject. See data --help");
  const query = question(args[0], args[1], args[2]);
  if (options.saved !== undefined) {
    const parts: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of createReadStream(options.saved)) {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) throw new Error("Saved response over 2 MiB");
      parts.push(chunk);
    }
    return console.log(JSON.stringify(savedSource(query, Buffer.concat(parts).toString("utf8"))));
  }
  console.log(JSON.stringify(await querySource(query)));
}
