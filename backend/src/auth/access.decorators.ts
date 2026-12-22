import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { Business } from '../common/constants.js';
import type { UserDocument } from '../users/user.schema.js';

export const PUBLIC_KEY = 'access:public';
export const OWNER_ONLY_KEY = 'access:owner';
export const BUSINESS_KEY = 'access:business';

/** Every route needs a login unless it is marked Public. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
export const OwnerOnly = () => SetMetadata(OWNER_ONLY_KEY, true);
/** Only the owner and people assigned to this business may use the route. */
export const ForBusiness = (business: Business) => SetMetadata(BUSINESS_KEY, business);

export type AuthedRequest = Request & { user: UserDocument };

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthedRequest>().user,
);

export const isOwner = (user: UserDocument) => user.role === 'admin';
export const canUseBusiness = (user: UserDocument, business: Business) =>
  isOwner(user) || user.businesses.includes(business);
