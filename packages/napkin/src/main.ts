#!/usr/bin/env node

import { Command } from "commander";
// A static JSON import bundles into compiled binaries (`build:bun`), where
// a runtime require("../package.json") cannot resolve.
import packageJson from "../package.json" with { type: "json" };
import { aliases } from "./commands/aliases.js";
import { configGet, configSet, configShow } from "./commands/config.js";
import {
  append,
  create,
  del,
  move,
  prepend,
  read,
  rename,
} from "./commands/crud.js";
import { file, files, folder, folders } from "./commands/files.js";
import { init, initTemplates } from "./commands/init.js";
import {
  backlinks,
  deadends,
  links,
  orphans,
  unresolvedLinks,
} from "./commands/links.js";
import { outline } from "./commands/outline.js";
import { overview } from "./commands/overview.js";
import {
  properties,
  propertyRead,
  propertyRemove,
  propertySet,
} from "./commands/properties.js";
import { search } from "./commands/search.js";
import { tag, tags } from "./commands/tags.js";
import {
  templateInsert,
  templateRead,
  templates,
} from "./commands/templates.js";
import { update } from "./commands/update.js";
import { vault } from "./commands/vault.js";
import { wordcount } from "./commands/wordcount.js";
import { EXIT_ERROR, EXIT_SUCCESS } from "./utils/exit-codes.js";

const { version } = packageJson;

const program = new Command();

program
  .name("napkin")
  .description(
    "🧻 Knowledge system for AI agents. Local-first, file-based, progressively disclosed.",
  )
  .version(`napkin ${version}`, "-v, --version")
  .option("--json", "Output as JSON")
  .option("-q, --quiet", "Suppress output")
  .option(
    "--vault <path>",
    "Vault root (default: nearest directory with .napkin/, else cwd)",
  )
  .option("--copy", "Copy output to clipboard")
  .showSuggestionAfterError(true)
  .helpCommand(false)
  .addHelpText("before", () => {
    showHelp();
    process.exit(EXIT_SUCCESS);
  });

function showHelp() {
  console.log(`Usage: napkin [options] [command]

🧻 Knowledge system for AI agents. Local-first, file-based, progressively disclosed.

Examples:
  $ napkin init --template coding    Create a vault with coding structure
  $ napkin overview                  See what's in the vault
  $ napkin search "auth"             Find content about auth
  $ napkin read "Architecture"       Read a specific file
  $ napkin update                    Update the napkin CLI

Workflow: init → overview → search → read

Getting started:
  init                 Initialize a new vault (--template, --list)
  overview             Vault map with search-validated keywords per folder
  vault                Show vault info (path, file count, size)
  config               Vault configuration (show, get, set)
  update               Update the napkin CLI via npm

Reading:
  read <file>          Read a file
  search <query>       Search vault (BM25 + backlinks + recency)

Writing:
  create <name>        Create a new file (--template, --content)
  append <file>        Append content to a file
  prepend <file>       Prepend content after frontmatter
  move <file> <to>     Move a file
  rename <file> <name> Rename a file
  delete <file>        Delete a file

Subcommands:
  file                 Files, folders, outline, wordcount
  tag                  Tags and aliases
  property             Frontmatter properties (list, set, remove, read)
  link                 Links (out, back, unresolved, orphans, deadends)
  template             Note templates (list, read, insert)

Options:
  --json               Output as JSON
  -q, --quiet          Suppress output
  --vault <path>       Vault root (default: nearest .napkin/ up from cwd)
  --copy               Copy output to clipboard
  -v, --version        Show version
  -h, --help           Show this help

All commands support --json for structured output.
More help: napkin <command> --help
Docs: https://github.com/shift-labs-ai/napkin`);
}

// ── Getting started ─────────────────────────────────────────────────

program
  .command("init")
  .description("Initialize a new vault")
  .option(
    "--path <path>",
    "Directory to initialize (default: --vault, else cwd)",
  )
  .option("--template <name>", "Scaffold with template (see init --list)")
  .option("--list", "List available vault templates")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    if (root.list) {
      await initTemplates(root);
    } else {
      await init(root);
    }
  });

program
  .command("overview")
  .description("Vault about and map with keywords (Levels 1 and 2)")
  .option("--depth <n>", "Max folder depth")
  .option("--keywords <n>", "Max keywords per folder (0 = quality-governed)")
  .option("--no-collapse", "Do not roll up homogeneous sibling folders")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await overview(root);
  });

program
  .command("vault")
  .description("Show vault info (path, file count, size)")
  .action(async (_opts, cmd) => {
    const root = cmd.optsWithGlobals();
    await vault(root);
  });

program
  .command("update")
  .description("Update the napkin CLI")
  .action(async (_opts, cmd) => {
    const root = cmd.optsWithGlobals();
    await update(root);
  });

// ── Reading ─────────────────────────────────────────────────────────

program
  .command("read <file>")
  .description("Read a file")
  .action(async (fileRef, _opts, cmd) => {
    const root = cmd.optsWithGlobals();
    await read(fileRef, root);
  });

program
  .command("search [query...]")
  .description("Search vault (ranked by BM25 + backlinks + recency)")
  .option("--query <text>", "Search query")
  .option("--path <folder>", "Limit to folder")
  .option("--limit <n>", "Max results (default: 30)")
  .option("--total", "Return match count")
  .option("--snippet-lines <n>", "Context lines around matches (default: 0)")
  .option("--no-snippets", "Return files only, no snippets")
  .option("--score", "Include relevance score in output")
  .action(async (queryWords, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    if (queryWords.length && !root.query) {
      root.query = queryWords.join(" ");
    }
    await search(root);
  });

// ── Writing ─────────────────────────────────────────────────────────

program
  .command("create [name] [content]")
  .description("Create a new file")
  .option("--name <name>", "File name (alternative to positional)")
  .option("--path <path>", "File path from vault root")
  .option("--content <text>", "Initial content (alternative to positional)")
  .option("--template <name>", "Template to use")
  .option("--overwrite", "Overwrite if file exists")
  .action(async (name, content, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.name = root.name || name;
    root.content = root.content || content;
    await create(root);
  });

program
  .command("append [file] [content]")
  .description("Append content to a file")
  .option("--file <name>", "Target file (alternative to positional)")
  .option("--content <text>", "Content to append (alternative to positional)")
  .option("--inline", "Append without newline")
  .action(async (file, content, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    root.content = root.content || content;
    await append(root);
  });

program
  .command("prepend [file] [content]")
  .description("Prepend content after frontmatter")
  .option("--file <name>", "Target file (alternative to positional)")
  .option("--content <text>", "Content to prepend (alternative to positional)")
  .option("--inline", "Prepend without newline")
  .action(async (file, content, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    root.content = root.content || content;
    await prepend(root);
  });

program
  .command("move [file] [to]")
  .description("Move a file")
  .option("--file <name>", "File to move (alternative to positional)")
  .option(
    "--to <path>",
    "Destination folder or path (alternative to positional)",
  )
  .action(async (file, to, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    root.to = root.to || to;
    await move(root);
  });

program
  .command("rename [file] [name]")
  .description("Rename a file")
  .option("--file <name>", "File to rename (alternative to positional)")
  .option("--name <name>", "New file name (alternative to positional)")
  .action(async (file, name, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    root.name = root.name || name;
    await rename(root);
  });

program
  .command("delete [file]")
  .description("Delete a file")
  .option("--file <name>", "File to delete (alternative to positional)")
  .option("--permanent", "Skip trash, delete permanently")
  .action(async (file, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    await del(root);
  });

// ── file ────────────────────────────────────────────────────────────

const fileCmd = program
  .command("file")
  .description("Files, folders, and metadata");

fileCmd
  .command("info [name]")
  .description("Show file info")
  .action(async (name, _opts, cmd) => {
    const root = cmd.optsWithGlobals();
    await file(name, root);
  });

fileCmd
  .command("list")
  .description("List files in vault")
  .option("--folder <path>", "Filter by folder")
  .option("--ext <extension>", "Filter by extension")
  .option("--total", "Return file count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await files(root);
  });

fileCmd
  .command("folder <path>")
  .description("Show folder info")
  .option("--info <type>", "Return specific info: files, folders, or size")
  .action(async (folderPath, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await folder(folderPath, root);
  });

fileCmd
  .command("folders")
  .description("List folders")
  .option("--folder <path>", "Filter by parent folder")
  .option("--total", "Return folder count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await folders(root);
  });

fileCmd
  .command("outline [file]")
  .description("Show headings for a file")
  .option("--file <name>", "File name (alternative to positional)")
  .option("--format <type>", "Output format: tree, md, json")
  .option("--total", "Return heading count")
  .action(async (file, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    await outline(root);
  });

fileCmd
  .command("wordcount [file]")
  .description("Count words and characters")
  .option("--file <name>", "File name (alternative to positional)")
  .option("--words", "Return word count only")
  .option("--characters", "Return character count only")
  .action(async (file, opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    root.file = root.file || file;
    await wordcount(root);
  });

// ── tag ─────────────────────────────────────────────────────────────

const tagCmd = program.command("tag").description("Tags and aliases");

tagCmd
  .command("list")
  .description("List tags in vault")
  .option("--file <name>", "Filter by file")
  .option("--counts", "Include tag counts")
  .option("--total", "Return tag count")
  .option("--sort <by>", "Sort by: name (default) or count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await tags(root);
  });

tagCmd
  .command("info")
  .description("Get tag info")
  .option("--name <tag>", "Tag name")
  .option("--verbose", "Include file list")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await tag(root);
  });

tagCmd
  .command("aliases")
  .description("List aliases in vault")
  .option("--file <name>", "Filter by file")
  .option("--total", "Return alias count")
  .option("--verbose", "Include file paths")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await aliases(root);
  });

// ── property ────────────────────────────────────────────────────────

const propCmd = program
  .command("property")
  .description("Frontmatter properties");

propCmd
  .command("list")
  .description("List properties in vault")
  .option("--file <name>", "Filter by file")
  .option("--counts", "Include counts")
  .option("--total", "Return property count")
  .option("--sort <by>", "Sort by: name (default) or count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await properties(root);
  });

propCmd
  .command("set")
  .description("Set a property on a file")
  .option("--name <name>", "Property name")
  .option("--value <value>", "Property value")
  .option("--file <name>", "Target file")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await propertySet(root);
  });

propCmd
  .command("remove")
  .description("Remove a property from a file")
  .option("--name <name>", "Property name")
  .option("--file <name>", "Target file")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await propertyRemove(root);
  });

propCmd
  .command("read")
  .description("Read a property value")
  .option("--name <name>", "Property name")
  .option("--file <name>", "Target file")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await propertyRead(root);
  });

// ── link ────────────────────────────────────────────────────────────

const linkCmd = program.command("link").description("Links analysis");

linkCmd
  .command("out")
  .description("List outgoing links from a file")
  .option("--file <name>", "Source file")
  .option("--total", "Return link count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await links(root);
  });

linkCmd
  .command("back")
  .description("List backlinks to a file")
  .option("--file <name>", "Target file")
  .option("--counts", "Include link counts")
  .option("--total", "Return backlink count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await backlinks(root);
  });

linkCmd
  .command("unresolved")
  .description("List unresolved links in vault")
  .option("--total", "Return count")
  .option("--counts", "Include link counts")
  .option("--verbose", "Include source files")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await unresolvedLinks(root);
  });

linkCmd
  .command("orphans")
  .description("Files with no incoming links")
  .option("--total", "Return count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await orphans(root);
  });

linkCmd
  .command("deadends")
  .description("Files with no outgoing links")
  .option("--total", "Return count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await deadends(root);
  });

// ── template ────────────────────────────────────────────────────────

const tmplCmd = program.command("template").description("Note templates");

tmplCmd
  .command("list")
  .description("List note templates")
  .option("--total", "Return template count")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await templates(root);
  });

tmplCmd
  .command("read")
  .description("Read template content")
  .option("--name <name>", "Template name")
  .option("--resolve", "Resolve template variables")
  .option("--title <title>", "Title for variable resolution")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await templateRead(root);
  });

tmplCmd
  .command("insert")
  .description("Insert template into a file")
  .option("--name <name>", "Template name")
  .option("--file <name>", "Target file")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await templateInsert(root);
  });

// ── config ──────────────────────────────────────────────────────────

const configCmd = program.command("config").description("Vault configuration");

configCmd
  .command("show")
  .description("Show current config")
  .action(async (_opts, cmd) => {
    const root = cmd.optsWithGlobals();
    await configShow(root);
  });

configCmd
  .command("get")
  .description("Get a config value")
  .option("--key <path>", "Config key (dot notation, e.g. search.limit)")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await configGet(root);
  });

configCmd
  .command("set")
  .description("Set a config value")
  .option("--key <path>", "Config key (dot notation, e.g. search.limit)")
  .option("--value <value>", "Value to set (JSON or string)")
  .action(async (opts, cmd) => {
    const root = { ...cmd.optsWithGlobals(), ...opts };
    await configSet(root);
  });

// ── copy support ────────────────────────────────────────────────────

const origWrite = process.stdout.write.bind(process.stdout);
let capturedOutput = "";

program.hook("preAction", () => {
  const opts = program.opts();
  if (opts.copy) {
    process.stdout.write = (chunk: string | Uint8Array, ...args: unknown[]) => {
      capturedOutput += chunk.toString();
      return origWrite(
        chunk,
        ...(args as [
          BufferEncoding?,
          ((err?: Error | null | undefined) => void)?,
        ]),
      );
    };
  }
});

program
  .parseAsync(process.argv)
  .then(async () => {
    const opts = program.opts();
    if (opts.copy && capturedOutput.trim()) {
      const { exec } = await import("node:child_process");
      const proc = exec("pbcopy");
      proc.stdin?.write(capturedOutput);
      proc.stdin?.end();
    }
  })
  .catch((err) => {
    console.error("Fatal error:", err.message);
    process.exit(EXIT_ERROR);
  });
