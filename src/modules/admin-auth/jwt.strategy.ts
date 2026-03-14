import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { EncryptionTransformer } from 'src/core/database/encryption.transformer';

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  tenantKey: string; // Token me ye encrypted string hai
  schoolId: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          let token = null;
          const cookies =
            request && (request.cookies as Record<string, string>);
          if (cookies && cookies['Authentication']) {
            token = cookies['Authentication'];
          }
          return token;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'secretKey',
    });
  }

  validate(payload: JwtPayload) {
    if (!payload) {
      throw new UnauthorizedException('Invalid token');
    }

    // Decrypt the tenantKey to get the plain dbUrl
    const transformer = new EncryptionTransformer();
    const plainDbUrl = transformer.from(payload.tenantKey);

    if (!plainDbUrl) {
      throw new UnauthorizedException(
        'Session expired or invalid. Please login again.',
      );
    }

    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      schoolId: payload.schoolId,
      dbUrl: plainDbUrl,
    };
  }
}
