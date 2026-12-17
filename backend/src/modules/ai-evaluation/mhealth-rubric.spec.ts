import { buildMHealthPrompt, extractArticleKeywords } from './mhealth-rubric';

describe('MHealth AI Prompt Builder (Keywords & Blind Author Redaction)', () => {
  it('includes article keywords and category while strictly excluding author names and emails', () => {
    const sampleArticle = {
      trackingCode: 'mhealth7-03750449',
      articleType: 'Systematic Review',
      titleFa: 'اثربخشی مداخلات سلامت دیجیتال',
      title: 'Effectiveness of Digital Health Interventions',
      abstract: 'Introduction: NCDs require uninterrupted management.',
      category: { name: 'Crisis Resilience', nameFa: 'نقش سلامت همراه در مدیریت بحران‌ها' },
      keywords: [
        { keyword: { term: 'Telemedicine' } },
        { keyword: { term: 'Noncommunicable Diseases' } },
        { keyword: { term: 'Mobile Applications' } },
      ],
      authors: [{ firstName: 'Amirhossein', lastName: 'Abbaspour', email: 'secret-author@example.com' }],
      submitter: { firstName: 'Mohammad', lastName: 'Bahmani', email: 'submitter@example.com' },
    };

    expect(extractArticleKeywords(sampleArticle)).toEqual([
      'Telemedicine',
      'Noncommunicable Diseases',
      'Mobile Applications',
    ]);

    const { userPrompt } = buildMHealthPrompt(sampleArticle, 'systematic_review');

    expect(userPrompt).toContain('کلمات کلیدی: Telemedicine, Noncommunicable Diseases, Mobile Applications');
    expect(userPrompt).toContain('محور/موضوع مقاله: نقش سلامت همراه در مدیریت بحران‌ها');
    expect(userPrompt).not.toContain('Amirhossein');
    expect(userPrompt).not.toContain('Abbaspour');
    expect(userPrompt).not.toContain('Bahmani');
    expect(userPrompt).not.toContain('secret-author@example.com');
    expect(userPrompt).not.toContain('submitter@example.com');
  });
});
