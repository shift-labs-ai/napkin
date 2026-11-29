import { Napkin } from "../sdk.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  dim,
  error,
  type OutputOptions,
  orFileNotFound,
  output,
} from "../utils/output.js";

export async function wordcount(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    words?: boolean;
    characters?: boolean;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.wordcount(ref),
  );

  const { words, characters } = result;

  output(opts, {
    json: () => {
      if (opts.words) return { words };
      if (opts.characters) return { characters };
      return { words, characters };
    },
    human: () => {
      if (opts.words) console.log(words);
      else if (opts.characters) console.log(characters);
      else {
        console.log(`${dim("words")}       ${words}`);
        console.log(`${dim("characters")}  ${characters}`);
      }
    },
  });
}
