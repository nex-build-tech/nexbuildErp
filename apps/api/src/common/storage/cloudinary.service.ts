import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  format: string;
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;
  private readonly baseFolder: string;

  constructor(private readonly configService?: ConfigService) {
    this.baseFolder =
      this.configService?.get<string>('cloudinary.folder') ||
      process.env['CLOUDINARY_FOLDER'] ||
      'trushift';

    const cloudinaryUrl =
      this.configService?.get<string>('cloudinary.url') ||
      process.env['CLOUDINARY_URL'];

    let cloudName =
      this.configService?.get<string>('cloudinary.cloudName') ||
      process.env['CLOUDINARY_CLOUD_NAME'];
    let apiKey =
      this.configService?.get<string>('cloudinary.apiKey') ||
      process.env['CLOUDINARY_API_KEY'];
    let apiSecret =
      this.configService?.get<string>('cloudinary.apiSecret') ||
      process.env['CLOUDINARY_API_SECRET'];

    if (cloudinaryUrl && (!cloudName || !apiKey || !apiSecret)) {
      try {
        const parsed = new URL(cloudinaryUrl.trim());
        if (parsed.protocol === 'cloudinary:') {
          apiKey = apiKey || decodeURIComponent(parsed.username);
          apiSecret = apiSecret || decodeURIComponent(parsed.password);
          cloudName = cloudName || parsed.hostname;
        }
      } catch (err) {
        this.logger.warn(`Invalid CLOUDINARY_URL format: ${(err as Error).message}`);
      }
    }

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      this.configured = true;
      this.logger.log(`Cloudinary configured for cloud "${cloudName}" (folder prefix: "${this.baseFolder}")`);
    } else {
      this.configured = false;
      this.logger.warn('Cloudinary credentials not configured; attendance photos will fall back to local storage.');
    }
  }

  get isConfigured(): boolean {
    return this.configured;
  }

  /**
   * Uploads a validated attendance selfie buffer directly to Cloudinary
   * inside tenant/site/month structured folders.
   */
  async uploadAttendancePhoto(
    buffer: Buffer,
    opts: {
      tenantSlug: string;
      siteCode: string;
      punchUuid: string;
      ext: 'jpg' | 'png' | 'webp';
    },
  ): Promise<CloudinaryUploadResult> {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured.');
    }

    const now = new Date();
    const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const safeTenant = opts.tenantSlug.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const safeSite = opts.siteCode.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const folder = `${this.baseFolder}/${safeTenant}/attendance/${safeSite}/${monthKey}`;

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: opts.punchUuid,
          resource_type: 'image',
          overwrite: false,
          format: opts.ext === 'png' ? 'jpg' : opts.ext,
          quality: 'auto:good',
          tags: ['trushift', safeTenant, safeSite],
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result?.secure_url) {
            reject(
              error || new Error('Cloudinary upload failed without returning a URL.'),
            );
            return;
          }
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
          });
        },
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Uploads a tenant branding asset (logo, loginBackground, favicon) to Cloudinary.
   */
  async uploadTenantAsset(
    buffer: Buffer,
    opts: {
      tenantSlug: string;
      assetType: 'logo' | 'loginBackground' | 'favicon';
      ext: string;
    },
  ): Promise<CloudinaryUploadResult> {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured.');
    }

    const safeTenant = opts.tenantSlug.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const folder = `${this.baseFolder}/${safeTenant}/branding`;

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: `${opts.assetType}-${Date.now()}`,
          resource_type: 'image',
          overwrite: true,
          tags: ['tenant-branding', safeTenant, opts.assetType],
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result?.secure_url) {
            reject(
              error || new Error('Cloudinary upload failed without returning a URL.'),
            );
            return;
          }
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
          });
        },
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Uploads a user profile avatar image to Cloudinary.
   */
  async uploadUserAvatar(
    buffer: Buffer,
    opts: {
      userId: number;
      ext: string;
    },
  ): Promise<CloudinaryUploadResult> {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured.');
    }

    const folder = `${this.baseFolder}/avatars`;

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: `user-${opts.userId}-${Date.now()}`,
          resource_type: 'image',
          overwrite: true,
          quality: 'auto:good',
          tags: ['user-avatar', `user-${opts.userId}`],
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result?.secure_url) {
            reject(
              error || new Error('Cloudinary upload failed without returning a URL.'),
            );
            return;
          }
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
          });
        },
      );

      uploadStream.end(buffer);
    });
  }
}
