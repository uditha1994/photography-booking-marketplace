import 'dotenv/config';
import { loadEnv } from '../src/config/env.js';
import { setupStorage } from './storage-buckets.js';

await setupStorage(loadEnv());
