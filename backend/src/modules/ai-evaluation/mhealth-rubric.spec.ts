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

  it('uses updated ceilings for scoping_review (70) and interim_report (85)', () => {
    const scoping = buildMHealthPrompt({ trackingCode: 'S1', abstract: 'test' }, 'scoping_review');
    expect(scoping.typeInfo.maxScore).toBe(70);
    expect(scoping.userPrompt).toContain('سقف نمره=70');
    expect(scoping.userPrompt).toContain('id="introduction" | بخش="مقدمه" | معیار="مقدمه (بیان اهمیت موضوع)" | سقف نمره=6');

    const interim = buildMHealthPrompt({ trackingCode: 'I1', abstract: 'test' }, 'interim_report');
    expect(interim.typeInfo.maxScore).toBe(85);
    expect(interim.userPrompt).toContain('سقف نمره=85');
    expect(interim.userPrompt).toContain('سقف نمره=10');
    expect(interim.userPrompt).toContain('id="interim_progress" | بخش="پیشرفت فعلی" | معیار="پیشرفت فعلی و یافته‌های مقدماتی" | سقف نمره=20');
    expect(interim.userPrompt).toContain('id="keywords" | بخش="کلیدواژه‌ها" | معیار="کلید واژه" | سقف نمره=5');

    const eng = buildMHealthPrompt({ trackingCode: 'E1', abstract: 'test' }, 'engineering_ai');
    expect(eng.typeInfo.maxScore).toBe(100);
    expect(eng.userPrompt).toContain('سقف نمره=100');
    expect(eng.userPrompt).toContain('اصیل بودن مطالعه');
    expect(eng.userPrompt).toContain('اعتبارسنجی و ارزیابی عملکرد');
  });
});
