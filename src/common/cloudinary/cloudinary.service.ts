import { Injectable, BadRequestException } from '@nestjs/common';
import {
  v2 as cloudinary,
  UploadApiResponse,
  UploadApiErrorResponse,
} from 'cloudinary';
import { Readable } from 'stream';

@Injectable()
export class CloudinaryService {
  getUploadSignature(folderName: string = 'ang_posts') {
    const timestamp = Math.round(new Date().getTime() / 1000);

    // Yahan wo saare params hone chahiye jo aap frontend se bhejne wale ho
    const paramsToSign = {
      timestamp: timestamp,
      folder: folderName,
      eager: 'w_400,h_300,c_pad',
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET || '',
    );

    return {
      timestamp,
      signature,
      cloudName: process.env.CLOUDINARY_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      folder: folderName,
    };
  }

  async uploadFile(
    file: Express.Multer.File,
  ): Promise<UploadApiResponse | UploadApiErrorResponse> {
    return new Promise((resolve, reject) => {
      if (!file || !file.buffer) {
        return reject(new BadRequestException('File buffer is missing'));
      }

      const upload = cloudinary.uploader.upload_stream(
        {
          folder: 'ang_media',
          resource_type: 'auto',
        },
        (error, result) => {
          if (error) {
            return reject(error as Error);
          }
          resolve(result!);
        },
      );

      const stream = new Readable();
      stream.push(file.buffer);
      stream.push(null);
      stream.pipe(upload);
    });
  }
}
