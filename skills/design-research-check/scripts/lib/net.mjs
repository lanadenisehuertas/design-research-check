// Network rules shared by every fetch: an honest user agent, no cookies or credentials, a timeout on every request,
// and one retry with backoff for transient failures (a dropped connection, a timeout, 500/502/503/504). A refusal
// (401, 403, 407, 429, 451) or a bot check is never retried and never worked around: it is reported as blocked.

export const USER_AGENT = "Mozilla/5.0 (compatible; design-research-check reference capture)";
export const BLOCKED_STATUS = new Set([401, 403, 407, 429, 451]);
export const TRANSIENT_STATUS = new Set([500, 502, 503, 504]);
export const CHALLENGE = /cf-chl|challenge-platform|just a moment\.\.\.|attention required|captcha|are you a robot|verify you are human|px-captcha|datadome/i;
export const BLOCK_TITLE = /just a moment|attention required|access denied|verify you are human|are you a robot|captcha|sign in|log in/i;

/**
 * A bot check announced in the response headers rather than the body: AWS WAF answers 202 with an empty body and
 * x-amzn-waf-action: challenge (Dribbble does this), Cloudflare sends cf-mitigated: challenge. Returns the reason or "".
 */
export function challengeOf(res) {
  const h = (n) => String(res?.headers?.get?.(n) ?? "").toLowerCase();
  if (/challenge|captcha|block/.test(h("x-amzn-waf-action"))) return "AWS WAF " + h("x-amzn-waf-action");
  if (h("cf-mitigated") === "challenge") return "Cloudflare challenge";
  return "";
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function once(url, { timeoutMs, accept }) {
  return fetch(url, {
    redirect: "follow",
    credentials: "omit",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "user-agent": USER_AGENT, accept },
  });
}

const transientError = (e) => e?.name === "TimeoutError" || e?.name === "AbortError" || /fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket|network/i.test(String(e?.message) + String(e?.cause?.code ?? ""));

/**
 * fetch() with a timeout and one retry after `backoffMs` for transient failures. Never retries a refusal.
 * Returns the Response; throws the last error when both tries fail. `retried` is set on the response when it took two.
 */
export async function fetchWithRetry(url, { timeoutMs = 20000, backoffMs = 1200, accept = "text/html,image/*;q=0.9,*/*;q=0.5", retries = 1 } = {}) {
  let last;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await sleep(backoffMs * attempt);
    try {
      const res = await once(url, { timeoutMs, accept });
      if (TRANSIENT_STATUS.has(res.status) && attempt < retries) { last = res; try { await res.body?.cancel(); } catch {} continue; }
      if (attempt) res.retried = true;
      return res;
    } catch (e) {
      last = e;
      if (!transientError(e) || attempt >= retries) {
        // DOMException messages are read-only, so a new Error carries the plain sentence.
        const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError";
        throw Object.assign(new Error(timedOut ? `timed out after ${timeoutMs} ms${attempt ? " (twice)" : ""}` : `${String(e?.message ?? e)}${e?.cause?.code ? ` (${e.cause.code})` : ""}`), { cause: e, code: timedOut ? "ETIMEDOUT" : e?.cause?.code });
      }
    }
  }
  if (last instanceof Error) throw last;
  return last;
}

/**
 * Reads a text page. Returns { status, url, text, contentType } or { blocked: "<reason>" } for a refusal or a
 * bot check. Text is capped at `maxBytes`.
 */
export async function fetchText(url, { timeoutMs = 20000, maxBytes = 5_000_000, accept } = {}) {
  const res = await fetchWithRetry(url, { timeoutMs, accept });
  if (BLOCKED_STATUS.has(res.status)) return { blocked: `HTTP ${res.status}: the site refused an automated fetch; not retried, not bypassed`, status: res.status };
  const challenge = challengeOf(res);
  if (challenge) { try { await res.body?.cancel(); } catch {} return { blocked: `${challenge}: a bot check; not retried, not bypassed`, status: res.status }; }
  if (!res.ok) {
    const e = new Error(`HTTP ${res.status}${res.retried ? " after one retry" : ""}`);
    e.status = res.status;
    throw e;
  }
  const text = (await res.text()).slice(0, maxBytes);
  return { status: res.status, url: res.url || url, text, contentType: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() };
}
