// Re-export all types consumers might need

export type { Heading } from "@shiftlabs/napkin-engine";
export type { AliasEntry } from "./core/aliases.js";
export type {
  CreateOptions,
  CreateResult,
  DeleteResult,
  MoveResult,
  ReadResult,
} from "./core/crud.js";
export type { FileInfo, FolderInfo } from "./core/files.js";
export type {
  AddTemplateResult,
  ScaffoldResult,
  TemplateInfo,
} from "./core/init.js";
export type {
  OverviewFolder,
  OverviewOptions,
  VaultOverview,
} from "./core/overview.js";
export type { SearchOptions, SearchResult } from "./core/search.js";
export type { TagInfo } from "./core/tags.js";
export type { VaultMetadata } from "./core/vault.js";
export type { WordCount } from "./core/wordcount.js";
export type { NapkinOptions } from "./napkin.js";
export { Napkin } from "./napkin.js";
export type { VaultTemplate } from "./templates/types.js";
export type { NapkinConfig } from "./utils/config.js";
export { DEFAULT_CONFIG } from "./utils/config.js";
export { FileSource } from "./utils/file-source.js";
export { DEFAULT_IGNORE } from "./utils/ignore.js";
export type { VaultInfo } from "./utils/vault.js";
