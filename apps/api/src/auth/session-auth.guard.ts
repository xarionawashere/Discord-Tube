import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";
import type { AuthenticatedUser } from "./auth.repository";
import { readCookieValue, SESSION_COOKIE_NAME } from "./auth.security";

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readCookieValue(request.headers.cookie, SESSION_COOKIE_NAME);
    request.authUser = await this.auth.currentUser(token);

    if (!SAFE_METHODS.has(request.method.toUpperCase())) {
      this.auth.assertTrustedOrigin(request.headers.origin);
    }
    return true;
  }
}
