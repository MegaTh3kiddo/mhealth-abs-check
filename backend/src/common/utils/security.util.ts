import { BadRequestException } from '@nestjs/common';

/**
 * Neutralize CSV/Excel formula injection (CWE-1236) by prefixing cells
 * starting with =, +, -, @, \t, or \r with a single quote.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Validate file magic bytes against declared MIME type to prevent spoofed uploads.
 */
export function validateMagicBytes(buffer: Buffer, mimeType: string): void {
  if (!buffer || buffer.length < 4) {
    throw new BadRequestException('Empty or corrupt file');
  }
  const hex4 = buffer.subarray(0, 4).toString('hex').toLowerCase();
  const ascii4 = buffer.subarray(0, 4).toString('ascii');

  if (mimeType === 'application/pdf') {
    if (ascii4 !== '%PDF') {
      throw new BadRequestException('File signature does not match PDF (%PDF)');
    }
    return;
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/zip'
  ) {
    if (hex4 !== '504b0304' && hex4 !== '504b0506') {
      throw new BadRequestException('File signature does not match DOCX/ZIP (PK)');
    }
    return;
  }

  if (mimeType === 'application/msword') {
    if (hex4 !== 'd0cf11e0') {
      throw new BadRequestException('File signature does not match legacy DOC');
    }
    return;
  }

  if (mimeType === 'image/png') {
    if (hex4 !== '89504e47') {
      throw new BadRequestException('File signature does not match PNG');
    }
    return;
  }

  if (mimeType === 'image/jpeg') {
    if (!hex4.startsWith('ffd8ff')) {
      throw new BadRequestException('File signature does not match JPEG');
    }
    return;
  }

  throw new BadRequestException(`Unsupported MIME type: ${mimeType}`);
}

export function sanitizeFilename(name: string): string {
  return String(name || 'file')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
}
