import * as fs from "node:fs";
import * as path from "node:path";
import { ignoreFilter } from "./ignore.js";
import type { VaultInfo } from "./vault.js";

export interface FileInfo {
  path: string;
  name: string;
  extension: string;
  size: number;
  created: number;
  modified: number;
}

export interface ListFilesOptions {
  folder?: string;
  ext?: string;
}

/**
 * `rel` normalized as a root-relative path ("" for the root itself), or an
 * error when it leaves the root: absolute, or `..` past it. Every
 * caller-supplied path goes through here before it touches the disk.
 */
export function insideRoot(rel: string): string {
  const normalized = path.normalize(rel);
  if (
    path.isAbsolute(normalized) ||
    normalized === ".." ||
    normalized.startsWith(`..${path.sep}`)
  ) {
    throw new Error(`Outside the vault: ${rel}`);
  }
  return normalized === "." ? "" : normalized.replace(/[\\/]+$/, "");
}

/**
 * Where a note may be written: inside the root and not ignored, so napkin
 * never writes a note it would not list, or into .napkin/.
 */
export function notePath(vault: VaultInfo, rel: string): string {
  const inside = insideRoot(rel);
  if (ignoreFilter(vault)(inside, false)) {
    throw new Error(`Ignored by the vault: ${rel}`);
  }
  return inside;
}

/**
 * Every entry under `folder` (or the root) that the vault's ignore filter
 * keeps, as root-relative paths; ignored directories are not entered.
 */
function walk(
  vault: VaultInfo,
  folder: string | undefined,
  visit: (rel: string, entry: fs.Dirent) => void,
): void {
  const ignored = ignoreFilter(vault);
  const base = folder ? insideRoot(folder) : "";
  if (base && ignored(base, true)) return;
  const start = path.join(vault.root, base);
  if (!fs.existsSync(start)) return;

  const descend = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(vault.root, full);
      if (ignored(rel, entry.isDirectory())) continue;
      visit(rel, entry);
      if (entry.isDirectory()) descend(full);
    }
  };
  descend(start);
}

/** The vault's files under `opts.folder`, optionally of one extension, sorted. */
export function listFiles(vault: VaultInfo, opts?: ListFilesOptions): string[] {
  const results: string[] = [];
  walk(vault, opts?.folder, (rel, entry) => {
    if (!entry.isFile()) return;
    if (opts?.ext && path.extname(entry.name).slice(1) !== opts.ext) return;
    results.push(rel);
  });
  return results.sort();
}

/** The vault's folders under `parentFolder`, sorted. */
export function listFolders(vault: VaultInfo, parentFolder?: string): string[] {
  const results: string[] = [];
  walk(vault, parentFolder, (rel, entry) => {
    if (entry.isDirectory()) results.push(rel);
  });
  return results.sort();
}

/** The total size in bytes of `files`, root-relative paths in the vault. */
export function totalSize(vault: VaultInfo, files: string[]): number {
  let size = 0;
  for (const f of files) size += fs.statSync(path.join(vault.root, f)).size;
  return size;
}

/**
 * Find all .md files matching a wikilink-style name or exact path.
 */
function findMatches(vault: VaultInfo, fileRef: string): string[] {
  // Exact path
  if (fileRef.includes("/") || fileRef.endsWith(".md")) {
    const ref = insideRoot(fileRef.endsWith(".md") ? fileRef : `${fileRef}.md`);
    const exists = fs.existsSync(path.join(vault.root, ref));
    return exists && !ignoreFilter(vault)(ref, false) ? [ref] : [];
  }

  // Wikilink-style: search by basename
  const target = fileRef.toLowerCase();
  const allFiles = listFiles(vault, { ext: "md" });
  return allFiles.filter(
    (file) => path.basename(file, ".md").toLowerCase() === target,
  );
}

/**
 * Resolve a file reference (wikilink-style name or exact path) to a relative path in the vault.
 * Throws on ambiguous matches so the user can disambiguate.
 */
export function resolveFile(vault: VaultInfo, fileRef: string): string | null {
  const matches = findMatches(vault, fileRef);
  if (matches.length > 1) {
    throw new Error(
      `Ambiguous file reference "${fileRef}" matches ${matches.length} files: ${matches.join(", ")}. Use the full path to disambiguate.`,
    );
  }
  return matches[0] ?? null;
}

/**
 * `fileRef` resolved like resolveFile, or a "File not found: <ref>" error —
 * the message the CLI turns into suggestions and EXIT_NOT_FOUND.
 */
export function requireFile(vault: VaultInfo, fileRef: string): string {
  const resolved = resolveFile(vault, fileRef);
  if (!resolved) throw new Error(`File not found: ${fileRef}`);
  return resolved;
}

/** The notes a command covers: the one `fileFilter` names, or every note. */
export function selectNotes(vault: VaultInfo, fileFilter?: string): string[] {
  if (!fileFilter) return listFiles(vault, { ext: "md" });
  const resolved = resolveFile(vault, fileFilter);
  return resolved ? [resolved] : [];
}

/**
 * Batch link resolution over a known file list: an exact path, or a
 * basename match with the shallowest path winning (alphabetical among equal
 * depths), so an ambiguous link resolves instead of failing. Use this when
 * resolving many links against the same list of files.
 */
export function buildLinkResolver(
  files: string[],
): (fileRef: string) => string | null {
  const fileSet = new Set(files);
  const byBasename = new Map<string, string>();
  // Sorted so equal-depth ambiguity resolves to the alphabetically first path.
  for (const file of [...files].sort()) {
    const key = path.basename(file, ".md").toLowerCase();
    const existing = byBasename.get(key);
    if (!existing || file.split("/").length < existing.split("/").length) {
      byBasename.set(key, file);
    }
  }
  return (fileRef: string) => {
    if (fileRef.includes("/") || fileRef.endsWith(".md")) {
      const ref = fileRef.endsWith(".md") ? fileRef : `${fileRef}.md`;
      return fileSet.has(ref) ? ref : null;
    }
    return byBasename.get(fileRef.toLowerCase()) ?? null;
  };
}

/**
 * Suggest similar filenames when a file isn't found.
 * Returns up to 3 suggestions sorted by similarity.
 */
export function suggestFile(vault: VaultInfo, fileRef: string): string[] {
  const target = fileRef.toLowerCase();
  const allFiles = listFiles(vault, { ext: "md" });
  const scored = allFiles
    .map((f) => {
      const basename = path.basename(f, ".md").toLowerCase();
      // Simple substring match scoring
      let score = 0;
      if (basename.includes(target) || target.includes(basename)) score += 3;
      // Shared prefix
      let prefix = 0;
      while (
        prefix < basename.length &&
        prefix < target.length &&
        basename[prefix] === target[prefix]
      )
        prefix++;
      score += prefix;
      return { file: f, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return scored.map((s) => s.file);
}

/**
 * Get file info for a resolved file path.
 */
export function getFileInfo(vault: VaultInfo, relativePath: string): FileInfo {
  const fullPath = path.join(vault.root, relativePath);
  const stat = fs.statSync(fullPath);
  const ext = path.extname(relativePath);
  return {
    path: relativePath,
    name: path.basename(relativePath, ext),
    extension: ext.slice(1),
    size: stat.size,
    created: stat.birthtimeMs,
    modified: stat.mtimeMs,
  };
}
