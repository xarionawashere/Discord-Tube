import { Injectable, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import {
  GetObjectCommand,
  HeadObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StoredObjectInfo = {
  contentLength: number;
  contentType: string | undefined;
  eTag: string | undefined;
};

@Injectable()
export class ObjectStorageService implements OnModuleDestroy {
  private readonly client: S3Client;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT?.trim();
    const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
    this.client = new S3Client({
      region: process.env.S3_REGION?.trim() || "us-east-1",
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {})
    });
  }

  async createSignedUploadUrl(key: string, contentType: string, expiresInSeconds = 900): Promise<string> {
    const bucket = this.getBucket();
    return getSignedUrl(this.client, new (await import("@aws-sdk/client-s3")).PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType
    }), { expiresIn: expiresInSeconds });
  }

  async head(key: string): Promise<StoredObjectInfo> {
    try {
      const response = await this.client.send(new HeadObjectCommand({ Bucket: this.getBucket(), Key: key }));
      if (typeof response.ContentLength !== "number") {
        throw new ServiceUnavailableException("Depolama dosya boyutunu doğrulayamadı.");
      }
      return {
        contentLength: response.ContentLength,
        contentType: response.ContentType,
        eTag: response.ETag
      };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if (status === 404 || (error as { name?: string })?.name === "NotFound" || (error as { name?: string })?.name === "NoSuchKey") {
        return { contentLength: -1, contentType: undefined, eTag: undefined };
      }
      throw new ServiceUnavailableException("Nesne depolama şu anda kullanılamıyor.");
    }
  }

  async get(key: string) {
    try {
      return await this.client.send(new GetObjectCommand({ Bucket: this.getBucket(), Key: key }));
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if (status === 404 || (error as { name?: string })?.name === "NotFound" || (error as { name?: string })?.name === "NoSuchKey") {
        return null;
      }
      throw new ServiceUnavailableException("Video dosyası depolamadan alınamadı.");
    }
  }

  private getBucket(): string {
    const bucket = process.env.S3_BUCKET?.trim();
    if (!bucket) throw new ServiceUnavailableException("S3_BUCKET ayarı yapılandırılmalı.");
    return bucket;
  }

  async onModuleDestroy(): Promise<void> {
    this.client.destroy();
  }
}
