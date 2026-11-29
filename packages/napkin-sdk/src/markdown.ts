export interface Heading {
  level: number;
  text: string;
  line: number;
}

export interface LinkInfo {
  outgoing: string[];
  wikilinks: string[];
}

/**
 * Extract headings from markdown content.
 */
export function extractHeadings(content: string): Heading[] {
  const headings: Heading[] = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
        line: i + 1,
      });
    }
  }
  return headings;
}

/**
 * Extract inline #tags from markdown content. Frontmatter `tags` are the
 * caller's to merge: they are properties, read with parseFrontmatter.
 */
export function extractTags(content: string): string[] {
  const tags = new Set<string>();
  // #tag at the start or after whitespace, so `a#b` and URL fragments are not tags
  const tagRegex = /(?:^|\s)#([a-zA-Z][\w/-]*)/g;
  for (
    let match = tagRegex.exec(content);
    match !== null;
    match = tagRegex.exec(content)
  ) {
    tags.add(match[1]);
  }
  return [...tags].sort();
}

/** A URI scheme prefix (`https:`, `mailto:`, `obsidian:`): an external link. */
const URI_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

/** `url` percent-decoded, or as written when its escapes are malformed. */
function decodeLink(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

/**
 * Extract links from markdown content.
 */
export function extractLinks(content: string): LinkInfo {
  const wikilinks: string[] = [];
  const outgoing: string[] = [];

  // Wikilinks: [[target]] or [[target|alias]]
  const wikiRegex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  for (
    let match = wikiRegex.exec(content);
    match !== null;
    match = wikiRegex.exec(content)
  ) {
    const target = match[1].trim();
    // Strip heading/block refs
    const clean = target.split("#")[0].trim();
    if (clean) {
      wikilinks.push(clean);
      outgoing.push(clean);
    }
  }

  // Markdown links: [text](url)
  const mdRegex = /\[([^\]]*)\]\(([^)]+)\)/g;
  for (
    let match = mdRegex.exec(content);
    match !== null;
    match = mdRegex.exec(content)
  ) {
    const url = match[2].trim();
    if (!URI_SCHEME_RE.test(url)) {
      const clean = decodeLink(url.split("#")[0].trim());
      if (clean) outgoing.push(clean);
    }
  }

  return { outgoing, wikilinks };
}
