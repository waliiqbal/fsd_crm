import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsIn } from 'class-validator';
import { Types } from 'mongoose';
import { CurrentUser } from '../auth/access.decorators.js';
import { BUSINESSES, type Business } from '../common/constants.js';
import { ObjectIdPipe } from '../common/object-id.pipe.js';
import type { UserDocument } from '../users/user.schema.js';
import { StoredFile, StoredFileSchema } from './file.schema.js';
import { FilesService, MAX_FILE_BYTES } from './files.service.js';

class UploadDto {
  @IsIn(BUSINESSES) business: Business;
}

@Controller('files')
class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1 } }))
  upload(@UploadedFile() file: Express.Multer.File, @Body() dto: UploadDto, @CurrentUser() user: UserDocument) {
    return this.files.upload(file, dto.business, user);
  }

  @Get(':id/link')
  link(@Param('id', ObjectIdPipe) id: Types.ObjectId, @CurrentUser() user: UserDocument) {
    return this.files.link(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: StoredFile.name, schema: StoredFileSchema }])],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
