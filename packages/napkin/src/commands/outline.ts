import { Napkin } from "../sdk.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  error,
  type OutputOptions,
  orFileNotFound,
  output,
} from "../utils/output.js";

export async function outline(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    format?: string;
    total?: boolean;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const headings = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.outline(ref),
  );

  output(opts, {
    json: () => (opts.total ? { total: headings.length } : { headings }),
    human: () => {
      if (opts.total) {
        console.log(headings.length);
        return;
      }

      const fmt = opts.format || "tree";
      if (fmt === "json") {
        console.log(JSON.stringify(headings, null, 2));
      } else if (fmt === "md") {
        for (const h of headings) {
          console.log(`${"#".repeat(h.level)} ${h.text}`);
        }
      } else {
        // tree format
        for (const h of headings) {
          const indent = "  ".repeat(h.level - 1);
          console.log(`${indent}${h.text}`);
        }
      }
    },
  });
}
