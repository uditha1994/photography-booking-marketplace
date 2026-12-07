import { Body, Controller, Get, HttpCode, Inject, Post, Res } from '@nestjs/common';
import {
  LoginInput,
  type LoginResponse,
  RegisterClientInput,
  RegisterVendorInput,
  type SessionUser,
} from '@pbm/shared';
import type { CookieOptions, Response } from 'express';
import { CurrentUser, Public } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { LIMITS } from '../rate-limit/limits.js';
import { RateLimit } from '../rate-limit/rate-limit.decorator.js';
import { ENV, type Env } from '../config/env.js';
import { ADMIN_COOKIE } from './auth.guard.js';
import { AuthService, TOKEN_LIFETIME_SECONDS } from './auth.service.js';

/** Web and admin sign-in share the counts, so guessing cannot switch doors. */
const SignInLimits = () => RateLimit([LIMITS.signInAccount, 'email'], [LIMITS.signInAddress, 'ip']);

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @SignInLimits()
  @Post('login')
  @HttpCode(200)
  login(@Body(new ZodPipe(LoginInput)) input: LoginInput): Promise<LoginResponse> {
    return this.auth.login(input, 'web');
  }

  @Public()
  @RateLimit([LIMITS.signUpAddress, 'ip'])
  @Post('register/vendor')
  registerVendor(
    @Body(new ZodPipe(RegisterVendorInput)) input: RegisterVendorInput,
  ): Promise<LoginResponse> {
    return this.auth.register(input, 'VENDOR');
  }

  @Public()
  @RateLimit([LIMITS.signUpAddress, 'ip'])
  @Post('register/client')
  registerClient(
    @Body(new ZodPipe(RegisterClientInput)) input: RegisterClientInput,
  ): Promise<LoginResponse> {
    return this.auth.register(input, 'CLIENT');
  }

  @Public()
  @SignInLimits()
  @Post('admin/login')
  @HttpCode(200)
  async adminLogin(
    @Body(new ZodPipe(LoginInput)) input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const { accessToken, user } = await this.auth.login(input, 'admin');
    response.cookie(ADMIN_COOKIE, accessToken, {
      ...this.cookieOptions(),
      maxAge: TOKEN_LIFETIME_SECONDS.admin * 1000,
    });
    return user;
  }

  // Public, so an expired session can still clear its cookie.
  @Public()
  @Post('admin/logout')
  @HttpCode(204)
  adminLogout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(ADMIN_COOKIE, this.cookieOptions());
  }

  @Get('me')
  me(@CurrentUser() user: SessionUser): SessionUser {
    return user;
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'strict',
      secure: this.env.NODE_ENV === 'production',
      path: '/',
    };
  }
}
