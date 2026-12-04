import { expect, test } from 'bun:test';
import { buildResponseEngineInstructions } from './response-engine';

test('does not imply that a medical reference verifies a current market price', () => {
  const instructions = buildResponseEngineInstructions({
    intent: 'medical',
    mode: 'price',
    searchQueryEnglish: 'headache treatment',
    urgent: false,
  }, {
    status: 'found',
    query: 'headache treatment',
    retrievedAt: '2026-12-04T00:00:00.000Z',
    sources: [{
      title: 'Headache',
      summary: 'A health topic.',
      url: 'https://medlineplus.gov/headache.html',
    }],
  });

  expect(instructions).toContain('No verified live Egyptian provider');
  expect(instructions).toContain('Do not invent listings, prices');
});
