// Backup for the last step of .github/workflows/refresh-deals.yml: opens the
// pull request when the usual step failed after saving the results.
// Usage: node scripts/open-deal-pr.mjs <today's report>

import fs from 'node:fs';
import { openDealPr } from './lib/deal-pr.mjs';

try {
  await openDealPr({
    repo: process.env.GITHUB_REPOSITORY,
    token: process.env.GITHUB_TOKEN,
    body: fs.readFileSync(process.argv[2], 'utf8'),
  });
} catch (e) {
  console.log(`::error::Could not open the Daily deal check pull request. ${e.message.replace(/\s+/g, ' ')}`);
  process.exit(1);
}
