import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { DEFAULT_CONFIG, type NapkinConfig, saveConfig } from "./config.js";
import { openVault, type VaultInfo } from "./vault.js";
import { NAPKIN_DIR } from "./vault-internals.js";

/** Run a CLI command with `json: true` and return what it printed, parsed. */
export async function captureJson(
  fn: () => Promise<void>,
): Promise<Record<string, unknown>> {
  const orig = console.log;
  const logs: string[] = [];
  console.log = (...args: unknown[]) => logs.push(args.map(String).join(" "));
  try {
    await fn();
  } finally {
    console.log = orig;
  }
  return JSON.parse(logs.join(""));
}

/**
 * Run a command that ends in process.exit and return the code it exited
 * with (-1 when it returns normally). process.exit is stubbed to throw, so
 * the command stops where the real one would; any other error propagates.
 */
export async function captureExit(fn: () => Promise<void>): Promise<number> {
  const originalExit = process.exit;
  let exitCode = -1;
  (process as unknown as Record<string, unknown>).exit = (code: number) => {
    exitCode = code;
    throw new Error("exit");
  };
  try {
    await fn();
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "exit") throw error;
  } finally {
    (process as unknown as Record<string, unknown>).exit = originalExit;
  }
  return exitCode;
}

/**
 * A temporary vault for a test: `files` written under the root, and
 * `<root>/.napkin/config.json` holding `config` (pass a contradicting one to
 * prove an injected instance never reads the file). Returns:
 *   - root: the vault root (pass to --vault, `new Napkin`, or the utilities)
 *   - vault: the opened VaultInfo, for core functions that take one
 *   - cleanup: removes everything
 */
export function createTempVault(
  files?: Record<string, string>,
  config?: NapkinConfig,
): {
  root: string;
  vault: VaultInfo;
  cleanup: () => void;
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "napkin-test-"));
  const napkinDir = path.join(root, NAPKIN_DIR);
  fs.mkdirSync(napkinDir, { recursive: true });
  saveConfig(napkinDir, config ?? DEFAULT_CONFIG);

  for (const [filePath, content] of Object.entries(files ?? {})) {
    const full = path.join(root, filePath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }

  return {
    root,
    vault: openVault(root),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}
