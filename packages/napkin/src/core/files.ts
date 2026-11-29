import * as fs from "node:fs";
import * as path from "node:path";
import {
  type FileInfo,
  getFileInfo,
  insideRoot,
  listFiles,
  listFolders,
  requireFile,
  totalSize,
} from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export type { FileInfo };

export interface FolderInfo {
  path: string;
  files: number;
  folders: number;
  size: number;
}

export function getFileInfoResolved(
  vault: VaultInfo,
  fileRef: string,
): FileInfo {
  const resolved = requireFile(vault, fileRef);
  return getFileInfo(vault, resolved);
}

export function getFileList(
  vault: VaultInfo,
  opts?: { folder?: string; ext?: string },
): string[] {
  return listFiles(vault, opts);
}

export function getFolderList(
  vault: VaultInfo,
  parentFolder?: string,
): string[] {
  return listFolders(vault, parentFolder);
}

export function getFolderInfo(
  vault: VaultInfo,
  folderPath: string,
): FolderInfo {
  const fullPath = path.join(vault.root, insideRoot(folderPath));
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isDirectory()) {
    throw new Error(`Folder not found: ${folderPath}`);
  }

  const files = listFiles(vault, { folder: folderPath });
  return {
    path: folderPath,
    files: files.length,
    folders: listFolders(vault, folderPath).length,
    size: totalSize(vault, files),
  };
}
