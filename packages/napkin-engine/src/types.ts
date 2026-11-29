/**
 * The vocabulary of a progressive-disclosure source.
 *
 * A Source hands the engine a Snapshot: the notes, the groups they sit in,
 * and the source's own about. The engine reveals it in four levels —
 * About (L1), Map (L2), Search (L3), Read (L4) — and never asks where the
 * notes came from.
 */

/** A note's identity, unique within a snapshot. Hits return it; read takes it. */
export type Ref = string;

/** Path of the root group. Other group paths are `/`-separated, e.g. `guides/api`. */
export const ROOT_GROUP = "/";

/**
 * What a note is for, when it is more than content. Role notes are
 * searchable like any other, but the map leaves them out: an `about` note
 * already speaks through its group's about, and a `template` is a blank
 * shape, not knowledge.
 */
export type NoteRole = "about" | "template";

export interface Note {
  ref: Ref;
  /** Path of the group the note belongs to (`ROOT_GROUP` at the top). */
  group: string;
  /** The note's name; search boosts it over the body. */
  title: string;
  /** Full markdown text, frontmatter included. */
  text: string;
  role?: NoteRole;
  /**
   * Refs this note links to, once per link occurrence. Feeds the
   * backlink boost in ranking.
   */
  links?: Ref[];
  /** Last modification, epoch milliseconds. Feeds the recency boost. */
  modified?: number;
}

export interface Group {
  path: string;
  /** Markdown describing the group; the map shows its summary. */
  about?: string;
}

export interface Snapshot {
  /** Changes whenever anything in the snapshot changes; keys caches. */
  revision: string;
  /** What this source is and how to use it: Level 1, shown in full. */
  about?: string;
  groups: Group[];
  notes: Note[];
}

export interface Source {
  snapshot(): Snapshot;
}
