import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

function validateProductionEnv() {
  if (process.env.NODE_ENV !== 'production') return;
  const insecureDefaults = new Set([
    'change_this_to_a_long_random_access_secret_min_32_chars',
    'change_this_to_a_long_random_refresh_secret_min_32_chars',
    'change_this_cookie_secret_min_32_chars',
    'minioadmin',
    'minioadmin_secret_change_me',
    'peer_review_secret_change_me',
  ]);
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'COOKIE_SECRET', 'DATABASE_URL']) {
    const val = process.env[key];
    if (!val || val.length < 24 || insecureDefaults.has(val)) {
      throw new Error(`FATAL: Insecure or missing ${key} in production environment`);
    }
  }
}

async function bootstrap() {
  validateProductionEnv();
  const app = await NestFactory.create(AppModule);

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', 1);

  app.use(helmet());
  app.use(cookieParser(process.env.COOKIE_SECRET || 'dev_cookie_secret_only_non_prod'));
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Academic Article Submission & Peer Review API')
      .setDescription('Multi-tenant Modular Monolith REST API with Dynamic RBAC & Double-Blind Peer Review')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  app.enableShutdownHooks();
  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '127.0.0.1';
  await app.listen(port, host);
  console.log(`Backend running on http://${host}:${port}/api/v1`);
}

bootstrap();
