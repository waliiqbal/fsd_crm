import { ConflictException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { normalizePhone } from '../common/normalize.js';
import { MailService, type MailResult } from '../mail/mail.service.js';
import { User, type UserDocument } from './user.schema.js';
import { CreateStaffDto, PASSWORD_MIN, UpdateStaffDto } from './users.dto.js';

const BCRYPT_ROUNDS = 12;
// No 0/O or 1/l/I: staff copy these passwords by hand.
const PASSWORD_LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

const generatePassword = () =>
  Array.from({ length: 12 }, () => PASSWORD_LETTERS[randomInt(PASSWORD_LETTERS.length)]).join('');

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

export const publicUser = (user: UserDocument) => ({
  id: user.id as string,
  name: user.name,
  username: user.username,
  phone: user.phone,
  email: user.email,
  role: user.role,
  businesses: user.businesses,
  salary: user.salary,
  active: user.active,
});

export interface StaffLoginResult {
  user: ReturnType<typeof publicUser>;
  /** Shown to the owner once, so the login can be handed over even when the email fails. */
  password: string;
  email: MailResult;
}

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.users.init();
    if (await this.users.exists({ role: 'admin' })) return;

    const username = this.config.get<string>('ADMIN_USERNAME')?.trim().toLowerCase();
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!username || !password) {
      this.logger.warn('No owner account yet. Set ADMIN_USERNAME and ADMIN_PASSWORD in .env and restart.');
      return;
    }
    if (password.length < PASSWORD_MIN) throw new Error(`ADMIN_PASSWORD needs at least ${PASSWORD_MIN} characters`);
    await this.users.create({
      name: this.config.get<string>('ADMIN_NAME')?.trim() || 'Owner',
      username,
      phone: normalizePhone(this.config.get<string>('ADMIN_PHONE') ?? '') || undefined,
      email: this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase() || undefined,
      passwordHash: await hashPassword(password),
      role: 'admin',
    });
    this.logger.log(`Owner account "${username}" created`);
  }

  async listStaff() {
    const staff = await this.users.find({ role: { $ne: 'admin' } }).sort({ active: -1, name: 1 });
    return staff.map(publicUser);
  }

  async createStaff(dto: CreateStaffDto): Promise<StaffLoginResult> {
    const { password = generatePassword(), ...details } = dto;
    const user = await this.users.create({ ...details, passwordHash: await hashPassword(password) });
    return this.sendLogin(user, password);
  }

  async updateStaff(id: Types.ObjectId, dto: UpdateStaffDto) {
    const user = await this.findStaff(id);
    if (dto.active === false && user.active) user.sessionVersion += 1;
    user.set(dto);
    await user.save();
    return publicUser(user);
  }

  async resetPassword(id: Types.ObjectId, password = generatePassword()): Promise<StaffLoginResult> {
    const user = await this.findStaff(id);
    if (!user.active) throw new ConflictException('This person is switched off. Switch them on first');
    user.passwordHash = await hashPassword(password);
    user.sessionVersion += 1;
    await user.save();
    return this.sendLogin(user, password);
  }

  private async findStaff(id: Types.ObjectId): Promise<UserDocument> {
    const user = await this.users.findOne({ _id: id, role: { $ne: 'admin' } });
    if (!user) throw new NotFoundException('Staff member not found');
    return user;
  }

  private async sendLogin(user: UserDocument, password: string): Promise<StaffLoginResult> {
    const email = await this.mail.sendStaffLogin({
      to: user.email, name: user.name, username: user.username, phone: user.phone, password,
    });
    return { user: publicUser(user), password, email };
  }
}
