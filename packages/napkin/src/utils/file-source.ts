import * as fs from "node:fs";
import * as path from "node:path";
import {
  extractLinks,
  type Group,
  type Note,
  type NoteRole,
  ROOT_GROUP,
  type Snapshot,
  type Source,
} from "@shiftlabs/napkin-sdk";
import { effectiveConfig } from "./config.js";
import { buildLinkResolver, listFiles } from "./files.js";
import { computeFingerprint, fingerprintOf } from "./fingerprint.js";
import type { VaultInfo } from "./vault.js";

/** The vault's context note: the source's about (Level 1). */
export const CONTEXT_FILE = "NAPKIN.md";
/** A folder's description: its group's about. */
export const ABOUT_FILE = "_about.md";

/**
 * napkin KB's conventions for what a vault file is:
 *  - `NAPKIN.md` at the root is the vault's about, and `_about.md` in any
 *    folder is that folder's about;
 *  - notes under the top-level templates folder are templates.
 */
function roleOf(
  file: string,
  group: string,
  templatesFolder: string,
): NoteRole | undefined {
  const basename = path.basename(file);
  if (basename === ABOUT_FILE) return "about";
  if (group === ROOT_GROUP && basename === CONTEXT_FILE) return "about";
  if (group !== ROOT_GROUP && group.split("/")[0] === templatesFolder) {
    return "template";
  }
  return undefined;
}

/**
 * A vault as a progressive-disclosure source: every markdown file is a
 * note, its path the ref and its folder the group. Wikilinks resolve the
 * way napkin resolves file names, and the revision is the vault
 * fingerprint the caches are keyed by.
 */
export class FileSource implements Source {
  constructor(readonly vault: VaultInfo) {}

  /** The current revision, from file stamps alone; reads no content. */
  revision(): string {
    return computeFingerprint(this.vault.contentPath);
  }

  snapshot(): Snapshot {
    const { contentPath } = this.vault;
    const templatesFolder = effectiveConfig(this.vault).templates.folder;
    const files = listFiles(contentPath, { ext: "md" });
    const resolve = buildLinkResolver(files);

    const stamps: { file: string; mtime: number }[] = [];
    const notes: Note[] = [];
    const groupAbout = new Map<string, string | undefined>();
    let about: string | undefined;

    for (const file of files) {
      const fullPath = path.join(contentPath, file);
      const text = fs.readFileSync(fullPath, "utf-8");
      const mtime = fs.statSync(fullPath).mtimeMs;
      stamps.push({ file, mtime });

      const dir = path.dirname(file);
      const group = dir === "." ? ROOT_GROUP : dir;
      const role = roleOf(file, group, templatesFolder);
      const links = extractLinks(text)
        .wikilinks.map(resolve)
        .filter((ref): ref is string => ref !== null);

      notes.push({
        ref: file,
        group,
        title: path.basename(file, ".md"),
        text,
        ...(role ? { role } : {}),
        links,
        modified: mtime,
      });

      if (!groupAbout.has(group)) groupAbout.set(group, undefined);
      if (path.basename(file) === ABOUT_FILE) groupAbout.set(group, text);
      if (group === ROOT_GROUP && path.basename(file) === CONTEXT_FILE) {
        about = text.trim() || undefined;
      }
    }

    const groups: Group[] = [...groupAbout].map(([groupPath, text]) =>
      text === undefined
        ? { path: groupPath }
        : { path: groupPath, about: text },
    );

    return {
      revision: fingerprintOf(stamps),
      ...(about ? { about } : {}),
      groups,
      notes,
    };
  }
}
