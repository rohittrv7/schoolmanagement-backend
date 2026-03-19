import { Module } from '@nestjs/common';
import { AdminAuthService } from './admin-auth.service';
import { AdminAuthController } from './admin-auth.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { School } from '../super-admin/entities/school.entity';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { JwtStrategy } from './jwt.strategy';
import { EmailService } from '../super-admin/email.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([School]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
          expiresIn: (configService.get<string>('JWT_EXPIRATION') ??
            '7d') as any,
        },
      }),
    }),
  ],
  providers: [AdminAuthService, TenantConnectionService, JwtStrategy, EmailService],
  controllers: [AdminAuthController],
})
export class AdminAuthModule {}
