export const MHEALTH_STUDY_TYPES: Record<string, { key: string; labelFa: string; maxScore: number }> = {
  original: { key: 'original', labelFa: 'اریجینال (اصیل)', maxScore: 100 },
  interim_report: { key: 'interim_report', labelFa: 'گزارش پیشرفت (مقدماتی) مطالعه اصیل', maxScore: 85 },
  meta_analysis: { key: 'meta_analysis', labelFa: 'فراتحلیل (متا آنالیز)', maxScore: 80 },
  systematic_review: { key: 'systematic_review', labelFa: 'مروری سیستماتیک (نظام‌مند)', maxScore: 75 },
  scoping_review: { key: 'scoping_review', labelFa: 'مروری حوزه‌ای (اسکوپینگ)', maxScore: 70 },
  engineering_ai: { key: 'engineering_ai', labelFa: 'مهندسی و هوش مصنوعی', maxScore: 100 },
};

const COMMON_HEAD = [
  { id: 'title_study_type', section: 'عنوان', title: 'تطابق عنوان با راهنمای ارسال مقاله: بیان نوع مطالعه', maxScore: 3 },
  { id: 'introduction', section: 'مقدمه', title: 'مقدمه (بیان اهمیت موضوع)', maxScore: 7 },
];

const SCOPING_HEAD = [
  { id: 'title_study_type', section: 'عنوان', title: 'تطابق عنوان با راهنمای ارسال مقاله: بیان نوع مطالعه', maxScore: 3 },
  { id: 'introduction', section: 'مقدمه', title: 'مقدمه (بیان اهمیت موضوع)', maxScore: 6 },
];

const INTERIM_CRITERIA = [
  { id: 'interim_title', section: 'عنوان', title: 'عنوان و بیان مقدماتی بودن مطالعه', maxScore: 5 },
  { id: 'introduction', section: 'مقدمه', title: 'مقدمه، اهمیت موضوع و ضرورت اجرا', maxScore: 10 },
  { id: 'interim_methods', section: 'متد', title: 'شفافیت روش اجرا، جامعه و طراحی مطالعه', maxScore: 25 },
  { id: 'interim_progress', section: 'پیشرفت فعلی', title: 'پیشرفت فعلی و یافته‌های مقدماتی', maxScore: 20 },
  { id: 'interim_impact', section: 'پیامدها و گام‌های بعدی', title: 'پیامدهای مورد انتظار، گام‌های بعدی و امکان‌سنجی', maxScore: 20 },
  { id: 'keywords', section: 'کلیدواژه‌ها', title: 'کلید واژه', maxScore: 5 },
];

const ENGINEERING_CRITERIA = [
  { id: 'eng_originality', section: 'اصالت', title: 'اصیل بودن مطالعه', maxScore: 20 },
  { id: 'eng_innovation', section: 'نوآوری', title: 'نوآوری و خلاقیت علمی و فناورانه', maxScore: 20 },
  { id: 'eng_methodology', section: 'روش‌شناسی فنی', title: 'روش‌شناسی و طراحی فنی', maxScore: 20 },
  { id: 'eng_validation', section: 'اعتبارسنجی', title: 'اعتبارسنجی و ارزیابی عملکرد', maxScore: 20 },
  { id: 'eng_results', section: 'نتایج', title: 'کیفیت نتایج و تحلیل داده‌ها', maxScore: 5 },
  { id: 'eng_applicability', section: 'کاربردپذیری', title: 'قابلیت کاربرد، توسعه‌پذیری و پیاده‌سازی', maxScore: 5 },
  { id: 'eng_writing', section: 'نگارش', title: 'کیفیت نگارش و ساختار چکیده', maxScore: 5 },
  { id: 'keywords', section: 'کلیدواژه‌ها', title: 'کلیدواژه‌ها', maxScore: 5 },
];

const COMMON_TAIL = [
  { id: 'discussion_conclusion', section: 'نتیجه‌گیری و بحث', title: 'نتیجه‌گیری / بحث / تفسیر و بیان پیشنهادات', maxScore: 20 },
  { id: 'keywords', section: 'کلیدواژه‌ها', title: 'کلید واژه', maxScore: 5 },
];

const REVIEW_METHODS = [
  { id: 'rev_study_type', section: 'متد (جمع ۳۰)', title: 'نوع مطالعه: مروری سیستماتیک یا حوزه‌ای یا فراتحلیل', maxScore: 2 },
  { id: 'rev_search_strategy', section: 'متد (جمع ۳۰)', title: 'سرچ استراتژی', maxScore: 5 },
  { id: 'rev_databases', section: 'متد (جمع ۳۰)', title: 'منابع مورد جستجو', maxScore: 5 },
  { id: 'rev_eligibility', section: 'متد (جمع ۳۰)', title: 'ضوابط ورود و خروج مقالات', maxScore: 5 },
  { id: 'rev_checklist', section: 'متد (جمع ۳۰)', title: 'ذکر چک‌لیست (پریزما و...)', maxScore: 5 },
  { id: 'rev_reviewers_count', section: 'متد (جمع ۳۰)', title: 'ذکر تعداد مرورگران مطالعات', maxScore: 3 },
  { id: 'rev_ai_usage', section: 'متد (جمع ۳۰)', title: 'نوع هوش مصنوعی مورد استفاده (یا تصریح عدم استفاده/شفافیت)', maxScore: 5 },
];

const ORIGINAL_METHODS = [
  { id: 'orig_study_design', section: 'متد (جمع ۳۰)', title: 'مطالعه اریجینال (طراحی و نوع مطالعه اصیل)', maxScore: 7 },
  { id: 'orig_population', section: 'متد (جمع ۳۰)', title: 'جامعه آماری', maxScore: 2 },
  { id: 'orig_sample_size', section: 'متد (جمع ۳۰)', title: 'حجم نمونه', maxScore: 3 },
  { id: 'orig_sampling_method', section: 'متد (جمع ۳۰)', title: 'روش نمونه‌گیری', maxScore: 5 },
  { id: 'orig_eligibility', section: 'متد (جمع ۳۰)', title: 'ضوابط ورود و خروج', maxScore: 2 },
  { id: 'orig_tools', section: 'متد (جمع ۳۰)', title: 'ابزار مورد استفاده', maxScore: 3 },
  { id: 'orig_procedure', section: 'متد (جمع ۳۰)', title: 'روش اجرا', maxScore: 5 },
  { id: 'orig_statistics', section: 'متد (جمع ۳۰)', title: 'نرم‌افزار و روش آماری', maxScore: 3 },
];

const RESULTS_BY_TYPE: Record<string, Array<{ id: string; section: string; title: string; maxScore: number }>> = {
  original: [
    { id: 'orig_key_findings', section: 'نتایج / یافته‌ها (جمع ۳۵)', title: 'ذکر یافته‌های کلیدی با ارقام و درصد', maxScore: 15 },
    { id: 'orig_stat_comparisons', section: 'نتایج / یافته‌ها (جمع ۳۵)', title: 'ذکر مقایسه‌های آماری مهم با فاصله اطمینان و پی‌والیو', maxScore: 20 },
  ],
  meta_analysis: [
    { id: 'pico_p', section: 'نتایج / یافته‌ها (سقف ۱۵)', title: 'جمعیت مورد مطالعه (P)', maxScore: 2.5 },
    { id: 'pico_i', section: 'نتایج / یافته‌ها (سقف ۱۵)', title: 'نوع مداخله (I)', maxScore: 2.5 },
    { id: 'pico_c', section: 'نتایج / یافته‌ها (سقف ۱۵)', title: 'مقایسه (C)', maxScore: 2.5 },
    { id: 'pico_o', section: 'نتایج / یافته‌ها (سقف ۱۵)', title: 'یافته‌ها (O)', maxScore: 2.5 },
    { id: 'meta_stat', section: 'نتایج / یافته‌ها (سقف ۱۵)', title: 'فراتحلیل آماری', maxScore: 5 },
  ],
  systematic_review: [
    { id: 'pico_p', section: 'نتایج / یافته‌ها (سقف ۱۰)', title: 'جمعیت مورد مطالعه (P)', maxScore: 2.5 },
    { id: 'pico_i', section: 'نتایج / یافته‌ها (سقف ۱۰)', title: 'نوع مداخله (I)', maxScore: 2.5 },
    { id: 'pico_c', section: 'نتایج / یافته‌ها (سقف ۱۰)', title: 'مقایسه (C)', maxScore: 2.5 },
    { id: 'pico_o', section: 'نتایج / یافته‌ها (سقف ۱۰)', title: 'یافته‌ها (O)', maxScore: 2.5 },
  ],
  scoping_review: [
    { id: 'pcc_p', section: 'نتایج / یافته‌ها (سقف ۶)', title: 'جمعیت (P)', maxScore: 1.5 },
    { id: 'pcc_concept', section: 'نتایج / یافته‌ها (سقف ۶)', title: 'مفهوم (Concept)', maxScore: 1.5 },
    { id: 'pcc_context', section: 'نتایج / یافته‌ها (سقف ۶)', title: 'زمینه (Context)', maxScore: 1.5 },
    { id: 'pcc_sources', section: 'نتایج / یافته‌ها (سقف ۶)', title: 'منابع شواهد (Evidence sources)', maxScore: 1.5 },
  ],
};

export function detectMHealthStudyType(declared?: string | null, title?: string | null, abstract?: string | null): string {
  const match = (txt?: string | null) => {
    const s = String(txt || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
    if (!s) return null;
    if (/meta-analysis|meta analysis|فراتحلیل|متا آنالیز|متاآنالیز/.test(s)) return 'meta_analysis';
    if (/scoping review|مروری حوزه|اسکوپینگ/.test(s)) return 'scoping_review';
    if (/systematic review|مروری نظام|مروری سیستماتیک|مرور نظام/.test(s)) return 'systematic_review';
    if (/interim|preliminary|به اتمام نرسیده|گزارش پیشرفت|گزارش مقدماتی/.test(s)) return 'interim_report';
    if (/original|observational|trial|cohort|اصیل|اریجینال/.test(s)) return 'original';
    return null;
  };
  return match(declared) || match(`${title || ''} ${abstract || ''}`) || 'original';
}

export function extractArticleKeywords(article: any): string[] {
  if (!article) return [];
  if (Array.isArray(article.keywords)) {
    return article.keywords
      .map((k: any) => (typeof k === 'string' ? k : k?.keyword?.term || k?.term || ''))
      .map((s: string) => s.trim())
      .filter(Boolean);
  }
  if (typeof article.keywords === 'string') {
    return article.keywords
      .replace(/^keywords?\s*:\s*/i, '')
      .split(/[,،;؛]+/)
      .map((s: string) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function buildMHealthPrompt(article: any, studyTypeKey: string, customSystemPrompt?: string | null) {
  const typeInfo = MHEALTH_STUDY_TYPES[studyTypeKey] || MHEALTH_STUDY_TYPES.original;
  const criteria =
    typeInfo.key === 'interim_report'
      ? INTERIM_CRITERIA
      : typeInfo.key === 'engineering_ai'
        ? ENGINEERING_CRITERIA
        : [
            ...(typeInfo.key === 'scoping_review' ? SCOPING_HEAD : COMMON_HEAD),
            ...(typeInfo.key === 'original' ? ORIGINAL_METHODS : REVIEW_METHODS),
            ...RESULTS_BY_TYPE[typeInfo.key],
            ...COMMON_TAIL,
          ];

  const criteriaSpec = criteria
    .map((c, i) => `${i + 1}. id="${c.id}" | بخش="${c.section}" | معیار="${c.title}" | سقف نمره=${c.maxScore}`)
    .join('\n');

  const keywordsList = extractArticleKeywords(article);
  const keywordsLine = keywordsList.length > 0 ? keywordsList.join(', ') : '-';
  const topicLine = article.category?.nameFa || article.category?.name || '-';

  const systemPrompt =
    customSystemPrompt?.trim() ||
    [
      'شما داور علمی ارشد کنگره سلامت همراه هستید.',
      'وظیفه شما ارزیابی دقیق چکیده ارسالی بر اساس «چک‌لیست داوری چکیده‌های ارسالی» و بازگرداندن خروجی صرفاً در قالب JSON معتبر است.',
      'قوانین مهم:',
      '1. فقط و فقط یک آبجکت JSON معتبر برگردانید (بدون متن اضافه، بدون توضیح بیرون از JSON).',
      '2. برای هر معیار در criteria_scores، نمره awarded_score باید بین 0 تا max_score همان معیار باشد (اعداد اعشاری مجاز است).',
      '3. اگر موردی در چکیده ذکر نشده، نمره 0 بدهید و status را "missing" بگذارید.',
      '4. اگر ناقص یا مبهم ذکر شده، نمره بینابین بدهید و status را "partial" بگذارید.',
      '5. در فیلد evidence شواهد کوتاهی از متن چکیده/عنوان/کلیدواژه بیاورید و در reason دلیل داوری را به فارسی بنویسید.',
      '6. مقدار total_score باید برابر با مجموع دقیق awarded_score تمام معیارها و حداکثر برابر با ceiling_score باشد.',
      '7. بررسی تطابق نوع مطالعه (بسیار مهم): عنوان فارسی، عنوان لاتین، کلیدواژه‌ها و متن چکیده را با «نوع مطالعه اظهارشده توسط نویسنده» مقایسه کنید. اگر نوع مطالعه واقعی مقاله با نوع مطالعه اظهارشده همخوانی ندارد (مثلاً نویسنده پژوهش اصیل انتخاب کرده اما متن مرور نظام‌مند، مرور حوزه‌ای، مرور روایتی، پروتکل یا فراتحلیل است یا بالعکس)، حتماً matches_declared را false بگذارید، نوع واقعی را در detected_study_type_key و detected_study_type_label_fa بنویسید و دلیل دقیق عدم تطابق را در mismatch_reason به فارسی توضیح دهید. در صورت تطابق، matches_declared را true و mismatch_reason را رشته خالی بگذارید.',
    ].join('\n');

  // Note: Author names, emails, and submitter identity are intentionally EXCLUDED for blind review & privacy.
  const userPrompt = [
    `نوع مطالعه مبنای داوری: ${typeInfo.labelFa} (key=${typeInfo.key}, سقف نمره=${typeInfo.maxScore})`,
    '',
    '--- مشخصات مقاله (بدون اطلاعات هویتی نویسندگان) ---',
    `کد مقاله: ${article.trackingCode || '-'}`,
    `نوع مطالعه اظهارشده: ${article.articleType || '-'}`,
    `محور/موضوع مقاله: ${topicLine}`,
    `عنوان فارسی: ${article.titleFa || '-'}`,
    `عنوان لاتین: ${article.title || '-'}`,
    `کلمات کلیدی: ${keywordsLine}`,
    '',
    '--- متن چکیده ---',
    `${article.abstract || '-'}`,
    '',
    '--- معیارهای دقیق چک‌لیست برای نمره‌دهی ---',
    criteriaSpec,
    '',
    `JSON خروجی مورد انتظار با فیلدهای: article_code, study_type ({key, label_fa, ceiling_score, matches_declared, detected_study_type_key, detected_study_type_label_fa, mismatch_reason}), criteria_scores ([{id, section, title, max_score, awarded_score, status, reason, evidence}]), total_score, ceiling_score (${typeInfo.maxScore}), percentage, summary ({strengths, weaknesses, recommendations, overall_decision}).`,
  ].join('\n');

  return { systemPrompt, userPrompt, typeInfo };
}
