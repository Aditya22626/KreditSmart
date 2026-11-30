import { Body, Controller, Get, Post, Delete, Param, ParseUUIDPipe, Req, Res, UseGuards, HttpCode, BadRequestException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { EmailDto, LoginDto, RegisterDto, ResetDto, VerifyDto, ConfirmPasswordDto, ChangePasswordDto } from './auth.dto';
import { OriginGuard, SessionGuard, AdminGuard, type AuthRequest } from './auth.guards';
import { ACCESS, REFRESH, readCookie, setSessionCookies, clearSessionCookies } from './auth.cookies';
import { GoogleService } from './google.service';
import { authEnv } from './auth-env';
const strict = { default: { limit: 5, ttl: 60000 } };
@ApiTags('Authentication')
@Controller({ path: 'auth', version: '1' })
@UseGuards(OriginGuard)
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly google: GoogleService) {}
  @Get('options') options() { return { googleEnabled: !!authEnv().googleId }; }
  @Post('register') @HttpCode(202) @Throttle(strict) register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('verify-email') @HttpCode(200) @Throttle(strict) verify(@Body() dto: VerifyDto) { return this.auth.consumeAction(dto.token, 'VERIFY_EMAIL', dto.password); }
  @Post('resend-verification') @HttpCode(202) @Throttle(strict) resend(@Body() dto: EmailDto) { return this.auth.requestAction(dto.email, 'VERIFY_EMAIL'); }
  @Post('forgot-password') @HttpCode(202) @Throttle(strict) forgot(@Body() dto: EmailDto) { return this.auth.requestAction(dto.email, 'RESET_PASSWORD'); }
  @Post('reset-password') @HttpCode(200) @Throttle(strict) async reset(@Body() dto: ResetDto, @Res({ passthrough: true }) res: Response) { const result = await this.auth.consumeAction(dto.token, 'RESET_PASSWORD', dto.password); clearSessionCookies(res); return result; }
  @Post('login') @HttpCode(200) @Throttle(strict)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const session = await this.auth.login(dto); setSessionCookies(res, session.access, session.refresh, session.expiresAt); return { authenticated: true };
  }
  @Post('refresh') @HttpCode(200) @Throttle({ default: { limit: 20, ttl: 60000 } })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.auth.refresh(readCookie(req, REFRESH)); setSessionCookies(res, session.access, session.refresh, session.expiresAt); return { authenticated: true };
  }
  @Post('logout') @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.logout(readCookie(req, REFRESH), readCookie(req, ACCESS)); clearSessionCookies(res); return result;
  }
  @Get('sessions') @UseGuards(SessionGuard) sessions(@Req() req: AuthRequest) { return this.auth.sessions(req.principal); }
  @Delete('sessions/:id') @UseGuards(SessionGuard)
  async revoke(@Req() req: AuthRequest, @Param('id', new ParseUUIDPipe()) id: string, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.revoke(req.principal, id); if (id === req.principal.sessionId) clearSessionCookies(res); return result;
  }
  @Get('methods') @UseGuards(SessionGuard) methods(@Req() req: AuthRequest) { return this.auth.methods(req.principal); }
  @Post('google/link') @HttpCode(200) @UseGuards(SessionGuard) @Throttle(strict)
  linkGoogle(@Req() req: AuthRequest, @Body() dto: ConfirmPasswordDto, @Res({ passthrough: true }) res: Response) { return this.google.startLink(req.principal, dto.password, res); }
  @Post('google/unlink') @HttpCode(200) @UseGuards(SessionGuard) @Throttle(strict)
  async unlinkGoogle(@Req() req: AuthRequest, @Body() dto: ConfirmPasswordDto, @Res({ passthrough: true }) res: Response) { const result = await this.auth.unlinkGoogle(req.principal, dto.password); clearSessionCookies(res); return result; }
  @Post('change-password') @HttpCode(200) @UseGuards(SessionGuard) @Throttle(strict)
  async changePassword(@Req() req: AuthRequest, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) res: Response) { const result = await this.auth.changePassword(req.principal, dto.password, dto.newPassword); clearSessionCookies(res); return result; }
  @Post('set-password') @HttpCode(202) @UseGuards(SessionGuard) @Throttle(strict)
  async setPassword(@Req() req: AuthRequest) { const methods = await this.auth.methods(req.principal); if (methods.password || !methods.google) throw new BadRequestException(); const user = await this.auth.me(req.principal); return this.auth.requestAction(user.email, 'RESET_PASSWORD'); }
  @Get('google') @Throttle(strict) googleStart(@Res() res: Response) { this.google.start(res); }
  @Get('google/callback') @Throttle(strict) googleCallback(@Req() req: Request, @Res() res: Response) { return this.google.callback(req, res); }
}
@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
@UseGuards(OriginGuard, SessionGuard)
export class UsersController {
  constructor(private readonly auth: AuthService) {}
  @Get('me') me(@Req() req: AuthRequest) { return this.auth.me(req.principal); }
}
@ApiTags('Admin')
@Controller({ path: 'admin', version: '1' })
@UseGuards(OriginGuard, SessionGuard, AdminGuard)
export class AdminController {
  @Get('status') status() { return { authorized: true }; }
}
