import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt("commonmark").enable("table");
type Tokens = ReturnType<typeof markdown.parse>;
type Link = { source: string; line: number; href: string };

function headings(tokens: Tokens) {
  const anchors = new Set<string>();
  for (const [index, token] of tokens.entries()) {
    if (token.type !== "heading_open") continue;
    const label = (tokens[index + 1]?.children ?? [])
      .filter((part) => part.type === "text" || part.type === "code_inline")
      .map((part) => part.content)
      .join("");
    const base = label
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_ -]/gu, "")
      .replaceAll(" ", "-");
    let slug = base;
    let suffix = 0;
    while (anchors.has(slug)) slug = `${base}-${++suffix}`;
    anchors.add(slug);
  }
  return anchors;
}

// Markdown parsers pad short rows and silently drop excess cells.
function width(line: string) {
  const cells = line.trim().split(/(?<!\\)\|/);
  return cells.length - Number(cells[0] === "") - Number(cells.at(-1) === "");
}

function* structure(text: string, tokens: Tokens) {
  if (tokens.filter((t) => t.type === "heading_open" && t.tag === "h1").length !== 1) {
    yield "1: expected one level-one heading";
  }
  const lines = text.split(/\r\n?|\n/);
  for (const token of tokens) {
    if (token.type !== "table_open" || !token.map) continue;
    const [start, end] = token.map;
    const size = width(lines[start] ?? "");
    for (let row = start + 1; row < end; row++) {
      if (width(lines[row] ?? "") !== size) yield `${row + 1}: expected ${size} table cells`;
    }
  }
}

function* references(source: string, tokens: Tokens): Generator<Link> {
  for (const token of tokens) {
    if (token.type !== "inline" || !token.map) continue;
    for (const child of token.children ?? []) {
      if (child.type !== "link_open" && child.type !== "image") continue;
      const href = child.attrGet(child.type === "image" ? "src" : "href");
      if (typeof href === "string") yield { source, line: token.map[0] + 1, href };
    }
  }
}

function fragmentExists(target: string, fragment: string, anchors: Map<string, Set<string>>) {
  const range = /^L(\d+)(?:-L(\d+))?$/.exec(fragment);
  if (!range) return anchors.get(target)?.has(fragment);
  if (!lstatSync(target, { throwIfNoEntry: false })?.isFile()) return false;
  const first = Number(range[1]);
  const last = Number(range[2] ?? first);
  const lines = readFileSync(target, "utf8").split(/\r\n?|\n/);
  if (lines.at(-1) === "") lines.pop();
  return 1 <= first && first <= last && last <= lines.length;
}

function linkError(
  { source, href }: Link,
  root: string,
  paths: Set<string>,
  anchors: Map<string, Set<string>>,
) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return;
  const [url = "", ...parts] = href.split("#");
  let path: string;
  let fragment: string;
  try {
    path = decodeURIComponent(url.split("?")[0] ?? "");
    fragment = decodeURIComponent(parts.join("#"));
  } catch {
    return "invalid URL encoding";
  }
  const target = path ? resolve(dirname(source), path) : source;
  const [folder, skill] = relative(root, source).split(sep);
  if (folder === "skills" && skill) {
    const boundary = join(root, folder, skill);
    if (target !== boundary && !target.startsWith(boundary + sep))
      return "outside standalone skill";
  }
  if (!paths.has(target) || !existsSync(target) || realpathSync(target) !== target) {
    return "missing or untracked target";
  }
  const file = statSync(target).isDirectory() ? join(target, "README.md") : target;
  if (fragment && !fragmentExists(file, fragment, anchors)) return "unknown fragment";
}

// Collect headings before checking links so references can point to later documents.
export function check(directory: string, files: string[]) {
  const root = realpathSync(directory);
  const paths = new Set([root]);
  const anchors = new Map<string, Set<string>>();
  const links: Link[] = [];
  const errors: string[] = [];
  for (const name of files) {
    const source = join(root, name);
    for (let path = source; !paths.has(path); path = dirname(path)) paths.add(path);
    if (!name.toLowerCase().endsWith(".md")) continue;
    if (
      !lstatSync(source, { throwIfNoEntry: false })?.isFile() ||
      realpathSync(source) !== source
    ) {
      errors.push(`${name}: expected a regular Markdown file`);
      continue;
    }
    const text = readFileSync(source, "utf8");
    const tokens = markdown.parse(text, {});
    anchors.set(source, headings(tokens));
    for (const issue of structure(text, tokens)) errors.push(`${name}:${issue}`);
    links.push(...references(source, tokens));
  }
  for (const link of links) {
    const error = linkError(link, root, paths, anchors);
    if (error) errors.push(`${relative(root, link.source)}:${link.line}: ${error} ${link.href}`);
  }
  return errors;
}

if (import.meta.main ?? import.meta.filename === process.argv[1]) {
  const root = resolve(import.meta.dirname, "..");
  const tracked = execFileSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
    timeout: 10_000,
  });
  const errors = check(root, tracked.split("\0").filter(Boolean));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Tracked Markdown and local references passed.");
  }
}
