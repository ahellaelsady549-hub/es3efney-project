import { expect, test } from 'bun:test';
import { parseMedlinePlusResults } from './research-engine';

test('extracts direct MedlinePlus articles and strips encoded markup', () => {
  const xml = `<?xml version="1.0"?>
    <nlmSearchResult><list>
      <document rank="1" url="https://medlineplus.gov/diabetes.html">
        <content name="title">Diabetes</content>
        <content name="FullSummary">What is diabetes?&lt;p&gt;It affects blood glucose.&lt;/p&gt;</content>
      </document>
    </list></nlmSearchResult>`;

  expect(parseMedlinePlusResults(xml)).toEqual([{
    title: 'Diabetes',
    summary: 'What is diabetes? It affects blood glucose.',
    url: 'https://medlineplus.gov/diabetes.html',
  }]);
});

test('rejects source URLs outside the verified MedlinePlus host', () => {
  const xml = `<nlmSearchResult>
    <document rank="1" url="https://example.com/fake.html">
      <content name="title">Fake source</content>
    </document>
  </nlmSearchResult>`;

  expect(parseMedlinePlusResults(xml)).toEqual([]);
});

test('searches with the classifier topic, not an identifier in the original question', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = async (input) => {
    requestedUrl = String(input);
    return new Response(`<nlmSearchResult>
      <document rank="1" url="https://medlineplus.gov/diabetes.html">
        <content name="title">Diabetes</content>
        <content name="FullSummary">Health topic summary.</content>
      </document>
    </nlmSearchResult>`);
  };

  try {
    const result = await import('./research-engine').then(({ researchHealthTopic }) =>
      researchHealthTopic('medical', 'diabetes 123456789'),
    );
    expect(new URL(requestedUrl).searchParams.get('term')).toBe('diabetes');
    expect(result.status).toBe('found');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
