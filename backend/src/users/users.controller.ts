import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Types } from 'mongoose';
import { OwnerOnly } from '../auth/access.decorators.js';
import { ObjectIdPipe } from '../common/object-id.pipe.js';
import { CreateStaffDto, ResetPasswordDto, UpdateStaffDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@OwnerOnly()
@Controller('staff')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get() list() {
    return this.users.listStaff();
  }

  @Post() create(@Body() dto: CreateStaffDto) {
    return this.users.createStaff(dto);
  }

  @Patch(':id') update(@Param('id', ObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateStaffDto) {
    return this.users.updateStaff(id, dto);
  }

  @Post(':id/reset-password') resetPassword(@Param('id', ObjectIdPipe) id: Types.ObjectId, @Body() dto: ResetPasswordDto) {
    return this.users.resetPassword(id, dto.password);
  }
}
