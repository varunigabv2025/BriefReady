
import { describe, expect, it } from 'vitest';
import templates from '../../src/partner/questionTemplates.json';

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, ' ').toLowerCase();

describe('Industry question templates', () => {
  it('contains 30 question templates', () => {
    expect(templates).toHaveLength(30);
  });

  it('covers all five required industries', () => {
    const industries = new Set(
      templates.map(item => item.industry)
    );

    expect([...industries].sort()).toEqual([
      'education',
      'healthcare',
      'portfolio',
      'restaurant',
      'retail',
    ]);
  });

  it('contains only the agreed contract fields', () => {
    for (const item of templates) {
      expect(Object.keys(item).sort()).toEqual([
        'industry',
        'key',
        'question',
      ]);

      for (const value of Object.values(item)) {
        expect(typeof value).toBe('string');
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('has unique normalized industry and key pairs', () => {
    const pairs = templates.map(item =>
      JSON.stringify([
        normalize(item.industry),
        normalize(item.key),
      ])
    );

    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('contains questions rather than statements', () => {
    for (const item of templates) {
      expect(item.question.trim().endsWith('?')).toBe(true);
    }
  });

  it('covers content, budget and date for every industry', () => {
    const industries = new Set(
      templates.map(item => item.industry)
    );

    for (const industry of industries) {
      const keys = templates
        .filter(item => item.industry === industry)
        .map(item => item.key);

      expect(keys).toEqual(
        expect.arrayContaining(['content', 'budget', 'date'])
      );
    }
  });
});
