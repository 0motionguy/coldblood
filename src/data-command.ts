import { createReadStream } from "node:fs";
import { querySource, question, savedSource } from "./sources.ts";

const help = `coldblood data <source> <job> "<subject>"  returns JSON
  monid    reddit (search), community, post, comments, captions   COLDBLOOD_MONID_KEY
  treg     web (search), community, comments, captions            COLDBLOOD_TREG_TOKEN

Give a search phrase, subreddit, Reddit post URL or YouTube URL / video ID.
Only the chosen provider receives the public subject. Never put keys on the command line.
Free by default. No fallback. For a priced Treg call, give both --paid and --max-cost <USD>.
--saved <path> reads a saved provider JSON response offline.
coldblood mcp --sources monid,treg enables the free routes for an agent.`;

type Options = { help?: boolean; json?: boolean; saved?: string; paid?: boolean; "max-cost"?: string };
export async function dataCommand(args: string[], options: Options) {
  if (options.help) return console.log(help);
  if (args.length !== 3 || Object.keys(options).some((k) => !["json", "saved", "paid", "max-cost"].includes(k)))
    throw new Error("Expected a source, job and subject. See data --help");
  const query = question(args[0], args[1], args[2]);
  const max = options["max-cost"];
  if (options.saved !== undefined) {
    if (options.paid || max !== undefined) throw new Error("Saved answers are offline");
    const parts: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of createReadStream(options.saved)) {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) throw new Error("Saved response over 2 MiB");
      parts.push(chunk);
    }
    return console.log(JSON.stringify(savedSource(query, Buffer.concat(parts).toString("utf8"))));
  }
  if (max !== undefined && !/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(max))
    throw new Error("Give a dollar limit with up to six decimal places");
  if (!options.paid && Number(max) > 0) throw new Error("Paid calls require --paid and --max-cost");
  if (options.paid && !(Number(max) > 0)) throw new Error("Set --max-cost to a positive dollar limit");
  const paid = options.paid ? {
    maxCostUsd: Number(max),
    accept(usd: number) {
      console.error(`Treg quote for one ${query.job} call, $${usd} maximum`);
      return true;
    },
  } : undefined;
  console.log(JSON.stringify(await querySource(query, { paid })));
}
