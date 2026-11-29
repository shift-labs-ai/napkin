import * as fs from "node:fs";
import * as path from "node:path";
import {
  type FileInfo,
  getFileInfo,
  listFiles,
  listFolders,
  requireFile,
} from "../utils/files.js";

export type { FileInfo };

export interface FolderInfo {
  path: string;
  files: number;
  folders: number;
  size: number;
}

export function getFileInfoResolved(
  vaultPath: string,
  fileRef: string,
): FileInfo {
  const resolved = requireFile(vaultPath, fileRef);
  return getFileInfo(vaultPath, resolved);
}

export function getFileList(
  vaultPath: string,
  opts?: { folder?: string; ext?: string },
): string[] {
  return listFiles(vaultPath, opts);
}

export function getFolderList(
  vaultPath: string,
  parentFolder?: string,
): string[] {
  return listFolders(vaultPath, parentFolder);
}

export function getFolderInfo(
  vaultPath: string,
  folderPath: string,
): FolderInfo {
  const fullPath = path.join(vaultPath, folderPath);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isDirectory()) {
    throw new Error(`Folder not found: ${folderPath}`);
  }

  const files = listFiles(vaultPath, { folder: folderPath });
  let size = 0;
  for (const f of files) {
    size += fs.statSync(path.join(vaultPath, f)).size;
  }

  return {
    path: folderPath,
    files: files.length,
    folders: listFolders(vaultPath, folderPath).length,
    size,
  };
}
