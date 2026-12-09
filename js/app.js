(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const { Config, ExcelParser, PromptBuilder, ApiClient, UI } = global.MHealthApp;

    const state = {
      abstracts: [],
      selectedIndex: -1,
      resultsByCode: {},
      isBusy: false,
    };

    const el = {
      endpoint: document.getElementById('api-endpoint'),
      model: document.getElementById('api-model'),
      apiKey: document.getElementById('api-key'),
      rememberApiKey: document.getElementById('remember-api-key'),
      btnToggleKey: document.getElementById('btn-toggle-key'),
      btnClearKey: document.getElementById('btn-clear-key'),
      apiKeyHint: document.getElementById('api-key-hint'),
      apiStatusBadge: document.getElementById('api-status-badge'),
      dropzone: document.getElementById('excel-dropzone'),
      fileInput: document.getElementById('excel-file-input'),
      uploadStatus: document.getElementById('upload-status'),
      fileCountBadge: document.getElementById('file-count-badge'),
      abstractList: document.getElementById('abstract-list'),
      abstractDetailBody: document.getElementById('abstract-detail-body'),
      overrideStudyType: document.getElementById('override-study-type'),
      btnEvaluateOne: document.getElementById('btn-evaluate-one'),
      btnEvaluateAll: document.getElementById('btn-evaluate-all'),
      btnExportJson: document.getElementById('btn-export-json'),
      btnCopyJson: document.getElementById('btn-copy-json'),
      btnDownloadJson: document.getElementById('btn-download-json'),
      evalBanner: document.getElementById('eval-banner'),
      tabScorecard: document.getElementById('tab-scorecard'),
      jsonOutput: document.getElementById('json-output'),
      promptPreview: document.getElementById('prompt-preview'),
    };

    function safeStorageGet(key) {
      try {
        return localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    }

    function safeStorageSet(key, val) {
      try {
        localStorage.setItem(key, val);
        return true;
      } catch (_) {
        return false;
      }
    }

    function safeStorageRemove(key) {
      try {
        localStorage.removeItem(key);
      } catch (_) {
        // ignore
      }
    }

    // بازیابی تنظیمات ذخیره‌شده
    const savedRemember = safeStorageGet(Config.STORAGE_KEYS.REMEMBER_KEY);
    const shouldRemember = savedRemember === null ? true : savedRemember === 'true';
    el.rememberApiKey.checked = shouldRemember;

    el.endpoint.value = safeStorageGet(Config.STORAGE_KEYS.ENDPOINT) || Config.DEFAULT_ENDPOINT;
    el.model.value = safeStorageGet(Config.STORAGE_KEYS.MODEL) || Config.DEFAULT_MODEL;
    el.apiKey.value = shouldRemember ? safeStorageGet(Config.STORAGE_KEYS.API_KEY) || '' : '';

    function updateApiKeyHint() {
      const hasKey = Boolean(el.apiKey.value.trim());
      if (!el.rememberApiKey.checked) {
        el.apiKeyHint.textContent = 'ذخیره‌سازی کلید غیرفعال است (فقط برای همین نشست).';
      } else if (hasKey) {
        el.apiKeyHint.textContent = 'کلید API در مرورگر ذخیره شد و در مراجعات بعدی بازیابی می‌شود.';
      } else {
        el.apiKeyHint.textContent = 'پس از وارد کردن کلید، به‌صورت خودکار در مرورگر ذخیره می‌شود.';
      }
    }

    const persistSettings = () => {
      safeStorageSet(Config.STORAGE_KEYS.ENDPOINT, el.endpoint.value.trim());
      safeStorageSet(Config.STORAGE_KEYS.MODEL, el.model.value.trim());
      safeStorageSet(Config.STORAGE_KEYS.REMEMBER_KEY, String(el.rememberApiKey.checked));
      if (el.rememberApiKey.checked) {
        const keyVal = el.apiKey.value.trim();
        if (keyVal) {
          safeStorageSet(Config.STORAGE_KEYS.API_KEY, keyVal);
        } else {
          safeStorageRemove(Config.STORAGE_KEYS.API_KEY);
        }
      } else {
        safeStorageRemove(Config.STORAGE_KEYS.API_KEY);
      }
      updateApiKeyHint();
    };

    [el.endpoint, el.model, el.apiKey].forEach((input) => {
      input.addEventListener('input', persistSettings);
      input.addEventListener('change', persistSettings);
    });
    el.rememberApiKey.addEventListener('change', persistSettings);

    el.btnToggleKey.addEventListener('click', () => {
      const isPassword = el.apiKey.type === 'password';
      el.apiKey.type = isPassword ? 'text' : 'password';
      el.btnToggleKey.textContent = isPassword ? 'مخفی' : 'نمایش';
    });

    el.btnClearKey.addEventListener('click', () => {
      el.apiKey.value = '';
      safeStorageRemove(Config.STORAGE_KEYS.API_KEY);
      updateApiKeyHint();
    });

    updateApiKeyHint();

    // مدیریت تب‌ها
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    function showBanner(element, type, message) {
      element.className = `status-banner ${type}`;
      element.textContent = message;
      element.classList.remove('hidden');
    }

    function hideBanner(element) {
      element.classList.add('hidden');
    }

    function getActiveStudyType(item) {
      if (item.selectedStudyType && item.selectedStudyType !== 'auto') {
        return item.selectedStudyType;
      }
      return item.detectedStudyType;
    }

    function updatePromptPreview() {
      const item = state.abstracts[state.selectedIndex];
      if (!item) {
        el.promptPreview.textContent = 'پرامپت پس از انتخاب چکیده نمایش داده می‌شود.';
        return;
      }
      const built = PromptBuilder.buildEvaluationPrompt(item, getActiveStudyType(item));
      el.promptPreview.textContent = `=== SYSTEM ===\n${built.systemPrompt}\n\n=== USER ===\n${built.userPrompt}`;
    }

    function syncResultViews() {
      const item = state.abstracts[state.selectedIndex];
      const result = item ? state.resultsByCode[item.code] : null;
      UI.renderScorecard(el.tabScorecard, result);
      el.jsonOutput.textContent = result ? JSON.stringify(result, null, 2) : '{}';
      el.btnCopyJson.disabled = !result;
      el.btnDownloadJson.disabled = !result;
      el.btnExportJson.disabled = Object.keys(state.resultsByCode).length === 0;
    }

    function selectAbstract(index) {
      state.selectedIndex = index;
      const item = state.abstracts[index];
      UI.renderAbstractList(el.abstractList, state.abstracts, state.selectedIndex, state.resultsByCode, selectAbstract);
      UI.renderAbstractDetail(el.abstractDetailBody, item);
      el.overrideStudyType.disabled = !item;
      el.overrideStudyType.value = item ? (item.selectedStudyType || item.detectedStudyType || 'auto') : 'auto';
      el.btnEvaluateOne.disabled = !item || state.isBusy;
      hideBanner(el.evalBanner);
      updatePromptPreview();
      syncResultViews();
    }

    el.overrideStudyType.addEventListener('change', () => {
      const item = state.abstracts[state.selectedIndex];
      if (item) {
        item.selectedStudyType = el.overrideStudyType.value;
      }
      updatePromptPreview();
    });

    async function handleFile(file) {
      if (!file) return;
      try {
        showBanner(el.uploadStatus, 'info', `در حال خواندن فایل ${file.name}...`);
        const parsed = await ExcelParser.parseWorkbookFile(file);
        state.abstracts = parsed.abstracts;
        state.selectedIndex = parsed.abstracts.length ? 0 : -1;
        state.resultsByCode = {};
        el.fileCountBadge.textContent = `${parsed.abstracts.length} مقاله`;
        showBanner(
          el.uploadStatus,
          'success',
          `فایل «${file.name}» با ${parsed.abstracts.length} چکیده معتبر بارگذاری شد.`
        );
        el.btnEvaluateAll.disabled = parsed.abstracts.length === 0;
        if (state.selectedIndex >= 0) {
          selectAbstract(0);
        } else {
          UI.renderAbstractList(el.abstractList, [], -1, {}, selectAbstract);
          UI.renderAbstractDetail(el.abstractDetailBody, null);
        }
      } catch (err) {
        showBanner(el.uploadStatus, 'error', err.message || 'خطا در پردازش فایل اکسل.');
      }
    }

    el.dropzone.addEventListener('click', () => el.fileInput.click());
    el.dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        el.fileInput.click();
      }
    });
    el.fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
    el.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.dropzone.classList.add('dragover');
    });
    el.dropzone.addEventListener('dragleave', () => el.dropzone.classList.remove('dragover'));
    el.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.dropzone.classList.remove('dragover');
      handleFile(e.dataTransfer.files[0]);
    });

    function setBusy(busy, badgeText) {
      state.isBusy = busy;
      el.btnEvaluateOne.disabled = busy || state.selectedIndex < 0;
      el.btnEvaluateAll.disabled = busy || state.abstracts.length === 0;
      el.apiStatusBadge.textContent = badgeText || (busy ? 'در حال پردازش...' : 'آماده');
      el.apiStatusBadge.className = `badge ${busy ? 'badge-info' : 'badge-neutral'}`;
    }

    async function evaluateItem(item, onProgress) {
      persistSettings();
      const built = PromptBuilder.buildEvaluationPrompt(item, getActiveStudyType(item));
      const result = await ApiClient.evaluateAbstract({
        endpoint: el.endpoint.value.trim(),
        apiKey: el.apiKey.value.trim(),
        model: el.model.value.trim(),
        systemPrompt: built.systemPrompt,
        userPrompt: built.userPrompt,
        studyType: built.studyType,
        onProgress,
      });
      state.resultsByCode[item.code] = result;
      return result;
    }

    el.btnEvaluateOne.addEventListener('click', async () => {
      const item = state.abstracts[state.selectedIndex];
      if (!item) return;
      setBusy(true, 'در حال داوری...');
      showBanner(el.evalBanner, 'info', `در حال ارسال چکیده ${item.code} به هوش مصنوعی...`);
      try {
        await evaluateItem(item, ({ phase, reasoningChars, contentChars, contentText }) => {
          if (phase === 'reasoning') {
            showBanner(el.evalBanner, 'info', `مدل در حال تحلیل چکیده ${item.code}... (${reasoningChars} کاراکتر)`);
          } else {
            showBanner(el.evalBanner, 'info', `در حال دریافت خروجی JSON چکیده ${item.code}... (${contentChars} کاراکتر)`);
            el.jsonOutput.textContent = contentText;
          }
        });
        showBanner(el.evalBanner, 'success', `ارزیابی چکیده ${item.code} با موفقیت انجام شد.`);
        UI.renderAbstractList(el.abstractList, state.abstracts, state.selectedIndex, state.resultsByCode, selectAbstract);
        syncResultViews();
      } catch (err) {
        showBanner(el.evalBanner, 'error', err.message || 'خطا در ارتباط با API.');
      } finally {
        setBusy(false, 'آماده');
      }
    });

    el.btnEvaluateAll.addEventListener('click', async () => {
      if (!state.abstracts.length) return;
      setBusy(true, 'داوری گروهی...');
      let done = 0;
      try {
        for (let i = 0; i < state.abstracts.length; i++) {
          const item = state.abstracts[i];
          const prefix = `مقاله ${i + 1} از ${state.abstracts.length} (${item.code})`;
          showBanner(el.evalBanner, 'info', `در حال ارسال ${prefix}...`);
          await evaluateItem(item, ({ phase, reasoningChars, contentChars }) => {
            const msg =
              phase === 'reasoning'
                ? `${prefix}: در حال تحلیل... (${reasoningChars} کاراکتر)`
                : `${prefix}: در حال دریافت JSON... (${contentChars} کاراکتر)`;
            showBanner(el.evalBanner, 'info', msg);
          });
          done += 1;
          UI.renderAbstractList(el.abstractList, state.abstracts, state.selectedIndex, state.resultsByCode, selectAbstract);
          syncResultViews();
        }
        showBanner(el.evalBanner, 'success', `ارزیابی همه ${done} مقاله با موفقیت کامل شد.`);
      } catch (err) {
        showBanner(el.evalBanner, 'error', `توقف در مقاله ${done + 1}: ${err.message}`);
      } finally {
        setBusy(false, 'آماده');
      }
    });

    function downloadJsonFile(filename, dataObj) {
      const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }

    el.btnCopyJson.addEventListener('click', async () => {
      const item = state.abstracts[state.selectedIndex];
      const result = item ? state.resultsByCode[item.code] : null;
      if (!result) return;
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      showBanner(el.evalBanner, 'success', 'خروجی JSON در کلیپ‌بورد کپی شد.');
    });

    el.btnDownloadJson.addEventListener('click', () => {
      const item = state.abstracts[state.selectedIndex];
      const result = item ? state.resultsByCode[item.code] : null;
      if (!result) return;
      downloadJsonFile(`${item.code}-evaluation.json`, result);
    });

    el.btnExportJson.addEventListener('click', () => {
      downloadJsonFile('mhealth-abstracts-evaluations.json', state.resultsByCode);
    });
  });
})(window);
