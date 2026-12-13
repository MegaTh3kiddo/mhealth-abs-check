(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    switch (status) {
      case 'present':
        return '<span class="badge badge-success">موجود</span>';
      case 'partial':
        return '<span class="badge badge-warning">ناقص</span>';
      case 'missing':
        return '<span class="badge badge-danger">ناموجود</span>';
      default:
        return `<span class="badge badge-neutral">${escapeHtml(status || '-')}</span>`;
    }
  }

  function decisionLabel(decision) {
    const map = {
      accept: { text: 'پذیرش', cls: 'badge-success' },
      minor_revision: { text: 'اصلاح جزئی', cls: 'badge-info' },
      major_revision: { text: 'اصلاح کلی', cls: 'badge-warning' },
      reject: { text: 'رد', cls: 'badge-danger' },
    };
    const item = map[decision] || { text: decision || '-', cls: 'badge-neutral' };
    return `<span class="badge ${item.cls}">${escapeHtml(item.text)}</span>`;
  }

  function renderAbstractList(container, abstracts, selectedIndex, resultsByCode, onSelect) {
    if (!abstracts.length) {
      container.innerHTML = '<div class="empty-state">مقاله‌ای در فایل یافت نشد.</div>';
      return;
    }

    container.innerHTML = abstracts
      .map((item, idx) => {
        const res = resultsByCode[item.code];
        const scoreBadge = res
          ? `<span class="badge badge-success">${res.total_score} / ${res.ceiling_score}</span>`
          : '<span class="badge badge-neutral">در انتظار</span>';
        const activeCls = idx === selectedIndex ? 'active' : '';
        const title = item.titleFa || item.titleEn || '(بدون عنوان)';

        return `
          <div class="abstract-item ${activeCls}" data-index="${idx}">
            <div class="abstract-item-top">
              <span class="abstract-code">${escapeHtml(item.code)}</span>
              ${scoreBadge}
            </div>
            <div class="abstract-title">${escapeHtml(title)}</div>
            <div class="abstract-meta-line">
              <span>${escapeHtml(item.correspondingAuthor || '-')}</span>
              <span>${escapeHtml(item.studyTypeDeclared || '-')}</span>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.abstract-item').forEach((el) => {
      el.addEventListener('click', () => {
        onSelect(Number(el.dataset.index));
      });
    });
  }

  function renderAbstractDetail(container, item) {
    if (!item) {
      container.innerHTML =
        '<div class="empty-state">یک چکیده را از فهرست سمت راست انتخاب کنید تا جزئیات آن نمایش داده شود.</div>';
      return;
    }

    const isMostlyLatin = /^[A-Za-z0-9\s.,:;()\-–—]+$/.test((item.abstractText || '').slice(0, 60));

    container.innerHTML = `
      <div class="meta-grid">
        <div class="meta-box">
          <div class="meta-label">کد مقاله</div>
          <div class="meta-value input-ltr">${escapeHtml(item.code)}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">نویسنده مسئول</div>
          <div class="meta-value">${escapeHtml(item.correspondingAuthor || '-')}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">نوع مطالعه اظهارشده</div>
          <div class="meta-value">${escapeHtml(item.studyTypeDeclared || '-')}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">محور / موضوع مقاله</div>
          <div class="meta-value">${escapeHtml(item.topic || '-')}</div>
        </div>
      </div>

      <div class="form-group">
        <label>عنوان فارسی</label>
        <div class="meta-box">${escapeHtml(item.titleFa || '-')}</div>
      </div>

      <div class="form-group">
        <label>عنوان لاتین</label>
        <div class="meta-box input-ltr">${escapeHtml(item.titleEn || '-')}</div>
      </div>

      <div class="form-group">
        <label>کلمات کلیدی</label>
        <div class="meta-box input-ltr">${escapeHtml(item.keywords || '-')}</div>
      </div>

      <div class="form-group" style="margin-bottom: 0;">
        <label>متن چکیده</label>
        <div class="abstract-text-box ${isMostlyLatin ? 'ltr' : ''}">${escapeHtml(item.abstractText || '-')}</div>
      </div>
    `;
  }

  function renderScorecard(container, result) {
    if (!result) {
      container.innerHTML = '<div class="empty-state">هنوز ارزیابی برای این چکیده انجام نشده است.</div>';
      return;
    }

    const items = Array.isArray(result.criteria_scores) ? result.criteria_scores : [];
    const rowsHtml = items
      .map(
        (c) => `
        <tr>
          <td>${escapeHtml(c.section)}</td>
          <td><strong>${escapeHtml(c.title)}</strong></td>
          <td><strong>${escapeHtml(c.awarded_score)}</strong> / ${escapeHtml(c.max_score)}</td>
          <td>${statusBadge(c.status)}</td>
          <td>
            <div>${escapeHtml(c.reason || '-')}</div>
            ${c.evidence ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">شاهد: ${escapeHtml(c.evidence)}</div>` : ''}
          </td>
        </tr>
      `
      )
      .join('');

    const summary = result.summary || {};
    const listHtml = (arr) =>
      Array.isArray(arr) && arr.length
        ? `<ul style="margin:4px 0 0;padding-right:18px;">${arr.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
        : '<div style="color:var(--text-muted)">موردی ثبت نشده</div>';

    container.innerHTML = `
      <div class="score-summary-bar">
        <div class="score-stat">
          <div class="score-stat-label">نمره کل</div>
          <div class="score-stat-value">${escapeHtml(result.total_score)} / ${escapeHtml(result.ceiling_score)}</div>
        </div>
        <div class="score-stat">
          <div class="score-stat-label">درصد تحقق</div>
          <div class="score-stat-value">${escapeHtml(result.percentage)}%</div>
        </div>
        <div class="score-stat">
          <div class="score-stat-label">نوع مطالعه مبنا</div>
          <div class="score-stat-value" style="font-size:14px;">${escapeHtml(result.study_type?.label_fa || '-')}</div>
        </div>
        <div class="score-stat">
          <div class="score-stat-label">پیشنهاد داوری</div>
          <div style="margin-top:6px;">${decisionLabel(summary.overall_decision)}</div>
        </div>
      </div>

      <div class="rubric-table-wrap">
        <table class="rubric-table">
          <thead>
            <tr>
              <th>بخش</th>
              <th>معیار چک‌لیست</th>
              <th>نمره</th>
              <th>وضعیت</th>
              <th>توضیح و شاهد</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="two-col-grid" style="margin-top:14px;">
        <div class="meta-box">
          <div class="meta-label">نقاط قوت</div>
          ${listHtml(summary.strengths)}
        </div>
        <div class="meta-box">
          <div class="meta-label">نقاط ضعف</div>
          ${listHtml(summary.weaknesses)}
        </div>
      </div>
      <div class="meta-box" style="margin-top:10px;">
        <div class="meta-label">پیشنهادهای اصلاحی</div>
        ${listHtml(summary.recommendations)}
      </div>
    `;
  }

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.UI = {
    renderAbstractList,
    renderAbstractDetail,
    renderScorecard,
  };
})(window);
