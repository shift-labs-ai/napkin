import chalk from "chalk";
import { EXIT_NOT_FOUND } from "./exit-codes.js";
import { suggestFile } from "./files.js";
import type { VaultInfo } from "./vault.js";

export interface OutputOptions {
  json?: boolean;
  quiet?: boolean;
}

export const success = (msg: string) => console.log(chalk.green("✓"), msg);
export const info = (msg: string) => console.log(chalk.blue("ℹ"), msg);
export const warn = (msg: string) => console.error(chalk.yellow("⚠"), msg);
export const error = (msg: string) => console.error(chalk.red("✗"), msg);

/** Standard "file not found" error with suggestions. */
export function fileNotFound(ref: string, suggestions?: string[]): void {
  error(`File not found: ${ref}`);
  if (suggestions && suggestions.length > 0) {
    console.error(chalk.dim(`  Did you mean: ${suggestions.join(", ")}?`));
  } else {
    console.error(chalk.dim("  Run napkin file list to see all files."));
  }
}

/**
 * Run `fn` on `ref`. A "File not found" error from it prints suggestions for
 * `ref` and exits with EXIT_NOT_FOUND; any other error propagates.
 */
export function orFileNotFound<T>(
  vault: VaultInfo,
  ref: string,
  fn: (ref: string) => T,
): T {
  try {
    return fn(ref);
  } catch (e: unknown) {
    if ((e as Error).message.startsWith("File not found:")) {
      fileNotFound(ref, suggestFile(vault, ref));
      process.exit(EXIT_NOT_FOUND);
    }
    throw e;
  }
}

/**
 * `counts` as entries: by count, highest first, for `--sort count`; by
 * name otherwise.
 */
export function sortedCounts(
  counts: Map<string, number>,
  sort?: string,
): [string, number][] {
  const entries = [...counts.entries()];
  return sort === "count"
    ? entries.sort((a, b) => b[1] - a[1])
    : entries.sort((a, b) => a[0].localeCompare(b[0]));
}

export const bold = (s: string) => chalk.bold(s);
export const dim = (s: string) => chalk.dim(s);

function jsonOutput(data: object): void {
  console.log(JSON.stringify(data, null, 2));
}

export function output(
  options: OutputOptions,
  handlers: {
    json?: () => object;
    quiet?: () => void;
    human: () => void;
  },
): void {
  if (options.json && handlers.json) {
    jsonOutput(handlers.json());
  } else if (options.quiet && handlers.quiet) {
    handlers.quiet();
  } else {
    handlers.human();
  }
}
