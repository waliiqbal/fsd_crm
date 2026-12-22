import { BadGatewayException, BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { Model, Types } from 'mongoose';
import { canUseBusiness } from '../auth/access.decorators.js';
import type { Business } from '../common/constants.js';
import type { UserDocument } from '../users/user.schema.js';
import { StoredFile } from './file.schema.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const LINK_SECONDS = 5 * 60;

/** Looks at the content, because the name and type the browser sends can be anything. */
function detectType(content: Buffer): { mimeType: string; format: string } | null {
  if (content.subarray(0, 5).toString('latin1') === '%PDF-') return { mimeType: 'application/pdf', format: 'pdf' };
  if (content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mimeType: 'image/jpeg', format: 'jpg' };
  if (content.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { mimeType: 'image/png', format: 'png' };
  if (content.subarray(0, 4).toString('latin1') === 'RIFF' && content.subarray(8, 12).toString('latin1') === 'WEBP') {
    return { mimeType: 'image/webp', format: 'webp' };
  }
  return null;
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);
  private readonly configured: boolean;

  constructor(
    @InjectModel(StoredFile.name) private readonly files: Model<StoredFile>,
    config: ConfigService,
  ) {
    const cloud_name = config.get<string>('CLOUDINARY_CLOUD_NAME');
    const api_key = config.get<string>('CLOUDINARY_API_KEY');
    const api_secret = config.get<string>('CLOUDINARY_API_SECRET');
    this.configured = Boolean(cloud_name && api_key && api_secret);
    if (this.configured) cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
    else this.logger.warn('Cloudinary is not set up in .env, so file uploads are switched off');
  }

  async upload(upload: Express.Multer.File | undefined, business: Business, user: UserDocument) {
    if (!canUseBusiness(user, business)) throw new ForbiddenException('You do not work for this business');
    if (!upload) throw new BadRequestException('Choose a file');
    const type = detectType(upload.buffer);
    if (!type) throw new BadRequestException('Only photos (JPG, PNG, WEBP) and PDF files can be uploaded');
    this.requireCloudinary();

    let result: UploadApiResponse;
    try {
      result = await this.sendToCloudinary(upload.buffer, business);
    } catch (error) {
      this.logger.error(`Cloudinary upload failed: ${(error as Error)?.message ?? 'unknown error'}`);
      throw new BadGatewayException('The file could not be uploaded. Try again');
    }
    const file = await this.files.create({
      // Browsers send the name as UTF-8, but multer reads it as latin1.
      name: Buffer.from(upload.originalname, 'latin1').toString('utf8').slice(0, 200),
      mimeType: type.mimeType,
      bytes: upload.size,
      business,
      publicId: result.public_id,
      resourceType: result.resource_type,
      format: result.format ?? type.format,
      uploadedBy: user._id,
    });
    return { id: file.id as string, name: file.name, mimeType: file.mimeType };
  }

  /** A short-lived link. CNIC copies and transfer papers must not have a permanent public address. */
  async link(id: Types.ObjectId, user: UserDocument): Promise<{ url: string }> {
    const file = await this.files.findById(id);
    if (!file || !canUseBusiness(user, file.business)) throw new NotFoundException('File not found');
    this.requireCloudinary();
    const url = cloudinary.utils.private_download_url(file.publicId, file.format, {
      resource_type: file.resourceType,
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + LINK_SECONDS,
    });
    return { url };
  }

  async assertUsable(ids: string[], business: Business): Promise<void> {
    if (!ids.length) return;
    const found = await this.files.countDocuments({ _id: { $in: ids }, business });
    if (found !== new Set(ids).size) throw new BadRequestException('An uploaded file was not found. Upload it again');
  }

  private requireCloudinary() {
    if (!this.configured) throw new ServiceUnavailableException('File uploads are not set up yet (Cloudinary)');
  }

  private sendToCloudinary(content: Buffer, business: Business): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: `yasir-town-crm/${business}`, resource_type: 'image', type: 'authenticated' }, (error, result) =>
          result ? resolve(result) : reject(error),
        )
        .end(content);
    });
  }
}
