import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { normalizePhone } from '../common/normalize.js';
import { User, type UserDocument } from '../users/user.schema.js';
import { hashPassword } from '../users/users.service.js';

export const SESSION_COOKIE = 'crm_session';
export const SESSION_DAYS = 7;

interface SessionToken {
  sub: string;
  version: number;
}

@Injectable()
export class AuthService {
  /** Compared against when the login is unknown, so both cases take equally long. */
  private readonly unknownUserHash = hashPassword('no such user');

  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
  ) {}

  async login(login: string, password: string): Promise<{ user: UserDocument; token: string }> {
    const name = login.trim().toLowerCase();
    const phone = normalizePhone(login);
    // Usernames start with a letter, so a phone number can never match one.
    const user = await this.users
      .findOne({ $or: [{ username: name }, { email: name }, ...(/^\d{10,11}$/.test(phone) ? [{ phone }] : [])] })
      .select('+passwordHash');
    const matches = await bcrypt.compare(password, user?.passwordHash ?? (await this.unknownUserHash));
    if (!user || !matches || !user.active) throw new UnauthorizedException('Wrong login or password');
    return { user, token: this.sign(user) };
  }

  async changePassword(userId: string, current: string, next: string): Promise<string> {
    const user = await this.users.findById(userId).select('+passwordHash');
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
      throw new BadRequestException('Current password is wrong');
    }
    user.passwordHash = await hashPassword(next);
    user.sessionVersion += 1;
    await user.save();
    return this.sign(user);
  }

  async userFromToken(token: unknown): Promise<UserDocument | null> {
    if (typeof token !== 'string') return null;
    let session: SessionToken;
    try {
      session = await this.jwt.verifyAsync<SessionToken>(token);
    } catch {
      return null;
    }
    const user = await this.users.findById(session.sub);
    return user?.active && user.sessionVersion === session.version ? user : null;
  }

  private sign(user: UserDocument): string {
    return this.jwt.sign({ sub: user.id, version: user.sessionVersion } satisfies SessionToken);
  }
}
