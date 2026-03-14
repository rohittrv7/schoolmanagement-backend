import { Controller, Get, Post, Body, Patch, Param, Res, UseGuards } from '@nestjs/common';
import { SuperAdminService } from './super-admin.service';
import {
  CreateSchoolDto,
  UpdateSettingsDto,
  UpdateProfileDto,
  UpdateSchoolFeaturesDto,
} from './dto/super-admin.dto';
import { LoginAdminDto, SetupAdminDto } from './dto/super-admin-auth.dto';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../security/guards/roles.guard';
import { UserRole } from 'src/common/enums/user-role.enum';
import { Roles } from 'src/common/decorators/roles.decorator';

@Controller('super-admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
// TODO: Yahan baad me hum @UseGuards(JwtAuthGuard) lagayenge security ke liye
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) {}

  // private extractToken(req: Request): string {
  //   const cookies = req.cookies as Record<string, string>;
  //   const token = cookies && cookies['Authentication'];
  //   if (!token) {
  //     throw new UnauthorizedException('Missing Authentication Cookie');
  //   }
  //   return token;
  // }

  private setCookie(res: Response, token: string) {
    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('Authentication', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      domain: isProduction ? process.env.domain : '.localhost',
      maxAge: 24 * 60 * 60 * 1000,
    });
  }

  @Post('setup')
  async setupAdmin(@Body() dto: SetupAdminDto) {
    return this.superAdminService.setupFirstAdmin(dto);
  }

  // ==========================================
  // LOGIN WTH SECURE COOKIE
  // ==========================================
  @Post('login')
  async login(
    @Body() dto: LoginAdminDto,
    @Res({ passthrough: true }) res: Response, // Response object liya
  ) {
    // Service se token aur data mangwaya
    const result = await this.superAdminService.loginAdmin(dto);
    this.setCookie(res, result.accessToken);
    return { message: 'Login successful', user: result.user };
  }

  // ==========================================
  // LOGOUT (Cookie Clear Karne Ke Liye)
  // ==========================================
  @Get('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.cookie('Authentication', '', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      expires: new Date(0),
    });
    return { message: 'Logged out successfully' };
  }

  // --- Schools ---
  @Post('schools')
  async addSchool(@Body() dto: CreateSchoolDto) {
    return this.superAdminService.addSchool(dto);
  }

  @Get('schools')
  async getAllSchools() {
    return this.superAdminService.getAllSchools();
  }

  @Get('features')
  async getAllFeatures() {
    return this.superAdminService.getAllFeatures();
  }

  @Get('schools/:id/features')
  async getSchoolFeatures(@Param('id') schoolId: string) {
    return this.superAdminService.getSchoolFeatures(schoolId);
  }

  // @Patch('schools/:id/assign-features')
  // async assignFeatures(
  //   @Param('id') schoolId: string,
  //   @Body() dto: UpdateSchoolFeaturesDto,
  // ) {
  //   return this.superAdminService.assignFeaturesToSchool(
  //     schoolId,
  //     dto.featureCodes,
  //   );
  // }

  // ==========================================
  // PATCH: /super-admin/schools/:id/features (School ke features update karne ke liye)
  // ==========================================
  @Patch('schools/:id/features')
  async updateSchoolFeatures(
    @Param('id') schoolId: string,
    @Body() dto: UpdateSchoolFeaturesDto,
  ) {
    return this.superAdminService.assignFeaturesToSchool(
      schoolId,
      dto.featureCodes,
    );
  }

  @Patch('schools/:id/status')
  async toggleStatus(
    @Param('id') id: string,
    @Body('status') status: 'active' | 'inactive',
  ) {
    return this.superAdminService.toggleSchoolStatus(id, status);
  }

  // --- Settings ---
  @Get('settings')
  async getSettings() {
    return this.superAdminService.getSettings();
  }

  @Patch('settings')
  async updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.superAdminService.updateSettings(dto);
  }

  // --- Profile ---
  @Get('profile/:id')
  async getProfile(@Param('id') id: string) {
    return this.superAdminService.getAdminProfile(id);
  }

  @Patch('profile/:id')
  async updateProfile(@Param('id') id: string, @Body() dto: UpdateProfileDto) {
    return this.superAdminService.updateAdminProfile(id, dto);
  }
}
