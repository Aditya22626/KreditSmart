import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DatabaseModule } from '../database/database.module';
import { AuthService } from './auth.service';
import { AuthMail } from './auth.mail';
import { GoogleService } from './google.service';
import { OriginGuard, SessionGuard, AdminGuard } from './auth.guards';
import { AuthController, UsersController, AdminController } from './auth.controller';
@Module({ imports: [DatabaseModule, JwtModule.register({})], controllers: [AuthController, UsersController, AdminController], providers: [AuthService, AuthMail, GoogleService, OriginGuard, SessionGuard, AdminGuard], exports: [AuthService, OriginGuard, SessionGuard, AdminGuard] })
export class AuthModule {}
