import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import matter from "gray-matter";

/**
 * Set a property in frontmatter, creating the --- block if needed.
 */
export function setProperty(
  content: string,
  name: string,
  value: unknown,
): string {
  const { properties, body } = parseFrontmatter(content);
  return matter.stringify(body, { ...properties, [name]: value });
}

/**
 * Remove a property from frontmatter.
 */
export function removeProperty(content: string, name: string): string {
  const { properties, body } = parseFrontmatter(content);
  const data = { ...properties };
  delete data[name];
  // If no properties left, return just the body
  if (Object.keys(data).length === 0) {
    return body.startsWith("\n") ? body.slice(1) : body;
  }
  return matter.stringify(body, data);
}
