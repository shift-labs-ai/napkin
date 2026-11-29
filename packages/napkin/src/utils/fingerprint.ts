import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { listFiles } from "./files.js";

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
 * Compute a fingerprint of all .md files in the vault based on paths and mtimes.
 * Changes when files are added, removed, or modified. Keys both the search
 * cache and the overview cache, and is the revision of a vault's snapshot.
 */
export function computeFingerprint(
  contentPath: string,
  folder?: string,
): string {
  return fingerprintOf(
    listFiles(contentPath, { folder, ext: "md" }).map((file) => ({
      file,
      mtime: fs.statSync(path.join(contentPath, file)).mtimeMs,
    })),
  );
}
