import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Business } from '../common/constants.js';
import { AuthedRequest, BUSINESS_KEY, canUseBusiness, isOwner, OWNER_ONLY_KEY, PUBLIC_KEY } from './access.decorators.js';
import { AuthService, SESSION_COOKIE } from './auth.service.js';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = <T>(key: string) => this.reflector.getAllAndOverride<T | undefined>(key, [context.getHandler(), context.getClass()]);
    if (rule<boolean>(PUBLIC_KEY)) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const user = await this.auth.userFromToken(request.cookies?.[SESSION_COOKIE]);
    if (!user) throw new UnauthorizedException('Please log in');
    request.user = user;

    if (rule<boolean>(OWNER_ONLY_KEY) && !isOwner(user)) throw new ForbiddenException('Only the owner can do this');
    const business = rule<Business>(BUSINESS_KEY);
    if (business && !canUseBusiness(user, business)) throw new ForbiddenException('You do not work for this business');
    return true;
  }
}
