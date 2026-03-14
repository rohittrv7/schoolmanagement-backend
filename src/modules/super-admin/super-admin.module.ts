import { Module } from '@nestjs/common';
import { SuperAdminService } from './super-admin.service';
import { SuperAdminController, SuperAdminPublicController } from './super-admin.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { School } from './entities/school.entity';
import { PlatformSetting } from './entities/setting.entity';
import { SuperAdmin } from './entities/super-admin.entity';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Feature } from './entities/feature.entity';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EmailService } from './email.service';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([School, PlatformSetting, SuperAdmin, Feature]),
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
    SecurityModule,
  ],

  controllers: [SuperAdminController, SuperAdminPublicController],
  providers: [SuperAdminService, TenantConnectionService, EmailService],
})
export class SuperAdminModule {}
