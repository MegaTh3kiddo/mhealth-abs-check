(function (global) {
  'use strict';

  function extractJsonFromText(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      throw new Error('پاسخ مدل خالی است.');
    }

    try {
      return JSON.parse(trimmed);
    } catch (_) {
      // ادامه برای استخراج JSON از داخل بلاک کد مارک‌داون
    }

    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      try {
        return JSON.parse(fenceMatch[1].trim());
      } catch (_) {
        // ادامه
      }
    }

    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = trimmed.slice(firstBrace, lastBrace + 1);
      return JSON.parse(candidate);
    }

    throw new Error('پاسخ مدل در قالب JSON معتبر نبود.');
  }

  function normalizeScores(parsedJson, studyTypeInfo) {
    if (!parsedJson || typeof parsedJson !== 'object') {
      return parsedJson;
    }
    const items = Array.isArray(parsedJson.criteria_scores) ? parsedJson.criteria_scores : [];
    const sum = items.reduce((acc, item) => acc + (Number(item.awarded_score) || 0), 0);
    const ceiling = Number(parsedJson.ceiling_score) || studyTypeInfo.maxScore;

    parsedJson.ceiling_score = ceiling;
    parsedJson.total_score = Math.round(sum * 100) / 100;
    parsedJson.percentage = ceiling > 0 ? Math.round((parsedJson.total_score / ceiling) * 1000) / 10 : 0;
    return parsedJson;
  }

  function normalizeModelForEndpoint(endpoint, model) {
    const cleanModel = String(model || '').trim();
    if (String(endpoint || '').includes('api.gapgpt.ir') && cleanModel === 'deepseek-v4.1-flash') {
      return 'gapgpt-deepseek-v4.1-flash';
    }
    return cleanModel;
  }

  async function evaluateAbstract({ endpoint, apiKey, model, systemPrompt, userPrompt, studyType }) {
    const { Config } = global.MHealthApp;
    if (!apiKey) {
      throw new Error('لطفاً کلید API (Bearer Token) را وارد کنید.');
    }

    const resolvedModel = normalizeModelForEndpoint(endpoint, model);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), Config.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: resolvedModel,
          temperature: Config.TEMPERATURE,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      const responseText = await response.text();
      let payload;
      try {
        payload = JSON.parse(responseText);
      } catch (_) {
        throw new Error(`پاسخ غیرمنتظره از سرور (HTTP ${response.status}): ${responseText.slice(0, 220)}`);
      }

      if (!response.ok) {
        const errMsg = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
        throw new Error(`خطای API: ${errMsg}`);
      }

      const content = payload?.choices?.[0]?.message?.content;
      const parsedJson = extractJsonFromText(content);
      return normalizeScores(parsedJson, studyType);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('زمان انتظار برای پاسخ سرور به پایان رسید (Timeout). لطفاً نام مدل و اتصال اینترنت را بررسی کنید.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.ApiClient = {
    evaluateAbstract,
  };
})(window);
