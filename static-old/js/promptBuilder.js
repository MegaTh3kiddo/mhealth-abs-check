(function (global) {
  'use strict';

  function buildEvaluationPrompt(abstractItem, studyTypeKey) {
    const { Rubric } = global.MHealthApp;
    const typeInfo = Rubric.STUDY_TYPES[studyTypeKey] || Rubric.STUDY_TYPES.original;
    const criteria = Rubric.getCriteriaForType(typeInfo.key);

    const criteriaSpec = criteria
      .map(
        (c, i) =>
          `${i + 1}. id="${c.id}" | بخش="${c.section}" | معیار="${c.title}" | سقف نمره=${c.maxScore}`
      )
      .join('\n');

    const systemPrompt = [
      'شما داور علمی ارشد کنگره سلامت همراه هستید.',
      'وظیفه شما ارزیابی دقیق چکیده ارسالی بر اساس «چک‌لیست داوری چکیده‌های ارسالی» و بازگرداندن خروجی صرفاً در قالب JSON معتبر است.',
      'قوانین مهم:',
      '1. فقط و فقط یک آبجکت JSON معتبر برگردانید (بدون متن اضافه، بدون توضیح بیرون از JSON).',
      '2. برای هر معیار در criteria_scores، نمره awarded_score باید بین 0 تا max_score همان معیار باشد (اعداد اعشاری مثل 1.5 یا 2.5 مجاز است).',
      '3. اگر موردی در چکیده ذکر نشده، نمره 0 بدهید و status را "missing" بگذارید.',
      '4. اگر ناقص یا مبهم ذکر شده، نمره بینابین بدهید و status را "partial" بگذارید.',
      '5. در فیلد evidence شواهد کوتاهی از متن چکیده/عنوان/کلیدواژه بیاورید و در reason دلیل داوری را به فارسی بنویسید.',
      '6. مقدار total_score باید برابر با مجموع دقیق awarded_score تمام معیارها و حداکثر برابر با ceiling_score باشد.',
    ].join('\n');

    const jsonSchemaHint = `{
  "article_code": "${abstractItem.code}",
  "abstract_language": "فارسی | انگلیسی | دوزبانه",
  "congress_axis_relevance": {
    "relevant": true,
    "axis_description": "توضیح ارتباط با محور مقاله"
  },
  "study_type": {
    "key": "${typeInfo.key}",
    "label_fa": "${typeInfo.labelFa}",
    "matches_declared": true,
    "ceiling_score": ${typeInfo.maxScore}
  },
  "criteria_scores": [
    {
      "id": "شناسه معیار دقیقاً مطابق لیست",
      "section": "نام بخش",
      "title": "عنوان معیار",
      "max_score": 0,
      "awarded_score": 0,
      "status": "present | partial | missing",
      "reason": "توضیح فارسی دلیل نمره‌دهی",
      "evidence": "نقل‌قول کوتاه از چکیده یا عنوان"
    }
  ],
  "total_score": 0,
  "ceiling_score": ${typeInfo.maxScore},
  "percentage": 0,
  "summary": {
    "strengths": ["نقطه قوت ۱"],
    "weaknesses": ["نقطه ضعف ۱"],
    "recommendations": ["پیشنهاد اصلاحی ۱"],
    "overall_decision": "accept | minor_revision | major_revision | reject"
  }
}`;

    const userPrompt = [
      `نوع مطالعه مبنای داوری: ${typeInfo.labelFa} (key=${typeInfo.key}, سقف نمره=${typeInfo.maxScore})`,
      '',
      '--- مشخصات مقاله ---',
      `کد مقاله: ${abstractItem.code}`,
      `نویسنده مسئول: ${abstractItem.correspondingAuthor || '-'}`,
      `نویسندگان: ${abstractItem.authors || '-'}`,
      `نوع مطالعه اظهارشده توسط نویسنده: ${abstractItem.studyTypeDeclared || '-'}`,
      `محور/موضوع مقاله: ${abstractItem.topic || '-'}`,
      `عنوان فارسی: ${abstractItem.titleFa || '-'}`,
      `عنوان لاتین: ${abstractItem.titleEn || '-'}`,
      `کلمات کلیدی: ${abstractItem.keywords || '-'}`,
      '',
      '--- متن چکیده ---',
      abstractItem.abstractText || '(متن چکیده خالی است)',
      '',
      '--- معیارهای دقیق چک‌لیست برای نمره‌دهی ---',
      criteriaSpec,
      '',
      '--- قالب دقیق JSON خروجی ---',
      jsonSchemaHint,
    ].join('\n');

    return {
      systemPrompt,
      userPrompt,
      studyType: typeInfo,
      criteria,
    };
  }

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.PromptBuilder = {
    buildEvaluationPrompt,
  };
})(window);
