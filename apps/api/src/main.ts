import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { ENV, type Env } from './config/env.js';

const app = await NestFactory.create(AppModule);
setupApp(app);
await app.listen(app.get<Env>(ENV).PORT);
