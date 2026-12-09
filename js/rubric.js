(function (global) {
  'use strict';

  /**
   * چک‌لیست رسمی داوری چکیده‌های ارسالی
   * مستخرج از فایل: چک لیست داوری چکیده های ارسالی.docx
   */
  const STUDY_TYPES = {
    original: {
      key: 'original',
      labelFa: 'اریجینال (اصیل)',
      maxScore: 100,
    },
    meta_analysis: {
      key: 'meta_analysis',
      labelFa: 'فراتحلیل (متا آنالیز)',
      maxScore: 80,
    },
    systematic_review: {
      key: 'systematic_review',
      labelFa: 'مروری سیستماتیک (نظام‌مند)',
      maxScore: 75,
    },
    scoping_review: {
      key: 'scoping_review',
      labelFa: 'مروری حوزه‌ای (اسکوپینگ)',
      maxScore: 71,
    },
  };

  const COMMON_HEAD_ITEMS = [
    {
      id: 'title_study_type',
      section: 'عنوان',
      title: 'تطابق عنوان با راهنمای ارسال مقاله: بیان نوع مطالعه',
      maxScore: 3,
    },
    {
      id: 'introduction',
      section: 'مقدمه',
      title: 'مقدمه (بیان اهمیت موضوع)',
      maxScore: 7,
    },
  ];

  const COMMON_TAIL_ITEMS = [
    {
      id: 'discussion_conclusion',
      section: 'نتیجه‌گیری و بحث',
      title: 'نتیجه‌گیری / بحث / تفسیر و بیان پیشنهادات',
      maxScore: 20,
    },
    {
      id: 'keywords',
      section: 'کلیدواژه‌ها',
      title: 'کلید واژه',
      maxScore: 5,
    },
  ];

  const REVIEW_METHODS_ITEMS = [
    { id: 'rev_study_type', section: 'متد (جمع ۳۰)', title: 'نوع مطالعه: مروری سیستماتیک یا حوزه‌ای یا فراتحلیل', maxScore: 2 },
    { id: 'rev_search_strategy', section: 'متد (جمع ۳۰)', title: 'سرچ استراتژی', maxScore: 5 },
    { id: 'rev_databases', section: 'متد (جمع ۳۰)', title: 'منابع مورد جستجو', maxScore: 5 },
    { id: 'rev_eligibility', section: 'متد (جمع ۳۰)', title: 'ضوابط ورود و خروج مقالات', maxScore: 5 },
    { id: 'rev_checklist', section: 'متد (جمع ۳۰)', title: 'ذکر چک‌لیست (پریزما و...)', maxScore: 5 },
    { id: 'rev_reviewers_count', section: 'متد (جمع ۳۰)', title: 'ذکر تعداد مرورگران مطالعات', maxScore: 3 },
    { id: 'rev_ai_usage', section: 'متد (جمع ۳۰)', title: 'نوع هوش مصنوعی مورد استفاده (یا تصریح عدم استفاده/شفافیت)', maxScore: 5 },
  ];

  const ORIGINAL_METHODS_ITEMS = [
    { id: 'orig_study_design', section: 'متد (جمع ۳۰)', title: 'مطالعه اریجینال (طراحی و نوع مطالعه اصیل)', maxScore: 7 },
    { id: 'orig_population', section: 'متد (جمع ۳۰)', title: 'جامعه آماری', maxScore: 2 },
    { id: 'orig_sample_size', section: 'متد (جمع ۳۰)', title: 'حجم نمونه', maxScore: 3 },
    { id: 'orig_sampling_method', section: 'متد (جمع ۳۰)', title: 'روش نمونه‌گیری', maxScore: 5 },
    { id: 'orig_eligibility', section: 'متد (جمع ۳۰)', title: 'ضوابط ورود و خروج', maxScore: 2 },
    { id: 'orig_tools', section: 'متد (جمع ۳۰)', title: 'ابزار مورد استفاده', maxScore: 3 },
    { id: 'orig_procedure', section: 'متد (جمع ۳۰)', title: 'روش اجرا', maxScore: 5 },
    { id: 'orig_statistics', section: 'متد (جمع ۳۰)', title: 'نرم‌افزار و روش آماری', maxScore: 3 },
  ];

  const RESULTS_ITEMS_BY_TYPE = {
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

  function getCriteriaForType(studyTypeKey) {
    const type = STUDY_TYPES[studyTypeKey] ? studyTypeKey : 'original';
    const methods = type === 'original' ? ORIGINAL_METHODS_ITEMS : REVIEW_METHODS_ITEMS;
    const results = RESULTS_ITEMS_BY_TYPE[type];
    return [...COMMON_HEAD_ITEMS, ...methods, ...results, ...COMMON_TAIL_ITEMS];
  }

  function matchStudyTypeText(text) {
    const normalized = String(text || '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\u200c/g, ' ')
      .toLowerCase();
    if (!normalized) return null;

    if (/meta-analysis|meta analysis|فراتحلیل|متا آنالیز|متاآنالیز/.test(normalized)) {
      return 'meta_analysis';
    }
    if (/scoping review|مروری حوزه|اسکوپینگ/.test(normalized)) {
      return 'scoping_review';
    }
    if (/systematic review|مروری نظام|مروری سیستماتیک|مرور نظام/.test(normalized)) {
      return 'systematic_review';
    }
    if (/original|observational|trial|cohort|cross-sectional|اصیل|اریجینال|مشاهده/.test(normalized)) {
      return 'original';
    }
    return null;
  }

  function detectStudyType(declaredType, titleFa, titleEn, abstractText) {
    return (
      matchStudyTypeText(declaredType) ||
      matchStudyTypeText([titleFa, titleEn, abstractText].filter(Boolean).join(' ')) ||
      'original'
    );
  }

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.Rubric = {
    STUDY_TYPES,
    getCriteriaForType,
    detectStudyType,
  };
})(window);
