#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const DATA_DIR = resolve(ROOT_DIR, 'docs/data');

const TARGETS = [
  // Greenhouse (8)
  { ats: 'greenhouse', slug: 'anthropic', company: 'Anthropic' },
  { ats: 'greenhouse', slug: 'stripe', company: 'Stripe' },
  { ats: 'greenhouse', slug: 'vercel', company: 'Vercel' },
  { ats: 'greenhouse', slug: 'figma', company: 'Figma' },
  { ats: 'greenhouse', slug: 'databricks', company: 'Databricks' },
  { ats: 'greenhouse', slug: 'cloudflare', company: 'Cloudflare' },
  { ats: 'greenhouse', slug: 'coinbase', company: 'Coinbase' },
  { ats: 'greenhouse', slug: 'discord', company: 'Discord' },
  // Ashby (6)
  { ats: 'ashby', slug: 'openai', company: 'OpenAI' },
  { ats: 'ashby', slug: 'perplexity', company: 'Perplexity' },
  { ats: 'ashby', slug: 'elevenlabs', company: 'ElevenLabs' },
  { ats: 'ashby', slug: 'linear', company: 'Linear' },
  { ats: 'ashby', slug: 'notion', company: 'Notion' },
  { ats: 'ashby', slug: 'ramp', company: 'Ramp' },
  // Lever (2)
  { ats: 'lever', slug: 'palantir', company: 'Palantir' },
  { ats: 'lever', slug: 'zoox', company: 'Zoox' },
];

const MAX_JOBS_PER_COMPANY = 25;
const CONCURRENCY = 3;
const FETCH_TIMEOUT_MS = 20_000;

function csvEscape(value) {
  const str = String(value ?? '').replace(/\r?\n|\r/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatAshbyComp(comp) {
  if (!comp) return '';
  if (typeof comp.compensationTierSummary === 'string' && comp.compensationTierSummary.trim()) {
    return comp.compensationTierSummary.trim();
  }
  if (Array.isArray(comp.scrapeableCompensationSalarySummary) && comp.scrapeableCompensationSalarySummary.length > 0) {
    return comp.scrapeableCompensationSalarySummary.join(' / ');
  }
  if (typeof comp.scrapeableCompensationSalarySummary === 'string' && comp.scrapeableCompensationSalarySummary.trim()) {
    return comp.scrapeableCompensationSalarySummary.trim();
  }
  if (Array.isArray(comp.summaryComponents)) {
    const parts = comp.summaryComponents
      .filter((c) => c && (c.minValue || c.maxValue))
      .map((c) => {
        const cur = c.currencyCode || 'USD';
        const min = c.minValue ? `${cur} ${Number(c.minValue).toLocaleString('en-US')}` : '';
        const max = c.maxValue ? `${Number(c.maxValue).toLocaleString('en-US')}` : '';
        return min && max ? `${min}-${max}` : (min || max);
      });
    return parts.join(' | ');
  }
  return '';
}

function formatLeverComp(salaryRange) {
  if (!salaryRange || (!salaryRange.min && !salaryRange.max)) return '';
  const cur = salaryRange.currency || 'USD';
  const min = salaryRange.min ? Number(salaryRange.min).toLocaleString('en-US') : '';
  const max = salaryRange.max ? Number(salaryRange.max).toLocaleString('en-US') : '';
  const interval = salaryRange.interval ? `/${salaryRange.interval}` : '';
  if (min && max) return `${cur} ${min}-${max}${interval}`;
  return `${cur} ${min || max}${interval}`;
}

function isRemoteLocation(text, explicitRemote) {
  if (explicitRemote === true) return true;
  const s = String(text || '').toLowerCase();
  return s.includes('remote') || s.includes('anywhere') || s.includes('distributed');
}

function normalizeJobs(target, rawData) {
  let mapped = [];
  if (target.ats === 'greenhouse') {
    const list = Array.isArray(rawData?.jobs) ? rawData.jobs : [];
    mapped = list.map((j) => {
      const location = j?.location?.name || 'Unspecified';
      return {
        id: `gh-${target.slug}-${j.id}`,
        company: target.company,
        ats: 'greenhouse',
        title: String(j.title || '').trim(),
        department: Array.isArray(j.departments) && j.departments[0]?.name ? j.departments[0].name : 'General',
        location,
        remote: isRemoteLocation(location, false),
        compensation: '',
        postedAt: j.updated_at || j.first_published || '',
        url: j.absolute_url || '',
      };
    });
  } else if (target.ats === 'ashby') {
    const list = Array.isArray(rawData?.jobs) ? rawData.jobs : [];
    mapped = list.map((j) => {
      const location = j.location || (Array.isArray(j.secondaryLocations) && j.secondaryLocations[0]?.location) || 'Unspecified';
      return {
        id: `ashby-${target.slug}-${j.id}`,
        company: target.company,
        ats: 'ashby',
        title: String(j.title || '').trim(),
        department: j.department || j.team || 'General',
        location,
        remote: isRemoteLocation(location, j.isRemote),
        compensation: formatAshbyComp(j.compensation),
        postedAt: j.publishedAt || '',
        url: j.jobUrl || j.applyUrl || '',
      };
    });
  } else if (target.ats === 'lever') {
    const list = Array.isArray(rawData) ? rawData : [];
    mapped = list.map((j) => {
      const location = j?.categories?.location || 'Unspecified';
      const remote = isRemoteLocation(location, j.workplaceType === 'remote');
      return {
        id: `lever-${target.slug}-${j.id}`,
        company: target.company,
        ats: 'lever',
        title: String(j.text || '').trim(),
        department: j?.categories?.department || j?.categories?.team || 'General',
        location,
        remote,
        compensation: formatLeverComp(j.salaryRange),
        postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : '',
        url: j.hostedUrl || j.applyUrl || '',
      };
    });
  }

  // Filter invalid and prioritize compensation > remote > newest postedAt
  mapped = mapped.filter((x) => x.title && x.url);
  mapped.sort((a, b) => {
    const compDiff = (b.compensation ? 1 : 0) - (a.compensation ? 1 : 0);
    if (compDiff !== 0) return compDiff;
    const remoteDiff = (b.remote ? 1 : 0) - (a.remote ? 1 : 0);
    if (remoteDiff !== 0) return remoteDiff;
    return String(b.postedAt).localeCompare(String(a.postedAt));
  });

  return mapped.slice(0, MAX_JOBS_PER_COMPANY);
}

async function fetchTarget(target) {
  let url = '';
  if (target.ats === 'greenhouse') {
    url = `https://boards-api.greenhouse.io/v1/boards/${target.slug}/jobs`;
  } else if (target.ats === 'ashby') {
    url = `https://api.ashbyhq.com/posting-api/job-board/${target.slug}?includeCompensation=true`;
  } else if (target.ats === 'lever') {
    url = `https://api.lever.co/v0/postings/${target.slug}?mode=json`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'mcp-data-actors-jobs-radar/1.0 (+https://rigelhuang.github.io/mcp-data-actors/)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      return { company: target.company, ats: target.ats, status: `HTTP_${res.status}`, jobs: [] };
    }
    const raw = await res.json();
    const totalAvailable = Array.isArray(raw) ? raw.length : (Array.isArray(raw?.jobs) ? raw.jobs.length : 0);
    const jobs = normalizeJobs(target, raw);
    return { company: target.company, ats: target.ats, status: 'OK', totalAvailable, jobs };
  } catch (err) {
    return { company: target.company, ats: target.ats, status: `ERR_${err?.name || 'FETCH'}`, jobs: [] };
  } finally {
    clearTimeout(timer);
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
  return results;
}

async function main() {
  const startedAt = new Date().toISOString();
  const boardResults = await runPool(TARGETS, CONCURRENCY, fetchTarget);

  const allJobs = [];
  const companySummaries = [];
  for (const res of boardResults) {
    companySummaries.push({
      company: res.company,
      ats: res.ats,
      status: res.status,
      totalAvailable: res.totalAvailable ?? 0,
      sampled: res.jobs.length,
    });
    allJobs.push(...res.jobs);
  }

  allJobs.sort((a, b) => {
    const compDiff = (b.compensation ? 1 : 0) - (a.compensation ? 1 : 0);
    if (compDiff !== 0) return compDiff;
    const remoteDiff = (b.remote ? 1 : 0) - (a.remote ? 1 : 0);
    if (remoteDiff !== 0) return remoteDiff;
    return String(b.postedAt).localeCompare(String(a.postedAt));
  });

  const payload = {
    generatedAt: startedAt,
    sourceCount: TARGETS.length,
    healthySources: companySummaries.filter((c) => c.status === 'OK').length,
    totalJobs: allJobs.length,
    remoteCount: allJobs.filter((j) => j.remote).length,
    salaryDisclosedCount: allJobs.filter((j) => Boolean(j.compensation)).length,
    companies: companySummaries,
    jobs: allJobs,
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(resolve(DATA_DIR, 'live-ai-jobs.json'), JSON.stringify(payload, null, 2), 'utf8');

  const csvHeader = ['Company', 'ATS', 'Title', 'Department', 'Location', 'Remote', 'Compensation', 'PostedAt', 'ApplyURL'].join(',');
  const csvRows = allJobs.map((j) => [
    j.company,
    j.ats,
    j.title,
    j.department,
    j.location,
    j.remote ? 'Yes' : 'No',
    j.compensation,
    j.postedAt,
    j.url,
  ].map(csvEscape).join(','));
  await writeFile(resolve(DATA_DIR, 'ai-tech-jobs-sample.csv'), `${csvHeader}\n${csvRows.join('\n')}\n`, 'utf8');

  const partnerSlots = {
    updatedAt: startedAt,
    monetizationNote: 'Direct ATS public boards only; zero scraping of paywalled sites. Contact via GitHub Sponsors or issues for featured partner placement.',
    featuredSlots: [
      {
        id: 'apify-ats-actor',
        badge: 'LIVE ON APIFY STORE',
        title: 'Automate 100+ Custom Company Career Boards via API or MCP',
        description: 'Run structured Greenhouse, Lever, and Ashby extraction at $0.50 per 1,000 jobs for recruiting pipelines, AI agents, and market intelligence.',
        ctaLabel: 'Open ATS Career Jobs Scraper ->',
        ctaUrl: 'https://apify.com/outstanding_jardiniere/ats-career-jobs-scraper',
      },
      {
        id: 'github-sponsors',
        badge: 'OPEN PARTNER SLOT',
        title: 'Sponsor Your AI DevTool or Recruiting Team Here',
        description: 'Zero-middleman featured placement on the daily AI & Top Tech Jobs Radar. Transparent GitHub-verified traffic & JSON feed.',
        ctaLabel: 'Explore MCP Data Actors Portal ->',
        ctaUrl: 'https://rigelhuang.github.io/mcp-data-actors/',
      },
    ],
  };
  await writeFile(resolve(DATA_DIR, 'partner-slots.json'), JSON.stringify(partnerSlots, null, 2), 'utf8');

  console.log(JSON.stringify({
    generatedAt: payload.generatedAt,
    healthySources: payload.healthySources,
    sourceCount: payload.sourceCount,
    totalJobs: payload.totalJobs,
    remoteCount: payload.remoteCount,
    salaryDisclosedCount: payload.salaryDisclosedCount,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
