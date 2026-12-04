import { expect, test } from 'bun:test';
import { extractSources, buildSources, stripUnverifiedLinks } from './sources';

test('extracts trusted sources and strips the marker line', () => {
  const r = extractSources('الإجابة هنا\nSOURCES: WHO|diabetes; NHS|type 2 diabetes');
  expect(r.body).toBe('الإجابة هنا');
  expect(r.sources.map((s) => s.url)).toEqual(['https://www.who.int/search?query=diabetes', 'https://www.nhs.uk/search/results?q=type%202%20diabetes']);
});

test('drops unknown sources so no invented links appear', () => {
  expect(buildSources([{ source: 'FAKESITE', topic: 'x' }])).toEqual([]);
});

test('strips direct model links so only server-validated sources are displayed', () => {
  const answer = stripUnverifiedLinks('Read [this](https://fake.example/article) or https://fake.example/page.');
  expect(answer).toContain('Read this');
  expect(answer).not.toContain('https://');
});
