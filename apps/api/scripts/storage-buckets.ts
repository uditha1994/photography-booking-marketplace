import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Env } from '../src/config/env.js';
import { s3Config } from '../src/storage/s3-config.js';

/** Creates the two buckets and lets anyone read the public one. Safe to run again. */
export async function setupStorage(env: Env): Promise<void> {
  const s3 = new S3Client(s3Config(env));
  try {
    for (const Bucket of [env.S3_PUBLIC_BUCKET, env.S3_PRIVATE_BUCKET]) {
      const exists = await s3.send(new HeadBucketCommand({ Bucket })).then(
        () => true,
        () => false,
      );
      if (!exists) await s3.send(new CreateBucketCommand({ Bucket }));
    }
    await s3.send(
      new PutBucketPolicyCommand({
        Bucket: env.S3_PUBLIC_BUCKET,
        Policy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: '*',
              Action: 's3:GetObject',
              Resource: `arn:aws:s3:::${env.S3_PUBLIC_BUCKET}/*`,
            },
          ],
        }),
      }),
    );
  } finally {
    s3.destroy();
  }
}
