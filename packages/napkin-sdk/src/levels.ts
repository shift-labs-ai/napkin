import type { Note, Ref, Snapshot } from "./types.js";

/** Level 1: what the source is and how to use it. */
export function about(snapshot: Snapshot): string | undefined {
  return snapshot.about;
}

/** Level 4: the note behind a ref. Throws when the snapshot has no such note. */
export function read(snapshot: Snapshot, ref: Ref): Note {
  const note = snapshot.notes.find((n) => n.ref === ref);
  if (!note) throw new Error(`Note not found: ${ref}`);
  return note;
}
