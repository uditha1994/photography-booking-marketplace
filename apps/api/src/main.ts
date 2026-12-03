import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { addNotFoundFallback, setupApp } from './app.setup.js';
import { ENV, type Env } from './config/env.js';

const app = await NestFactory.create(AppModule);
setupApp(app);
await app.init();
addNotFoundFallback(app);
await app.listen(app.get<Env>(ENV).PORT);
