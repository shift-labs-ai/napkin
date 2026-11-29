import type { Heading, Snapshot } from "@shiftlabs/napkin-engine";
import { type AliasEntry, collectAliases } from "./core/aliases.js";
import { getConfigValue, setConfigValue } from "./core/config.js";
import {
  appendFile,
  type CreateOptions,
  type CreateResult,
  createFile,
  type DeleteResult,
  deleteFile,
  type MoveResult,
  moveFile,
  prependFile,
  type ReadResult,
  readFile,
  renameFile,
} from "./core/crud.js";
import {
  type FileInfo,
  type FolderInfo,
  getFileInfoResolved,
  getFileList,
  getFolderInfo,
  getFolderList,
} from "./core/files.js";
import {
  type AddTemplateResult,
  addTemplate,
  getInitTemplates,
  type ScaffoldResult,
  scaffoldVault,
  type TemplateInfo,
} from "./core/init.js";
import {
  getBacklinks,
  getDeadends,
  getOrphans,
  getOutgoingLinks,
  getUnresolvedLinks,
} from "./core/links.js";
import { getOutline } from "./core/outline.js";
import {
  getOverview,
  type OverviewOptions,
  type VaultOverview,
} from "./core/overview.js";
import {
  collectProperties,
  readProperty,
  removeProperty,
  setProperty,
} from "./core/properties.js";
import {
  type SearchOptions,
  type SearchResult,
  searchVault,
} from "./core/search.js";
import { collectTags, getTagInfo, type TagInfo } from "./core/tags.js";
import {
  insertTemplate,
  listTemplates,
  readTemplate,
} from "./core/templates.js";
import { getVaultMetadata, type VaultMetadata } from "./core/vault.js";
import { getWordCount, type WordCount } from "./core/wordcount.js";
import { registerTemplate } from "./templates/index.js";
import type { VaultTemplate } from "./templates/types.js";
import {
  effectiveConfig,
  freezeConfig,
  type NapkinConfig,
} from "./utils/config.js";
import { FileSource } from "./utils/file-source.js";
import { openVault, type VaultInfo } from "./utils/vault.js";

export interface NapkinOptions {
  /**
   * Configuration supplied in code. When given it is the whole
   * configuration for this instance, and .napkin/config.json is never read
   * on any of its code paths. Per-call options still win per field, falling
   * back to this instead of the file.
   *
   * The object is copied and frozen, so neither later edits to the caller's
   * object nor edits to the vault file change what this instance does.
   */
  config?: NapkinConfig;
}

export class Napkin {
  readonly vault: VaultInfo;

  /**
   * The vault rooted at `root`, taken as given: every note lives under it,
   * and `<root>/.napkin/` holds config and caches (created on first use).
   */
  constructor(root: string, options?: NapkinOptions) {
    this.vault = openVault(
      root,
      options?.config ? freezeConfig(options.config) : undefined,
    );
  }

  // ── Vault ───────────────────────────────────────────────────────

  info(): VaultMetadata {
    return getVaultMetadata(this.vault);
  }

  overview(opts?: OverviewOptions): VaultOverview {
    return getOverview(this.vault, opts);
  }

  /**
   * The vault as a progressive-disclosure snapshot, for building on
   * @shiftlabs/napkin-engine directly.
   */
  snapshot(): Snapshot {
    return new FileSource(this.vault).snapshot();
  }

  // ── Search ──────────────────────────────────────────────────────

  search(query: string, opts?: SearchOptions): SearchResult[] {
    return searchVault(this.vault, query, opts);
  }

  // ── CRUD ────────────────────────────────────────────────────────

  read(file: string): ReadResult {
    return readFile(this.vault, file);
  }

  create(opts: CreateOptions): CreateResult {
    return createFile(this.vault, opts);
  }

  append(file: string, content: string, inline?: boolean): string {
    return appendFile(this.vault, file, content, inline);
  }

  prepend(file: string, content: string, inline?: boolean): string {
    return prependFile(this.vault, file, content, inline);
  }

  move(file: string, destination: string): MoveResult {
    return moveFile(this.vault, file, destination);
  }

  rename(file: string, newName: string): MoveResult {
    return renameFile(this.vault, file, newName);
  }

  delete(file: string, permanent?: boolean): DeleteResult {
    return deleteFile(this.vault, file, permanent);
  }

  // ── Files ───────────────────────────────────────────────────────

  fileInfo(file: string): FileInfo {
    return getFileInfoResolved(this.vault, file);
  }

  fileList(opts?: { folder?: string; ext?: string }): string[] {
    return getFileList(this.vault, opts);
  }

  folders(parentFolder?: string): string[] {
    return getFolderList(this.vault, parentFolder);
  }

  folderInfo(folderPath: string): FolderInfo {
    return getFolderInfo(this.vault, folderPath);
  }

  outline(file: string): Heading[] {
    return getOutline(this.vault, file);
  }

  wordcount(file: string): WordCount {
    return getWordCount(this.vault, file);
  }

  // ── Tags ────────────────────────────────────────────────────────

  tags(fileFilter?: string): {
    tagCounts: Map<string, number>;
    tagFiles: Map<string, string[]>;
  } {
    return collectTags(this.vault, fileFilter);
  }

  tagInfo(tagName: string): TagInfo {
    return getTagInfo(this.vault, tagName);
  }

  // ── Aliases ─────────────────────────────────────────────────────

  aliases(fileFilter?: string): AliasEntry[] {
    return collectAliases(this.vault, fileFilter);
  }

  // ── Properties ──────────────────────────────────────────────────

  properties(fileFilter?: string): Map<string, number> {
    return collectProperties(this.vault, fileFilter);
  }

  propertyGet(
    file: string,
    name: string,
  ): { property: string; value: unknown } {
    return readProperty(this.vault, file, name);
  }

  propertySet(
    file: string,
    name: string,
    value: string,
  ): { path: string; property: string; value: unknown } {
    return setProperty(this.vault, file, name, value);
  }

  propertyRemove(
    file: string,
    name: string,
  ): { path: string; removed: string } {
    return removeProperty(this.vault, file, name);
  }

  // ── Links ───────────────────────────────────────────────────────

  linksOut(file: string): string[] {
    return getOutgoingLinks(this.vault, file);
  }

  linksBack(file: string): string[] {
    return getBacklinks(this.vault, file);
  }

  linksUnresolved(): [string, string[]][] {
    return getUnresolvedLinks(this.vault);
  }

  orphans(): string[] {
    return getOrphans(this.vault);
  }

  deadends(): string[] {
    return getDeadends(this.vault);
  }

  // ── Templates ───────────────────────────────────────────────────

  templates(): string[] {
    return listTemplates(this.vault);
  }

  templateRead(
    name: string,
    opts?: { resolve?: boolean; title?: string },
  ): { template: string; content: string } {
    return readTemplate(this.vault, name, opts);
  }

  templateInsert(
    templateName: string,
    file: string,
  ): { file: string; template: string; inserted: boolean } {
    return insertTemplate(this.vault, templateName, file);
  }

  // ── Config ──────────────────────────────────────────────────────

  config(): NapkinConfig {
    return effectiveConfig(this.vault);
  }

  configGet(key: string): unknown {
    return getConfigValue(this.vault, key);
  }

  configSet(
    key: string,
    value: string,
  ): { config: NapkinConfig; parsed: unknown } {
    return setConfigValue(this.vault, key, value);
  }

  // ── Init (static) ──────────────────────────────────────────────

  static scaffold(root: string, opts?: { template?: string }): ScaffoldResult {
    return scaffoldVault(root, opts?.template);
  }

  static vaultTemplates(): TemplateInfo[] {
    return getInitTemplates();
  }

  static registerTemplate(template: VaultTemplate): void {
    registerTemplate(template);
  }

  static addTemplate(root: string, template: string): AddTemplateResult {
    return addTemplate(root, template);
  }
}
