import matter from "gray-matter";

// Runtime-only API not present in gray-matter's type declarations.
const matterCache = matter as unknown as { clearCache: () => void };

export interface ParsedFrontmatter {
  properties: Record<string, unknown>;
  body: string;
  raw: string;
}

/**
 * Parse YAML frontmatter from markdown content.
 *
 * gray-matter caches the file object keyed by content BEFORE parsing it, so
 * a failed parse leaves a poisoned entry: the next parse of a byte-identical
 * string silently returns the cached, unparsed object (empty data, no error).
 * The cache is evicted when parsing throws, so every parse of malformed
 * content fails deterministically.
 */
export function parseFrontmatter(content: string): ParsedFrontmatter {
  let result: matter.GrayMatterFile<string>;
  try {
    result = matter(content);
  } catch (err) {
    matterCache.clearCache();
    throw err;
  }
  return {
    properties: result.data,
    body: result.content,
    raw: result.matter,
  };
}
