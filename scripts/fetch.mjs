// Reads each project's star count from GitHub into data/stats.json.
// GITHUB_TOKEN is optional: it only raises GitHub's limit on requests.
import { readFileSync, writeFileSync } from 'node:fs';

const file = (p) => new URL(`../data/${p}`, import.meta.url);
const cfg = JSON.parse(readFileSync(file('config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
const headers = { accept: 'application/vnd.github+json', 'user-agent': cfg.user, ...(token && { authorization: `Bearer ${token}` }) };

let before = {};
try {
  before = JSON.parse(readFileSync(file('stats.json'), 'utf8')).stars || {};
} catch { /* first run */ }

const stars = {};
for (const { repo, private: hidden } of [...cfg.homelab.projects, ...cfg.apps.projects]) {
  if (hidden) continue; // GitHub shows nobody its stars
  try {
    const answer = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
    stars[repo] = (await answer.json()).stargazers_count;
  } catch (error) {
    // If GitHub doesn't answer, the count from last time stays.
    console.warn(`Stars of ${repo}: ${error.message}. Keeping ${before[repo] ?? 'none'}.`);
    if (repo in before) stars[repo] = before[repo];
  }
}
writeFileSync(file('stats.json'), `${JSON.stringify({ stars }, null, 1)}\n`);
console.log(`Stars of ${Object.keys(stars).length} projects`);
