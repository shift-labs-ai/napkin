import { Napkin } from "../sdk.js";
import { EXIT_USER_ERROR } from "../utils/exit-codes.js";
import {
  error,
  type OutputOptions,
  orFileNotFound,
  output,
  success,
} from "../utils/output.js";

export async function read(
  fileRef: string | undefined,
  opts: OutputOptions & { vault?: string },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!fileRef) {
    error("No file specified. Usage: napkin read <file>");
    process.exit(EXIT_USER_ERROR);
  }

  const result = orFileNotFound(n.vault.contentPath, fileRef, (ref) =>
    n.read(ref),
  );

  output(opts, {
    json: () => result,
    human: () => console.log(result.content),
  });
}

export async function create(
  opts: OutputOptions & {
    vault?: string;
    name?: string;
    path?: string;
    content?: string;
    template?: string;
    overwrite?: boolean;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());

  let result: { path: string; created: boolean };
  try {
    result = n.create({
      name: opts.name,
      path: opts.path,
      content: opts.content,
      template: opts.template,
      overwrite: opts.overwrite,
    });
  } catch (e: unknown) {
    error((e as Error).message);
    process.exit(EXIT_USER_ERROR);
  }

  output(opts, {
    json: () => result,
    human: () => success(`Created ${result.path}`),
  });
}

async function readStdin(): Promise<string | undefined> {
  if (process.stdin.isTTY) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const result = Buffer.concat(chunks).toString("utf-8").trimEnd();
  return result || undefined;
}

export async function append(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    content?: string;
    inline?: boolean;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use: napkin append <file> [content]");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.content) {
    opts.content = await readStdin();
  }
  if (!opts.content) {
    error("No content specified. Use: napkin append <file> <content>");
    process.exit(EXIT_USER_ERROR);
  }

  const content = opts.content;
  const resolved = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.append(ref, content, opts.inline),
  );

  output(opts, {
    json: () => ({ path: resolved, appended: true }),
    human: () => success(`Appended to ${resolved}`),
  });
}

export async function prepend(
  opts: OutputOptions & {
    vault?: string;
    file?: string;
    content?: string;
    inline?: boolean;
  },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use: napkin prepend <file> [content]");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.content) {
    opts.content = await readStdin();
  }
  if (!opts.content) {
    error("No content specified. Use: napkin prepend <file> <content>");
    process.exit(EXIT_USER_ERROR);
  }

  const content = opts.content;
  const resolved = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.prepend(ref, content, opts.inline),
  );

  output(opts, {
    json: () => ({ path: resolved, prepended: true }),
    human: () => success(`Prepended to ${resolved}`),
  });
}

export async function move(
  opts: OutputOptions & { vault?: string; file?: string; to?: string },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.to) {
    error("No destination specified. Use --to <path>");
    process.exit(EXIT_USER_ERROR);
  }

  const to = opts.to;
  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.move(ref, to),
  );

  output(opts, {
    json: () => result,
    human: () => success(`Moved ${result.from} → ${result.to}`),
  });
}

export async function rename(
  opts: OutputOptions & { vault?: string; file?: string; name?: string },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }
  if (!opts.name) {
    error("No new name specified. Use --name <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const name = opts.name;
  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.rename(ref, name),
  );

  output(opts, {
    json: () => result,
    human: () => success(`Renamed ${result.from} → ${result.to}`),
  });
}

export async function del(
  opts: OutputOptions & { vault?: string; file?: string; permanent?: boolean },
) {
  const n = new Napkin(opts.vault || process.cwd());
  if (!opts.file) {
    error("No file specified. Use --file <name>");
    process.exit(EXIT_USER_ERROR);
  }

  const result = orFileNotFound(n.vault.contentPath, opts.file, (ref) =>
    n.delete(ref, opts.permanent),
  );

  output(opts, {
    json: () => result,
    human: () =>
      success(
        `Deleted ${result.path}${result.permanent ? " (permanent)" : " (moved to .trash)"}`,
      ),
  });
}
