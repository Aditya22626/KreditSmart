import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { authEnv } from './auth-env';
import { ACCESS, readCookie } from './auth.cookies';
import { AuthService, type Principal } from './auth.service';
export type AuthRequest = Request & { principal: Principal };
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const http = ctx.switchToHttp();
    const req = http.getRequest<Request>();
    http.getResponse<Response>().setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== authEnv().web) throw new ForbiddenException();
    return true;
  }
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const http = ctx.switchToHttp();
    const req = http.getRequest<AuthRequest>();
    http.getResponse<Response>().setHeader('Cache-Control', 'no-store');
    req.principal = await this.auth.authenticate(readCookie(req, ACCESS));
    return true;
  }
}
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.switchToHttp().getRequest<AuthRequest>().principal?.role !== 'ADMIN') throw new ForbiddenException();
    return true;
  }
}
