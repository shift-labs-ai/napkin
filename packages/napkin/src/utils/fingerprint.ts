import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { listFiles } from "./files.js";
import type { VaultInfo } from "./vault.js";

/** A vault file and its modification time, as the fingerprint sees it. */
export interface FileStamp {
  file: string;
  mtime: number;
}

/** The fingerprint of a set of file stamps, in the order given. */
export function fingerprintOf(stamps: FileStamp[]): string {
  return crypto
    .createHash("md5")
    .update(stamps.map((s) => `${s.file}:${s.mtime}`).join("\n"))
    .digest("hex");
}

/**
 * The fingerprint of the vault's notes: their paths and mtimes. Changes when
 * a note is added, removed or modified. Keys both the search cache and the
 * overview cache, and is the revision of a vault's snapshot.
 */
export function computeFingerprint(vault: VaultInfo): string {
  return fingerprintOf(
    listFiles(vault, { ext: "md" }).map((file) => ({
      file,
      mtime: fs.statSync(path.join(vault.root, file)).mtimeMs,
    })),
  );
}
