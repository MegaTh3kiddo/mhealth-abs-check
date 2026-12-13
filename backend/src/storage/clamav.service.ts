import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';

export interface ClamavScanResult {
  clean: boolean;
  threatName?: string;
  rawResponse: string;
}

@Injectable()
export class ClamavService {
  private readonly host: string;
  private readonly port: number;

  constructor(private readonly config: ConfigService) {
    this.host = this.config.get<string>('CLAMAV_HOST', '127.0.0.1');
    this.port = Number(this.config.get<string>('CLAMAV_PORT', '3310'));
  }

  async checkHealth(): Promise<{ ok: boolean; host: string; port: number; error?: string }> {
    return new Promise((resolve) => {
      const socket = net.connect(this.port, this.host);
      let data = '';
      socket.setTimeout(3000);
      socket.on('connect', () => socket.write('zPING\0'));
      socket.on('data', (chunk) => {
        data += chunk.toString('utf8');
      });
      socket.on('end', () => {
        resolve({
          ok: data.includes('PONG'),
          host: this.host,
          port: this.port,
          error: data.includes('PONG') ? undefined : `Unexpected response: ${data}`,
        });
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve({ ok: false, host: this.host, port: this.port, error: 'ClamAV PING timeout' });
      });
      socket.on('error', (err) => {
        resolve({ ok: false, host: this.host, port: this.port, error: err.message });
      });
    });
  }

  async scanBuffer(buffer: Buffer): Promise<ClamavScanResult> {
    return new Promise((resolve, reject) => {
      const socket = net.connect(this.port, this.host);
      let response = '';
      socket.setTimeout(30000);

      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const slice = buffer.subarray(offset, offset + chunkSize);
          const lenBuf = Buffer.alloc(4);
          lenBuf.writeUInt32BE(slice.length, 0);
          socket.write(lenBuf);
          socket.write(slice);
        }
        const zeroBuf = Buffer.alloc(4);
        zeroBuf.writeUInt32BE(0, 0);
        socket.write(zeroBuf);
      });

      socket.on('data', (chunk) => {
        response += chunk.toString('utf8');
      });

      socket.on('end', () => {
        const cleanResp = response.replace(/\0/g, '').trim();
        if (cleanResp.endsWith('OK')) {
          resolve({ clean: true, rawResponse: cleanResp });
          return;
        }
        const foundMatch = cleanResp.match(/stream:\s*(.+?)\s+FOUND$/i);
        if (foundMatch) {
          resolve({ clean: false, threatName: foundMatch[1], rawResponse: cleanResp });
          return;
        }
        reject(new Error(`Unexpected ClamAV scan response: ${cleanResp}`));
      });

      socket.on('timeout', () => {
        socket.destroy();
        reject(new Error('ClamAV scan timed out'));
      });

      socket.on('error', (err) => {
        reject(new Error(`ClamAV connection error: ${err.message}`));
      });
    });
  }
}
