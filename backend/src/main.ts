import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupApp } from './setup-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
setupApp(app);
app.enableShutdownHooks();
const port = Number(process.env.PORT || 4000);
await app.listen(port);
Logger.log(`CRM server is running on port ${port}`, 'CRM');
