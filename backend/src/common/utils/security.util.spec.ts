import { sanitizeFilename, sanitizeSpreadsheetCell, validateMagicBytes } from './security.util';

describe('Security Utilities', () => {
  it('neutralizes spreadsheet formula injection prefixes', () => {
    expect(sanitizeSpreadsheetCell('=CMD()')).toBe("'=CMD()");
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeSpreadsheetCell('Normal Title')).toBe('Normal Title');
  });

  it('validates PDF and DOCX magic bytes and rejects spoofed files', () => {
    expect(() => validateMagicBytes(Buffer.from('%PDF-1.4 test'), 'application/pdf')).not.toThrow();
    expect(() => validateMagicBytes(Buffer.from('MZ\x90\x00exe'), 'application/pdf')).toThrow();
    expect(() =>
      validateMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04]), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    ).not.toThrow();
  });

  it('sanitizes unsafe filenames', () => {
    expect(sanitizeFilename('../../evil/file name?.pdf')).toBe('.._.._evil_file_name_.pdf');
  });
});
