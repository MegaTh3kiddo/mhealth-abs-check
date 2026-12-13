import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import { randomUUID } from 'crypto';
import { sha256Hex } from '../common/utils/crypto.util';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/zip',
  'image/png',
  'image/jpeg',
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: Minio.Client;
  private bucket: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = this.config.get<string>('MINIO_BUCKET', 'academic-files');
    this.client = new Minio.Client({
      endPoint: this.config.get<string>('MINIO_ENDPOINT', 'localhost'),
      port: Number(this.config.get<string>('MINIO_PORT', '9000')),
      useSSL: this.config.get<string>('MINIO_USE_SSL', 'false') === 'true',
      accessKey: this.config.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
      secretKey: this.config.get<string>('MINIO_SECRET_KEY', 'minioadmin_secret_change_me'),
    });
  }

  async onModuleInit() {
    try {
      const exists = await this.client.bucketExists(this.bucket);
      if (!exists) {
        await this.client.makeBucket(this.bucket, 'us-east-1');
        this.logger.log(`Created private MinIO bucket: ${this.bucket}`);
      }
    } catch (err) {
      this.logger.warn(`MinIO bucket check skipped/failed on startup: ${(err as Error).message}`);
    }
  }

  validateFile(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('File exceeds maximum allowed size of 25MB');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);
    }
  }

  async uploadPrivateFile(tenantId: string, folder: string, file: Express.Multer.File) {
    this.validateFile(file);
    const ext = file.originalname.includes('.') ? `.${file.originalname.split('.').pop()}` : '';
    const storageKey = `${tenantId}/${folder}/${randomUUID()}${ext}`;
    const sha256 = sha256Hex(file.buffer);

    await this.client.putObject(this.bucket, storageKey, file.buffer, file.size, {
      'Content-Type': file.mimetype,
      'X-Amz-Meta-Sha256': sha256,
    });

    return {
      storageKey,
      sha256,
      sizeBytes: file.size,
      mimeType: file.mimetype,
      originalName: file.originalname,
    };
  }

  async getSignedDownloadUrl(storageKey: string, expirySeconds = 300): Promise<string> {
    return this.client.presignedGetObject(this.bucket, storageKey, expirySeconds);
  }

  async getObjectStream(storageKey: string) {
    return this.client.getObject(this.bucket, storageKey);
  }

  async getObjectBuffer(storageKey: string): Promise<Buffer> {
    const stream = await this.client.getObject(this.bucket, storageKey);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async moveToQuarantine(storageKey: string, fileId: string): Promise<string> {
    const filename = storageKey.split('/').pop() || 'infected.bin';
    const quarantineKey = `quarantine/${fileId}/${filename}`;
    await this.client.copyObject(this.bucket, quarantineKey, `/${this.bucket}/${storageKey}`);
    await this.client.removeObject(this.bucket, storageKey);
    return quarantineKey;
  }

  async checkHealth(): Promise<{ ok: boolean; bucket: string; error?: string }> {
    try {
      const exists = await this.client.bucketExists(this.bucket);
      if (!exists) {
        await this.client.makeBucket(this.bucket, 'us-east-1');
      }
      return { ok: true, bucket: this.bucket };
    } catch (err) {
      return { ok: false, bucket: this.bucket, error: (err as Error).message };
    }
  }
}
