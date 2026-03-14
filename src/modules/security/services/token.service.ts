import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  schoolId: string;
  linkedStudentIds?: string[]; // For parent role
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class TokenService {
  private readonly accessTokenExpiry = '24h';
  private readonly refreshTokenExpiry = '7d';
  private tokenBlacklist: Set<string> = new Set();

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  /**
   * Generate access and refresh tokens
   */
  generateTokenPair(payload: TokenPayload): TokenPair {
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: this.accessTokenExpiry,
      algorithm: 'RS256',
    });

    const refreshToken = this.generateRefreshToken(payload.userId);

    return { accessToken, refreshToken };
  }

  /**
   * Generate refresh token
   */
  private generateRefreshToken(userId: string): string {
    const payload = {
      userId,
      type: 'refresh',
      jti: crypto.randomBytes(16).toString('hex'),
    };

    return this.jwtService.sign(payload, {
      expiresIn: this.refreshTokenExpiry,
      algorithm: 'RS256',
    });
  }

  /**
   * Verify and decode access token
   */
  verifyAccessToken(token: string): TokenPayload {
    try {
      return this.jwtService.verify(token, {
        algorithms: ['RS256'],
      });
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Verify refresh token
   */
  verifyRefreshToken(token: string): { userId: string; jti: string } {
    try {
      const payload = this.jwtService.verify(token, {
        algorithms: ['RS256'],
      });

      if (payload.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      return { userId: payload.userId, jti: payload.jti };
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }

  /**
   * Add token to blacklist (for logout)
   */
  blacklistToken(token: string): void {
    this.tokenBlacklist.add(token);
  }

  /**
   * Check if token is blacklisted
   */
  isTokenBlacklisted(token: string): boolean {
    return this.tokenBlacklist.has(token);
  }

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader: string): string | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  /**
   * Decode token without verification (for debugging)
   */
  decodeToken(token: string): any {
    return this.jwtService.decode(token);
  }
}
