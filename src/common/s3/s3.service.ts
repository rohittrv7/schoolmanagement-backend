import { Injectable } from '@nestjs/common';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class S3Service {
  private s3Client: S3Client;

  constructor(private configService: ConfigService) {
    this.s3Client = new S3Client({
      region: this.configService.get<string>('AWS_REGION') ?? 'ap-south-1',
      credentials: {
        accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID') ?? '',
        secretAccessKey:
          this.configService.get<string>('AWS_SECRET_ACCESS_KEY') ?? '',
      },
    });
  }

  async uploadFile(file: Express.Multer.File) {
    const key = `${Date.now()}-${file.originalname}`;
    const bucket = this.configService.get<string>('AWS_BUCKET_NAME') ?? '';

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        // ⚠️ IMPORTANT: Naye AWS Buckets par ACL disabled hota hai by default.
        // Agar upload fail ho "Access Denied" bolke, toh is line ko comment kar dena.
        // ACL: 'public-read',
      }),
    );

    return `https://${bucket}.s3.${this.configService.get<string>('AWS_REGION') ?? 'ap-south-1'}.amazonaws.com/${key}`;
  }
}
