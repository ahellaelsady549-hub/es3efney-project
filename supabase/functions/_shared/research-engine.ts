import type { AssistantIntent } from './assistant-brain.ts';

export type ResearchSource = {
  title: string;
  summary: string;
  url: string;
};

export type ResearchOutcome = {
  status: 'found' | 'no_results' | 'no_query' | 'unavailable' | 'not_applicable';
  query: string;
  retrievedAt: string | null;
  sources: ResearchSource[];
};

const medlinePlusIntents = new Set<AssistantIntent>([
  'medical',
  'medication',
  'first_aid',
  'nutrition',
  'fitness',
  'mental_health',
  'prevention',
  'general_health',
]);

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;
const resultCache = new Map<string, { expiresAt: number; sources: ResearchSource[] }>();

function decodeXml(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function plainText(value: string): string {
  return decodeXml(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function contentValue(document: string, name: string): string {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.match(new RegExp(`<content\\s+name="${escapedName}"[^>]*>([\\s\\S]*?)<\\/content>`, 'i'));
  return match?.[1] ?? '';
}

export function parseMedlinePlusResults(xml: string): ResearchSource[] {
  const sources: ResearchSource[] = [];
  const documents = xml.matchAll(/<document\b([^>]*)>([\s\S]*?)<\/document>/gi);

  for (const match of documents) {
    const urlMatch = match[1].match(/\burl="([^"]+)"/i);
    if (!urlMatch) continue;

    let url: URL;
    try {
      url = new URL(decodeXml(urlMatch[1]));
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' || url.hostname !== 'medlineplus.gov') continue;

    const title = plainText(contentValue(match[2], 'title')).slice(0, 180);
    const summary = plainText(contentValue(match[2], 'FullSummary') || contentValue(match[2], 'snippet')).slice(0, 1100);
    if (!title) continue;
    sources.push({ title, summary, url: url.toString() });
    if (sources.length === 3) break;
  }

  return sources;
}

function queryForSearch(value: string): string {
  const controlFree = Array.from(value)
    .filter((character) => {
      const codePoint = character.charCodeAt(0);
      return codePoint > 0x1f && codePoint !== 0x7f;
    })
    .join('');

  return controlFree
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, ' ')
    .replace(/\b\d{7,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export async function researchHealthTopic(
  intent: AssistantIntent,
  searchQueryEnglish: string,
): Promise<ResearchOutcome> {
  if (!medlinePlusIntents.has(intent)) {
    return { status: 'not_applicable', query: '', retrievedAt: null, sources: [] };
  }

  const query = queryForSearch(searchQueryEnglish);
  if (query.length < 2) {
    return { status: 'no_query', query: '', retrievedAt: null, sources: [] };
  }

  const cacheKey = query.toLowerCase();
  const cached = resultCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { status: cached.sources.length ? 'found' : 'no_results', query, retrievedAt: new Date().toISOString(), sources: cached.sources };
  }

  const url = new URL('https://wsearch.nlm.nih.gov/ws/query');
  url.searchParams.set('db', 'healthTopics');
  url.searchParams.set('term', query);
  url.searchParams.set('retmax', '3');
  url.searchParams.set('tool', 'ES3EFNY');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  let response: Response;
  let responseBody = '';
  try {
    response = await fetch(url, { signal: controller.signal });
    if (response.ok) responseBody = await response.text();
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    console.error('MedlinePlus search returned HTTP status:', response.status);
    return { status: 'unavailable', query, retrievedAt: new Date().toISOString(), sources: [] };
  }

  const sources = parseMedlinePlusResults(responseBody);
  const retrievedAt = new Date().toISOString();
  if (resultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resultCache.keys().next().value;
    if (oldestKey) resultCache.delete(oldestKey);
  }
  resultCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, sources });
  return { status: sources.length ? 'found' : 'no_results', query, retrievedAt, sources };
}
