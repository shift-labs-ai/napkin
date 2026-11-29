import { Napkin } from "../sdk.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  error,
  type OutputOptions,
  orFileNotFound,
  output,
} from "../utils/output.js";
import { cliRoot } from "../utils/vault.js";

export async function outline(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    format?: string;
    total?: boolean;
  },
) {
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const n = new Napkin(cliRoot(opts.vault));

  const headings = orFileNotFound(n.vault.root, opts.file, (ref) =>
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
