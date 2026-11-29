import type { Group, Note, Snapshot, Source } from "./types.js";

export interface MemorySourceInput {
  about?: string;
  groups?: Group[];
  notes: Note[];
}

/** FNV-1a over the snapshot's content: equal inputs, equal revisions. */
function revisionOf(input: MemorySourceInput): string {
  let hash = 0x811c9dc5;
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
  };
  feed(input.about ?? "");
  for (const g of input.groups ?? []) feed(`\0g${g.path}\0${g.about ?? ""}`);
  for (const n of input.notes) {
    feed(
      `\0n${n.ref}\0${n.group}\0${n.title}\0${n.role ?? ""}\0${n.modified ?? ""}`,
    );
    feed(n.text);
    feed((n.links ?? []).join("\0"));
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * A source held in memory: the notes, groups and about it is given, no disk
 * involved. Groups default to one per distinct note group, without abouts.
 */
export function memorySource(input: MemorySourceInput): Source {
  const groups =
    input.groups ??
    [...new Set(input.notes.map((n) => n.group))].map((path) => ({ path }));
  const snapshot: Snapshot = {
    revision: revisionOf(input),
    ...(input.about !== undefined ? { about: input.about } : {}),
    groups,
    notes: input.notes,
  };
  return { snapshot: () => snapshot };
}
