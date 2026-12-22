import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErrorsFilter } from './common/errors.filter.js';

const firstMessage = (errors: ValidationError[]): string => {
  for (const { constraints, children } of errors) {
    if (constraints) return Object.values(constraints)[0];
    if (children?.length) return firstMessage(children);
  }
  return 'Some details are not correct';
};

/** Everything main.ts and the tests share. */
export function setupApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  const proxies = Number(config.get('TRUST_PROXY') || 0);
  if (proxies) app.set('trust proxy', proxies);

  const https = (config.get<string>('APP_URL') ?? '').startsWith('https://');
  app.use(
    helmet({
      hsts: https,
      contentSecurityPolicy: {
        directives: { 'img-src': ["'self'", 'data:'], ...(https ? {} : { 'upgrade-insecure-requests': null }) },
      },
    }),
  );
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      stopAtFirstError: true,
      exceptionFactory: (errors) => new BadRequestException(firstMessage(errors)),
    }),
  );
  app.useGlobalFilters(new ErrorsFilter(app.get(HttpAdapterHost).httpAdapter));

  // In production the same server also hands out the built React app.
  const frontend = resolve(import.meta.dirname, '../../frontend/dist');
  if (existsSync(frontend)) {
    app.use(express.static(frontend));
    app.use((request: Request, response: Response, next: NextFunction) => {
      if (request.method !== 'GET' || request.path.startsWith('/api')) return next();
      response.sendFile(join(frontend, 'index.html'));
    });
  }
}
