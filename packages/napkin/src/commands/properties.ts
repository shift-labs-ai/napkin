import { Napkin } from "../sdk.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  error,
  type OutputOptions,
  orFileNotFound,
  output,
  success,
} from "../utils/output.js";

export async function properties(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    counts?: boolean;
    total?: boolean;
    sort?: string;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  const propCounts = n.properties(opts.file);

  const entries = [...propCounts.entries()];
  if (opts.sort === "count") {
    entries.sort((a, b) => b[1] - a[1]);
  } else {
    entries.sort((a, b) => a[0].localeCompare(b[0]));
  }

  output(opts, {
    json: () => {
      if (opts.total) return { total: entries.length };
      if (opts.counts) return { properties: Object.fromEntries(entries) };
      return { properties: entries.map(([p]) => p) };
    },
    human: () => {
      if (opts.total) {
        console.log(entries.length);
      } else {
        for (const [prop, count] of entries) {
          console.log(opts.counts ? `${prop}\t${count}` : prop);
        }
      }
    },
  });
}

export async function propertySet(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    name?: string;
    value?: string;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.name || opts.value === undefined) {
    error(
      "Usage: napkin property set --name <name> --value <value> --file <file>",
    );
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const name = opts.name;
  const value = opts.value;
  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.propertySet(ref, name, value),
  );

  output(opts, {
    json: () => result,
    human: () =>
      success(`Set ${result.property} = ${opts.value} on ${result.path}`),
  });
}

export async function propertyRemove(
  opts: OutputOptions & { vault?: string; file?: string; name?: string },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.name) {
    error("No property name specified. Use --name <name>");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const name = opts.name;
  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.propertyRemove(ref, name),
  );

  output(opts, {
    json: () => result,
    human: () => success(`Removed ${result.removed} from ${result.path}`),
  });
}

export async function propertyRead(
  opts: OutputOptions & { vault?: string; file?: string; name?: string },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.name) {
    error("No property name specified. Use --name <name>");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const name = opts.name;
  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.propertyGet(ref, name),
  );

  output(opts, {
    json: () => result,
    human: () => console.log(result.value !== null ? String(result.value) : ""),
  });
}
