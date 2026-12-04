// Trusted reference sources. The model only picks a source key and a search topic;
// links are built here so they always point at the real organisation's site.
export const SOURCE_SEARCH: Record<string, { name: string; url: (q: string) => string }> = {
  WHO: { name: 'منظمة الصحة العالمية (WHO)', url: (q) => `https://www.who.int/search?query=${encodeURIComponent(q)}` },
  NHS: { name: 'NHS', url: (q) => `https://www.nhs.uk/search/results?q=${encodeURIComponent(q)}` },
  MEDLINEPLUS: { name: 'MedlinePlus', url: (q) => `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus&query=${encodeURIComponent(q)}` },
  CDC: { name: 'CDC', url: (q) => `https://search.cdc.gov/search/?query=${encodeURIComponent(q)}` },
  MAYO: { name: 'Mayo Clinic', url: (q) => `https://www.mayoclinic.org/search/search-results?q=${encodeURIComponent(q)}` },
  NIMH: { name: 'NIMH', url: (q) => `https://search.nih.gov/search?affiliate=nimh&query=${encodeURIComponent(q)}` },
  ACSM: { name: 'ACSM', url: (q) => `https://www.acsm.org/search-results?q=${encodeURIComponent(q)}` },
  WIKIPEDIA: { name: 'Wikipedia', url: (q) => `https://ar.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}` },
};
export const SOURCE_KEYS = Object.keys(SOURCE_SEARCH);

export type SourceLink = { name: string; url: string };

export function buildSources(items: { source: string; topic: string }[]): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const it of items) {
    const s = SOURCE_SEARCH[String(it.source).toUpperCase()];
    const topic = String(it.topic ?? '').trim().slice(0, 100);
    if (!s || !topic || seen.has(s.name)) continue;
    seen.add(s.name);
    out.push({ name: `${s.name} — ${topic}`, url: s.url(topic) });
  }
  return out.slice(0, 4);
}

export const SOURCES_INSTRUCTION = `\n\nفي آخر سطر من ردك فقط اكتب سطرًا بهذا الشكل بالضبط (بدون أي شيء بعده):
SOURCES: KEY|موضوع البحث بالإنجليزية; KEY|موضوع
اختر من 1 إلى 3 مصادر مناسبة للسؤال من هذه المفاتيح فقط: ${Object.keys({ WHO: 1, NHS: 1, MEDLINEPLUS: 1, CDC: 1, MAYO: 1, NIMH: 1, ACSM: 1, WIKIPEDIA: 1 }).join(', ')}. استخدم WIKIPEDIA للمواضيع غير الصحية.`;

export function extractSources(text: string): { body: string; sources: SourceLink[] } {
  const m = text.match(/\n?\s*SOURCES:\s*(.+)\s*$/i);
  if (!m) return { body: text.trim(), sources: [] };
  const items = m[1].split(';').map((p) => { const [source, topic] = p.split('|'); return { source: (source ?? '').trim(), topic: (topic ?? '').trim() }; });
  return { body: text.slice(0, m.index).trim(), sources: buildSources(items) };
}

export function stripUnverifiedLinks(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/gi, '$1')
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}
