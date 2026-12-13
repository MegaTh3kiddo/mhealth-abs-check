(function (global) {
  'use strict';

  function normalizePersianKey(str) {
    return String(str || '')
      .trim()
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ');
  }

  const COLUMN_ALIASES = {
    rowNumber: ['ردیف'],
    code: ['کد مقاله'],
    correspondingAuthor: ['نویسنده مقاله', 'نویسنده مسئول'],
    email: ['پست الکترونیک', 'ایمیل'],
    mobile: ['موبایل', 'تلفن همراه'],
    titleFa: ['عنوان', 'عنوان فارسی'],
    studyTypeDeclared: ['نوع مطالعه را انتخاب کنید', 'نوع مطالعه'],
    status: ['وضعیت مقاله', 'وضعیت'],
    date: ['تاریخ مقاله', 'تاریخ'],
    topic: ['موضوع مقاله', 'محور مقاله', 'محور'],
    keywords: ['کلمات کلیدی', 'کلید واژه', 'کلیدواژه'],
    titleEn: ['عنوان لاتین', 'عنوان انگلیسی'],
    abstractText: ['متن چکیده', 'چکیده'],
    authors: ['نویسندگان'],
    authorEmails: ['ایمیل نویسندگان'],
  };

  function buildHeaderMap(rawHeaders) {
    const map = {};
    const normalizedHeaders = rawHeaders.map((h) => normalizePersianKey(h));

    Object.entries(COLUMN_ALIASES).forEach(([field, aliases]) => {
      const normalizedAliases = aliases.map(normalizePersianKey);
      const idx = normalizedHeaders.findIndex((h) => normalizedAliases.includes(h));
      if (idx !== -1) {
        map[field] = rawHeaders[idx];
      }
    });
    return map;
  }

  function parseWorkbookFile(file) {
    return new Promise((resolve, reject) => {
      if (!global.XLSX) {
        reject(new Error('کتابخانه SheetJS (XLSX) بارگذاری نشده است.'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('خطا در خواندن فایل از سیستم.'));
      reader.onload = (event) => {
        try {
          const data = new Uint8Array(event.target.result);
          const workbook = global.XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            reject(new Error('فایل اکسل هیچ شیتی ندارد.'));
            return;
          }

          const sheet = workbook.Sheets[firstSheetName];
          const rows = global.XLSX.utils.sheet_to_json(sheet, { defval: '' });
          if (!rows.length) {
            reject(new Error('شیت اول فایل اکسل خالی است.'));
            return;
          }

          const rawHeaders = Object.keys(rows[0]);
          const headerMap = buildHeaderMap(rawHeaders);

          const abstracts = rows
            .map((row, index) => {
              const getVal = (field) => {
                const key = headerMap[field];
                return key ? String(row[key] ?? '').trim() : '';
              };

              const item = {
                index,
                rowNumber: getVal('rowNumber') || String(index + 1),
                code: getVal('code') || `ABS-${index + 1}`,
                correspondingAuthor: getVal('correspondingAuthor'),
                email: getVal('email'),
                mobile: getVal('mobile'),
                titleFa: getVal('titleFa'),
                titleEn: getVal('titleEn'),
                studyTypeDeclared: getVal('studyTypeDeclared'),
                status: getVal('status'),
                date: getVal('date'),
                topic: getVal('topic'),
                keywords: getVal('keywords'),
                abstractText: getVal('abstractText'),
                authors: getVal('authors'),
                authorEmails: getVal('authorEmails'),
                rawRow: row,
              };

              item.detectedStudyType = global.MHealthApp.Rubric.detectStudyType(
                item.studyTypeDeclared,
                item.titleFa,
                item.titleEn,
                item.abstractText
              );
              return item;
            })
            .filter((item) => item.titleFa || item.titleEn || item.abstractText);

          resolve({
            sheetName: firstSheetName,
            totalRows: rows.length,
            abstracts,
          });
        } catch (err) {
          reject(err);
        }
      };

      reader.readAsArrayBuffer(file);
    });
  }

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.ExcelParser = {
    parseWorkbookFile,
  };
})(window);
