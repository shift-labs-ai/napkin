import { FerroSearch } from "@shift-labs/ferrosearch";
import { type Note, type Ref, ROOT_GROUP, type Snapshot } from "./types.js";

export interface Snippet {
  line: number;
  text: string;
}

/** One Level-3 result: a note that matches, and why it ranks where it does. */
export interface Hit {
  ref: Ref;
  title: string;
  /** Composite relevance: BM25 + log₂(1+backlinks) + recency, rounded to 0.1. */
  score: number;
  /** Notes linking here. */
  links: number;
  modified?: number;
  snippets: Snippet[];
}

export interface SearchOptions {
  limit?: number;
  /** Context lines around each matching line; 0 = the matching lines only. */
  snippetLines?: number;
  /** false returns hits without snippets. */
  snippets?: boolean;
}

export const SEARCH_DEFAULTS = { limit: 30, snippetLines: 0 } as const;

/** A ranked note, before it is cut down to a Hit. */
export interface RankedNote {
  note: Note;
  score: number;
  links: number;
}

/** What a SearchIndex needs to come back without re-indexing. */
export interface SerializedIndex {
  /** The index in MiniSearch version-2 JSON. */
  index: string;
  /** Indexed refs, in document-id order. */
  refs: Ref[];
}

export interface SearchIndex {
  rank(query: string): RankedNote[];
  serialize(): SerializedIndex;
}

export interface IndexOptions {
  /** Index only this group and its descendants. */
  group?: string;
  /**
   * A previously serialized index. Used only when it covers exactly the
   * notes being indexed, otherwise the index is rebuilt.
   */
  from?: SerializedIndex;
}

/** The shape of one search hit; ferrosearch types results as `unknown`. */
interface IndexHit {
  id: number;
  score: number;
}

// Shared by indexing and loading: loadJson requires the exact options the
// index was serialized with, so there must be a single definition. The
// field names are part of the serialized format.
const INDEX_OPTIONS = {
  fields: ["basename", "content"],
  storeFields: ["file"],
  searchOptions: {
    boost: { basename: 2 },
    fuzzy: 0.2,
    prefix: true,
  },
};

/** Whether `note` sits in `group` or below it; no group means everywhere. */
export function inGroup(note: Note, group: string | undefined): boolean {
  if (group === undefined || group === ROOT_GROUP) return true;
  return note.group === group || note.group.startsWith(`${group}/`);
}

/** Inbound link counts over the whole snapshot, whatever the index scope. */
export function backlinkCounts(snapshot: Snapshot): Map<Ref, number> {
  const counts = new Map<Ref, number>();
  for (const note of snapshot.notes) {
    for (const target of note.links ?? []) {
      counts.set(target, (counts.get(target) || 0) + 1);
    }
  }
  return counts;
}

/** Documents in serialized order, when the serialized index covers exactly `notes`. */
function docsInOrder(notes: Note[], refs: Ref[]): Note[] | undefined {
  if (notes.length !== refs.length) return undefined;
  const byRef = new Map(notes.map((n) => [n.ref, n]));
  const docs: Note[] = [];
  for (const ref of refs) {
    const note = byRef.get(ref);
    if (!note) return undefined;
    docs.push(note);
  }
  return docs;
}

/**
 * The ranked search corpus behind every relevance judgement. The map's
 * keyword probes and Level-3 search share it, so their notion of "what this
 * query returns" can never disagree.
 */
export function createSearchIndex(
  snapshot: Snapshot,
  opts?: IndexOptions,
): SearchIndex {
  const notes = snapshot.notes.filter((n) => inGroup(n, opts?.group));
  const restored = opts?.from && docsInOrder(notes, opts.from.refs);

  let index: FerroSearch;
  let docs: Note[];
  if (restored && opts?.from) {
    index = FerroSearch.loadJson(opts.from.index, INDEX_OPTIONS);
    docs = restored;
  } else {
    docs = notes;
    index = new FerroSearch(INDEX_OPTIONS);
    index.addAll(
      docs.map((n, id) => ({
        id,
        file: n.ref,
        basename: n.title,
        content: n.text,
      })),
    );
  }

  const links = backlinkCounts(snapshot);
  // A loop, not Math.min(...spread): spreading a vault-sized array
  // overflows the call stack.
  let minMtime = Number.POSITIVE_INFINITY;
  let maxMtime = Number.NEGATIVE_INFINITY;
  for (const d of docs) {
    const m = d.modified ?? 0;
    if (m < minMtime) minMtime = m;
    if (m > maxMtime) maxMtime = m;
  }
  const mtimeRange = maxMtime - minMtime || 1;

  return {
    rank(query: string): RankedNote[] {
      const results = index.search(query) as IndexHit[];
      const scored = results.map((r) => {
        const note = docs[r.id];
        const inbound = links.get(note.ref) || 0;
        const recency = ((note.modified ?? 0) - minMtime) / mtimeRange;
        // Backlinks are log-damped: hub notes in link-dense vaults collect
        // hundreds of inbound links, and a linear boost would swamp BM25
        // relevance for every query (734 links × 0.5 = +367 vs BM25's ~5–30).
        const composite = r.score + Math.log2(1 + inbound) + recency * 1.0;
        return {
          note,
          score: Math.round(composite * 10) / 10,
          links: inbound,
        };
      });
      // Deterministic tie-break: rounded composites tie often, and the
      // native index's internal order differs across platforms — rankings
      // must not.
      scored.sort(
        (a, b) => b.score - a.score || a.note.ref.localeCompare(b.note.ref),
      );
      return scored;
    },
    serialize(): SerializedIndex {
      return {
        // ferrosearch has no toJSON, so JSON.stringify(index) would not
        // work; toJsonString writes the MiniSearch version-2 format in one
        // native pass.
        index: index.toJsonString(),
        refs: docs.map((d) => d.ref),
      };
    },
  };
}

function extractSnippets(
  content: string,
  query: string,
  contextLines: number,
): Snippet[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const lines = content.split("\n");
  const matchedLines = new Set<number>();

  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    if (terms.some((t) => lower.includes(t))) {
      matchedLines.add(i);
    }
  }

  const ranges: [number, number][] = [];
  for (const lineIdx of [...matchedLines].sort((a, b) => a - b)) {
    const start = Math.max(0, lineIdx - contextLines);
    const end = Math.min(lines.length - 1, lineIdx + contextLines);
    if (ranges.length > 0 && start <= ranges[ranges.length - 1][1] + 1) {
      ranges[ranges.length - 1][1] = end;
    } else {
      ranges.push([start, end]);
    }
  }

  const snippets: Snippet[] = [];
  for (const [start, end] of ranges) {
    for (let i = start; i <= end; i++) {
      const line = lines[i];
      if (line.trim() === "") continue;
      snippets.push({ line: i + 1, text: line });
    }
  }

  return snippets;
}

/** Level 3: the notes matching `query`, best first. */
export function search(
  index: SearchIndex,
  query: string,
  opts?: SearchOptions,
): Hit[] {
  const limit = opts?.limit ?? SEARCH_DEFAULTS.limit;
  const contextLines = opts?.snippetLines ?? SEARCH_DEFAULTS.snippetLines;
  return index
    .rank(query)
    .slice(0, limit)
    .map(({ note, score, links }) => ({
      ref: note.ref,
      title: note.title,
      score,
      links,
      ...(note.modified !== undefined ? { modified: note.modified } : {}),
      snippets:
        opts?.snippets === false
          ? []
          : extractSnippets(note.text, query, contextLines),
    }));
}
