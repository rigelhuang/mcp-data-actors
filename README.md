# Fast, Low-Cost MCP-Ready Data Scrapers ($0.50/1K)

> **[Interactive Developer Portal & MCP Config Builder →](https://rigelhuang.github.io/mcp-data-actors/)** · **[Creator Storefront on Apify →](https://apify.com/outstanding_jardiniere)**

Production-grade, zero-proxy **Model Context Protocol (MCP)** & **Apify Store** scrapers built for AI Agents (Claude Desktop, Cursor, Windsurf, OpenAI, n8n, Zapier) and automated data pipelines.

Every actor runs on pure HTTP/protocol feeds with **100% schema-validated JSON outputs**, daily automated cloud health checks, and transparent **Pay-Per-Event (PPE)** pricing starting at **`$0.50` per 1,000 records** (with generous free-tier trial runs).

---

## Available Actors & Pricing

| Actor | Target Data & Use Case | Price (PPE) | Free Trial Cap | Apify Store Link |
| :--- | :--- | :---: | :---: | :--- |
| **Greenhouse, Lever & Ashby Jobs Scraper** | Live career boards (Anthropic, OpenAI, Stripe, Vercel, Linear, Palantir, or any ATS URL) with compensation & remote flags | **`$0.50` / 1K** | 30 jobs/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/ats-career-jobs-scraper) |
| **App Store Reviews Scraper (iOS Multi-Country)** | Multi-country iOS reviews (`us`, `gb`, `jp`, `de`, etc.), star filters, version tracking & pain-point sentiment tags | **`$0.50` / 1K** | 30 reviews/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/appstore-reviews-scraper) |
| **Google News Real-Time RSS Scraper** | Real-time keyword & publisher monitoring (`1h`, `1d`, `7d`, `30d`), cleaned headlines & ISO timestamps | **`$0.50` / 1K** | 30 articles/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/google-news-rss-scraper) |
| **Substack Posts & Stats Scraper** | Posts, subtitles, authors, paywall flags, word counts, likes, comments & restacks (supports custom domains) | **`$0.80` / 1K** | 25 posts/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/substack-posts-scraper) |
| **Exploited CVE & EPSS Intel Enricher** | Joins CISA KEV + FIRST.org EPSS 30-day exploit probabilities + OSV.dev package fixes | `$2.50` / 1K | 25 CVEs/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/kev-epss-vuln-intel) |
| **FDA Recall & Compliance Monitor** | Unified U.S. FDA Food, Drug & Medical Device enforcement recalls with severity scoring | `$3.00` / 1K | 25 recalls/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/fda-recall-monitor) |
| **B2B Domain SSL & DMARC Auditor** | Live TLS expiry, MX provider (Google/M365), SPF/DMARC & HTTP security header outreach signals | `$2.00` / 1K | 20 domains/run | [Run on Apify Store](https://apify.com/outstanding_jardiniere/b2b-domain-auditor) |

---

## Connect via MCP (Claude Desktop / Cursor / Windsurf)

Add the official [Apify MCP Server](https://mcp.apify.com) to your MCP client config (or customize interactively at [rigelhuang.github.io/mcp-data-actors](https://rigelhuang.github.io/mcp-data-actors/)):

```json
{
  "mcpServers": {
    "apify": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mcp.apify.com/?actors=outstanding_jardiniere/ats-career-jobs-scraper,outstanding_jardiniere/appstore-reviews-scraper,outstanding_jardiniere/google-news-rss-scraper,outstanding_jardiniere/substack-posts-scraper"
      ],
      "env": {
        "APIFY_TOKEN": "<YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

---

## Programmatic Quickstarts (Node.js, Python, cURL & n8n)

### Node.js (`apify-client`)

```js
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: process.env.APIFY_TOKEN });

// Scrape remote engineering roles from Greenhouse, Ashby & Lever
const run = await client.actor('outstanding_jardiniere/ats-career-jobs-scraper').call({
  companies: ['greenhouse:anthropic', 'ashby:linear', 'lever:palantir'],
  keyword: 'engineer',
  remoteOnly: true,
  maxItems: 50
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
console.log(items);
```

### Python (`apify-client`)

```python
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])

# Extract 1-2 star negative pain-point reviews from iOS App Store
run = client.actor("outstanding_jardiniere/appstore-reviews-scraper").call(run_input={
    "appIds": ["6448311069"],
    "countries": ["us", "gb"],
    "minRating": 1,
    "maxRating": 2,
    "maxItems": 100
})

items = client.dataset(run["defaultDatasetId"]).list_items().items
print(items[:5])
```

### cURL / n8n / Zapier HTTP Request (Run Synchronously & Return Dataset Items)

```bash
curl -X POST "https://api.apify.com/v2/acts/outstanding_jardiniere~google-news-rss-scraper/run-sync-get-dataset-items?token=${APIFY_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"queries": ["artificial intelligence"], "timeframe": "24h", "maxItems": 25}'
```
