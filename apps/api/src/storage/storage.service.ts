import type { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import type { FileKind, StoredFile } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { s3Config } from './s3-config.js';
import { cleanImage } from './clean-image.js';
import { sniffImage } from './sniff-image.js';

@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.s3 = new S3Client(s3Config(env));
  }

  onModuleDestroy() {
    this.s3.destroy();
  }

  /**
   * Stores an image written again without its metadata, so a photo never gives away
   * where it was taken. Only portfolio images are public. Every other kind goes to
   * the private bucket.
   */
  async saveImage(
    ownerId: string,
    kind: FileKind,
    upload: Buffer | undefined,
  ): Promise<StoredFile> {
    const contentType = upload && sniffImage(upload);
    const data = contentType ? await cleanImage(upload, contentType) : null;
    if (!contentType || !data) {
      throw new BadRequestException({
        code: 'UNSUPPORTED_FILE',
        message: 'Choose a JPEG, PNG or WebP image',
      });
    }

    const visibility = kind === 'PORTFOLIO' ? 'PUBLIC' : 'PRIVATE';
    const objectKey = `${kind.toLowerCase()}/${randomUUID()}`;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket(visibility),
        Key: objectKey,
        Body: data,
        ContentType: contentType,
      }),
    );
    return this.prisma.storedFile.create({
      data: { ownerId, kind, visibility, objectKey, contentType, sizeBytes: data.length },
    });
  }

  async read(file: StoredFile): Promise<Readable> {
    const object = await this.s3.send(
      new GetObjectCommand({ Bucket: this.bucket(file.visibility), Key: file.objectKey }),
    );
    return object.Body as Readable;
  }

  /** Removes the row first. A stored object that outlives its row is only wasted space. */
  async remove(file: StoredFile): Promise<void> {
    await this.prisma.storedFile.delete({ where: { id: file.id } });
    try {
      await this.s3.send(
        new DeleteObjectCommand({ Bucket: this.bucket(file.visibility), Key: file.objectKey }),
      );
    } catch (error) {
      this.logger.error(`Could not delete object ${file.objectKey}: ${String(error)}`);
    }
  }

  publicUrl(file: StoredFile): string {
    if (file.visibility !== 'PUBLIC') throw new Error('A private file has no public URL');
    return `${this.env.PUBLIC_FILES_URL}/${file.objectKey}`;
  }

  private bucket(visibility: StoredFile['visibility']): string {
    return visibility === 'PUBLIC' ? this.env.S3_PUBLIC_BUCKET : this.env.S3_PRIVATE_BUCKET;
  }
}
