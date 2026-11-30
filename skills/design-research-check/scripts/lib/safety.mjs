// Input and output safety for the scripts: which addresses may be opened, which names may become file names, where
// files may be written, and plain-language messages for write errors (a full disk, no permission) instead of a stack.
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** A refused input. Scripts print the message and exit with their usage code; no stack trace. */
export class RefusedError extends Error {
  constructor(message) { super(message); this.name = "RefusedError"; this.code = "DRC_REFUSED"; }
}

const SCHEMES = new Set(["http:", "https:", "file:"]);

/**
 * Turns a URL or a local path into an href the scripts may open. Accepts http, https and file URLs and local paths;
 * refuses every other scheme (javascript:, data:, chrome:, about:, view-source: and the rest) and URLs that carry a
 * user name or password.
 */
export function toTarget(input) {
  const s = String(input ?? "").trim();
  if (!s) throw new RefusedError("no URL or path given");
  if (/[\u0000-\u001f]/.test(s)) throw new RefusedError("refused an address with control characters in it");
  // "C:\site\index.html" and "C:/site" are Windows paths, not a "c:" scheme.
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[a-z]:[\\/]/i.test(s)) {
    let u;
    try { u = new URL(s); } catch { throw new RefusedError(`not a valid URL: ${s.slice(0, 80)}`); }
    if (!SCHEMES.has(u.protocol)) throw new RefusedError(`refused ${u.protocol} address: only http, https and file URLs or local paths are accepted`);
    if (u.username || u.password) throw new RefusedError("refused a URL with a user name or password in it: the scripts never sign in");
    return u.href;
  }
  return pathToFileURL(resolve(s)).href;
}

/** True for a resource a page may pull in: http(s) always, file: only when the page itself is a local file. */
export function allowedResource(pageHref, resHref) {
  try {
    const p = new URL(pageHref).protocol, r = new URL(resHref).protocol;
    return r === "http:" || r === "https:" || (r === "file:" && p === "file:");
  } catch { return false; }
}

/** A --name that becomes part of file names: letters, digits, dot, dash and underscore; no separators, no "..". */
export function safeName(name, flag = "--name") {
  const s = String(name ?? "");
  if (!s || s.length > 100 || !/^[A-Za-z0-9._-]+$/.test(s) || s.includes("..") || s.startsWith(".") || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)) {
    throw new RefusedError(`refused ${flag} "${s.slice(0, 40)}": use letters, digits, dot, dash and underscore only (no path separators, no "..")`);
  }
  return s;
}

/** Resolves `file` inside `dir`; refuses any path that would land outside it. */
export function inside(dir, file) {
  const root = resolve(dir), p = resolve(root, file), rel = relative(root, p);
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) throw new RefusedError(`refused to write ${p}: it is outside ${root}`);
  return p;
}

const WRITE_CODES = {
  ENOSPC: "the disk is full",
  EDQUOT: "the disk quota is used up",
  EACCES: "no permission",
  EPERM: "not permitted (the file may be open in another program, or read-only)",
  EROFS: "the drive is read-only",
  EISDIR: "a folder is in the way",
  ENOTDIR: "a file is in the way of the folder",
  ENAMETOOLONG: "the path is too long",
  EMFILE: "too many files are open",
  EBUSY: "the file is busy",
};

/** A plain sentence for an error, without a stack: "could not write X: the disk is full (ENOSPC)". */
export function describeError(e) {
  if (!e) return "unknown error";
  if (e.code && WRITE_CODES[e.code]) return `could not write ${e.path || "a file"}: ${WRITE_CODES[e.code]} (${e.code})`;
  if (e.code === "ENOENT" && e.path) return `not found: ${e.path}`;
  if (e instanceof SyntaxError && /JSON/.test(e.message)) return `not valid JSON: ${e.message}`;
  return String(e.message ?? e);
}

const wrap = (e, path) => { if (e && !e.path) e.path = path; e.message = describeError(e); e.drcWrite = true; return e; };

/** writeFileSync with a plain message on failure (full disk, permissions, read-only drive). */
export function writeOut(file, data) {
  try { writeFileSync(file, data); } catch (e) { throw wrap(e, file); }
  return file;
}

/** mkdirSync -p with a plain message on failure. */
export function ensureDir(dir) {
  try { mkdirSync(dir, { recursive: true }); } catch (e) { throw wrap(e, dir); }
  return dir;
}

export function copyOut(from, to) {
  try { copyFileSync(from, to); } catch (e) { throw wrap(e, to); }
  return to;
}

/** Escapes text for an HTML attribute or text node. */
export const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
