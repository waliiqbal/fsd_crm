import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import type { CookieOptions, Response } from 'express';
import type { UserDocument } from '../users/user.schema.js';
import { PASSWORD_MAX, PASSWORD_MIN } from '../users/users.dto.js';
import { publicUser } from '../users/users.service.js';
import { CurrentUser, Public } from './access.decorators.js';
import { AuthService, SESSION_COOKIE, SESSION_DAYS } from './auth.service.js';

class LoginDto {
  @IsString() @IsNotEmpty({ message: 'Enter your phone or username' }) @MaxLength(120) login: string;
  @IsString() @IsNotEmpty({ message: 'Enter your password' }) @MaxLength(200) password: string;
}

class ChangePasswordDto {
  @IsString() @MaxLength(200) currentPassword: string;
  @IsString() @MinLength(PASSWORD_MIN, { message: 'Password needs at least 8 characters' }) @MaxLength(PASSWORD_MAX) newPassword: string;
}

@Controller('auth')
export class AuthController {
  private readonly cookie: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService,
  ) {
    this.cookie = {
      httpOnly: true,
      sameSite: 'lax',
      secure: (config.get<string>('APP_URL') ?? '').startsWith('https://'),
      path: '/',
    };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const { user, token } = await this.auth.login(dto.login, dto.password);
    this.setSession(response, token);
    return publicUser(user);
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, this.cookie);
  }

  @Get('me')
  me(@CurrentUser() user: UserDocument) {
    return publicUser(user);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(204)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: UserDocument,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.setSession(response, await this.auth.changePassword(user.id, dto.currentPassword, dto.newPassword));
  }

  private setSession(response: Response, token: string) {
    response.cookie(SESSION_COOKIE, token, { ...this.cookie, maxAge: SESSION_DAYS * 86_400_000 });
  }
}
