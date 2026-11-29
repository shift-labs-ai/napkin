import { listFiles, listFolders, totalSize } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export interface VaultMetadata {
  name: string;
  path: string;
  files: number;
  folders: number;
  size: number;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getVaultMetadata(v: VaultInfo): VaultMetadata {
  const files = listFiles(v);
  return {
    name: v.name,
    path: v.root,
    files: files.length,
    folders: listFolders(v).length,
    size: totalSize(v, files),
  };
}
