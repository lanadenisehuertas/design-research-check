// Every browser the scripts start and every temporary folder they make is registered here, so both are removed on a
// normal exit, on Ctrl+C (SIGINT), SIGTERM and SIGHUP, and on an uncaught error. Nothing is left running and nothing
// is left in the system temp folder. Child processes are started with argument arrays, never a shell string.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describeError } from "./safety.mjs";

const procs = new Set();
const dirs = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const alive = (p) => p && p.exitCode === null && p.signalCode === null;

/** Kills a process and its children (a browser starts several). */
export function killTree(proc) {
  if (!alive(proc) || !proc.pid) return;
  if (process.platform === "win32") {
    try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore", timeout: 5000, windowsHide: true }); return; } catch {}
  } else {
    try { process.kill(-proc.pid, "SIGKILL"); return; } catch {} // the process group started by spawnTracked
  }
  try { proc.kill("SIGKILL"); } catch {}
}

/** spawn() with an argument array, registered so it is killed when this process ends for any reason. */
export function spawnTracked(bin, args, { stdio = "ignore" } = {}) {
  const proc = spawn(bin, args, { stdio, windowsHide: true, detached: process.platform !== "win32", shell: false });
  procs.add(proc);
  const forget = () => procs.delete(proc);
  proc.once("exit", forget);
  proc.once("error", forget);
  return proc;
}

/**
 * Runs a program to completion with a timeout and returns its stdout. On timeout the whole process tree is killed.
 * Resolves { code, stdout, timedOut }; rejects only when the program cannot start.
 */
export function runTracked(bin, args, { timeoutMs = 60000, maxBytes = 64 * 1024 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    let proc;
    try { proc = spawnTracked(bin, args, { stdio: ["ignore", "pipe", "ignore"] }); } catch (e) { reject(e); return; }
    const chunks = [];
    let size = 0, timedOut = false, done = false;
    proc.stdout.on("data", (c) => { if (size < maxBytes) { chunks.push(c); size += c.length; } });
    const finish = (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      killTree(proc); // a browser can leave helpers behind after the main process exits
      resolve({ code, stdout: Buffer.concat(chunks).toString("utf8"), timedOut });
    };
    const timer = setTimeout(() => { timedOut = true; killTree(proc); setTimeout(() => finish(null), 1500); }, timeoutMs);
    proc.once("error", (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } });
    proc.once("close", (code) => finish(code));
    // Helpers that inherit stdout can keep the pipe open after the main process exits: do not wait for them forever.
    proc.once("exit", (code) => setTimeout(() => finish(code), 2000).unref());
  });
}

/** A temporary folder under the system temp folder, removed at exit even if the caller forgets or crashes. */
export function makeTempDir(prefix = "drc-") {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.add(d);
  return d;
}

/** Removes a temporary folder, retrying while Windows still holds a lock from a browser that just exited. */
export async function removeDir(d) {
  if (!d) return true;
  for (let i = 0; i < 40; i++) {
    try { rmSync(d, { recursive: true, force: true }); dirs.delete(d); return true; } catch { await sleep(200); }
  }
  return false; // the exit sweep tries again
}

function removeDirSync(d) {
  for (let i = 0; i < 10; i++) {
    try { rmSync(d, { recursive: true, force: true }); return; } catch { sleepSync(200); }
  }
}

/** Kills every tracked process and removes every tracked folder, synchronously (safe inside an exit handler). */
export function sweep() {
  for (const p of procs) killTree(p);
  procs.clear();
  for (const d of dirs) removeDirSync(d);
  dirs.clear();
}

/** What is still tracked (for tests). */
export const tracked = () => ({ processes: procs.size, dirs: [...dirs] });

process.once("exit", sweep);

let guarded = false;
/**
 * For command-line scripts: on SIGINT, SIGTERM, SIGHUP or an uncaught error, close every browser, remove every
 * temporary folder and print one plain line instead of a stack trace (DRC_DEBUG=1 prints the stack too).
 * `onError(message)` may print the line in the script's own format (JSON for some scripts).
 */
export function installGuard({ code = 1, onError } = {}) {
  if (guarded) return;
  guarded = true;
  const die = (e) => {
    sweep();
    const msg = describeError(e);
    if (onError) onError(msg); else console.error(msg);
    if (process.env.DRC_DEBUG && e?.stack) console.error(e.stack);
    process.exit(e?.code === "DRC_REFUSED" && e.exitCode ? e.exitCode : code);
  };
  process.on("uncaughtException", die);
  process.on("unhandledRejection", die);
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    try {
      process.on(sig, () => {
        sweep();
        console.error(`stopped by ${sig}: browsers closed and temporary profiles removed`);
        process.exit(130);
      });
    } catch {} // a signal the platform does not have
  }
}
