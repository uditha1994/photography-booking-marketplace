import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type {
  LoginInput,
  LoginResponse,
  RegisterVendorInput,
  SessionUser,
  UserRole,
} from '@pbm/shared';
import { z } from 'zod';
import { ENV, type Env } from '../config/env.js';
import { Prisma, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';

export type Audience = 'web' | 'admin';

export const TOKEN_LIFETIME_SECONDS: Record<Audience, number> = {
  web: 12 * 60 * 60,
  admin: 8 * 60 * 60,
};

const TokenPayload = z.object({ sub: z.uuid(), ver: z.number().int() });

function audienceFor(role: SessionUser['role']): Audience {
  return role === 'ADMIN' ? 'admin' : 'web';
}

@Injectable()
export class AuthService {
  // Compared against when the email is unknown, so both cases take the same time.
  private readonly absentHash = hashPassword('no such account');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async login(input: LoginInput, audience: Audience): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    const matches = await verifyPassword(
      input.password,
      user?.passwordHash ?? (await this.absentHash),
    );

    if (!user || !matches || user.status !== 'ACTIVE' || audienceFor(user.role) !== audience) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'The email or password is not correct',
      });
    }

    return this.issueToken(user, audience);
  }

  /** Creates a vendor or client account and signs it in. Admins are never created here. */
  async register(
    { password, ...details }: RegisterVendorInput,
    role: Exclude<UserRole, 'ADMIN'>,
  ): Promise<LoginResponse> {
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.prisma.user.create({
        data: { ...details, passwordHash, role },
      });
      return await this.issueToken(user, 'web');
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'EMAIL_TAKEN',
          message: 'An account with this email already exists',
        });
      }
      throw error;
    }
  }

  private async issueToken(user: User, audience: Audience): Promise<LoginResponse> {
    const lifetime = TOKEN_LIFETIME_SECONDS[audience];
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, ver: user.tokenVersion },
      { secret: this.env.JWT_SECRET, algorithm: 'HS256', audience, expiresIn: lifetime },
    );
    return {
      accessToken,
      expiresAt: new Date(Date.now() + lifetime * 1000).toISOString(),
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  /** Returns the signed-in user, or null when the token no longer stands. */
  async authenticate(token: string, audience: Audience): Promise<SessionUser | null> {
    const payload = await this.readToken(token, audience);
    if (!payload) return null;

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== payload.ver) return null;
    if (audienceFor(user.role) !== audience) return null;
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  private async readToken(token: string, audience: Audience) {
    try {
      const claims: unknown = await this.jwt.verifyAsync(token, {
        secret: this.env.JWT_SECRET,
        algorithms: ['HS256'],
        audience,
      });
      return TokenPayload.parse(claims);
    } catch {
      return null;
    }
  }
}
