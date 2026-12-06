#!/usr/bin/env node
// Usage: node route.mjs [job] [--json]
// Prints which model and effort a job gets (lib/models.mjs). No job: the whole table. Use the printed model and
// effort when you start a subagent for that job. Visual jobs are Opus 5.5 at high effort or higher; do not lower them.
// Exit 0 = printed, 2 = unknown job.
import { ROUTES, describe } from "./lib/models.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const job = args.find((a) => !a.startsWith("--"));
if (job && !ROUTES[job]) {
  console.error(`unknown job: ${job}. Jobs: ${Object.keys(ROUTES).join(", ")}`);
  process.exit(2);
}
const jobs = job ? [job] : Object.keys(ROUTES);
if (json) console.log(JSON.stringify(Object.fromEntries(jobs.map((j) => [j, ROUTES[j]])), null, 2));
else for (const j of jobs) console.log(`${describe(j)}  - ${ROUTES[j].what}`);
