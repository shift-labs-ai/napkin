import { Napkin } from "../napkin.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  bold,
  dim,
  error,
  type OutputOptions,
  output,
} from "../utils/output.js";
import { cliRoot } from "../utils/vault.js";

interface SearchOpts extends OutputOptions {
  vault?: string;
  query?: string;
  path?: string;
  limit?: string;
  total?: boolean;
  snippetLines?: string;
  snippets?: boolean;
  score?: boolean;
}

export async function search(opts: SearchOpts) {
  if (!opts.query) {
    error("No query specified. Use --query <text>");
    process.exit(EXIT_USER_ERROR);
  }

  const n = new Napkin(cliRoot(opts.vault));
  const top = n.search(opts.query, {
    path: opts.path,
    limit: opts.limit ? Number.parseInt(opts.limit, 10) : undefined,
    snippetLines: opts.snippetLines
      ? Number.parseInt(opts.snippetLines, 10)
      : undefined,
    snippets: opts.snippets,
  });

  output(opts, {
    json: () => {
      if (opts.total) return { total: top.length };
      const mapResult = (r: (typeof top)[0]) => {
        const { score: _score, snippets, ...rest } = r;
        const out: Record<string, unknown> = { ...rest };
        if (opts.score) out.score = r.score;
        if (opts.snippets !== false) out.snippets = snippets;
        return out;
      };
      return { results: top.map(mapResult) };
    },
    human: () => {
      if (opts.total) {
        console.log(top.length);
        return;
      }
      for (const r of top) {
        console.log(
          `${bold(r.file)} ${dim(`(${opts.score ? `score: ${r.score}, ` : ""}links: ${r.links}, modified: ${r.modified})`)}`,
        );
        for (const s of r.snippets) {
          console.log(`  ${dim(`${s.line}:`)} ${s.text}`);
        }
      }
      console.log("");
      console.log(
        dim(
          "HINT: Use napkin read <file> to open a full file. Use napkin file outline <file> to see its structure.",
        ),
      );
    },
  });
}
