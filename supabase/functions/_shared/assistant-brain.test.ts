import { expect, test } from 'bun:test';
import {
  detectQuestionLanguage,
  isImmediateEmergency,
  parseQuestionAnalysis,
} from './assistant-brain';

test('parses only recognized structured intent results', () => {
  expect(parseQuestionAnalysis(JSON.stringify({
    intent: 'medication',
    mode: 'price',
    searchQueryEnglish: 'paracetamol medicine information',
    urgent: false,
  }))).toEqual({
    intent: 'medication',
    mode: 'price',
    searchQueryEnglish: 'paracetamol medicine information',
    urgent: false,
  });
  expect(parseQuestionAnalysis('{"intent":"made_up","mode":"price","searchQueryEnglish":"x","urgent":false}')).toBeNull();
  expect(parseQuestionAnalysis('{"intent":"medical","mode":"price","searchQueryEnglish":"مرض","urgent":false}')?.searchQueryEnglish).toBe('');
});

test('detects urgent situations without treating general education as an emergency', () => {
  expect(isImmediateEmergency('والدي فاقد الوعي الآن')).toBe(true);
  expect(isImmediateEmergency("I can't breathe")).toBe(true);
  expect(isImmediateEmergency('ما أعراض الجلطة؟')).toBe(false);
});

test('uses the question language instead of the interface preference', () => {
  expect(detectQuestionLanguage('إيه أسباب الصداع؟', 'en')).toBe('ar');
  expect(detectQuestionLanguage('What causes headaches?', 'ar')).toBe('en');
});
