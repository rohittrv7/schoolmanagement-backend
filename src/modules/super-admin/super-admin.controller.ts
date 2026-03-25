import { Controller, Get, Post, Body, Patch, Param, Res, UseGuards } from '@nestjs/common';
import { SuperAdminService } from './super-admin.service';
import {
  CreateSchoolDto,
  UpdateSettingsDto,
  UpdateProfileDto,
  UpdateSchoolFeaturesDto,
  UpdateSchoolCredentialsDto,
} from './dto/super-admin.dto';
import { LoginAdminDto, SetupAdminDto } from './dto/super-admin-auth.dto';
import type { Response } from 'express';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../security/guards/roles.guard';
import { UserRole } from 'src/common/enums/user-role.enum';
import { Roles } from 'src/common/decorators/roles.decorator';

// ─── Public routes (no auth required) ─────────────────────────────────────
@Controller('super-admin')
export class SuperAdminPublicController {
  constructor(private readonly superAdminService: SuperAdminService) { }

  private setCookie(res: Response, token: string) {
    const isProduction = process.env.NODE_ENV === 'production';
    // In dev, skip cookie — Bearer token handles auth cross-origin
    // In production, set httpOnly cookie as additional security layer
    if (!isProduction) return;
    res.cookie('Authentication', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  @Post('setup')
  async setupAdmin(@Body() dto: SetupAdminDto) {
    return this.superAdminService.setupFirstAdmin(dto);
  }

  @Post('login')
  async login(
    @Body() dto: LoginAdminDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.superAdminService.loginAdmin(dto);
    this.setCookie(res, result.accessToken);
    // Return accessToken in body too — frontend uses Bearer header (cross-origin safe)
    return { message: 'Login successful', user: result.user, accessToken: result.accessToken };
  }
}

// ─── Protected routes (JWT + SUPER_ADMIN role required) ──────────────────────
@Controller('super-admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) { }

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

  // Session check — used by frontend on refresh to verify token is still valid
  @Get('me')
  getMe() {
    return { success: true };
  }

  @Post('schools')
  async addSchool(@Body() dto: CreateSchoolDto) {
    return this.superAdminService.addSchool(dto);
  }

  @Get('schools')
  async getAllSchools() {
    return this.superAdminService.getAllSchoolsWithStats();
  }

  @Get('schools/:id/stats')
  async getSchoolStats(@Param('id') schoolId: string) {
    return this.superAdminService.getSchoolStats(schoolId);
  }

  @Get('features')
  async getAllFeatures() {
    return this.superAdminService.getAllFeatures();
  }

  @Get('schools/:id/features')
  async getSchoolFeatures(@Param('id') schoolId: string) {
    return this.superAdminService.getSchoolFeatures(schoolId);
  }

  @Patch('schools/:id/features')
  async updateSchoolFeatures(
    @Param('id') schoolId: string,
    @Body() dto: UpdateSchoolFeaturesDto,
  ) {
    return this.superAdminService.assignFeaturesToSchool(schoolId, dto.featureCodes);
  }

  @Patch('schools/:id/status')
  async toggleStatus(
    @Param('id') id: string,
    @Body('status') status: 'active' | 'inactive',
  ) {
    return this.superAdminService.toggleSchoolStatus(id, status);
  }

  @Patch('schools/:id/credentials')
  async updateCredentials(
    @Param('id') id: string,
    @Body() dto: UpdateSchoolCredentialsDto,
  ) {
    return this.superAdminService.updateSchoolCredentials(id, dto);
  }

  @Get('settings')
  async getSettings() {
    return this.superAdminService.getSettings();
  }

  @Patch('settings')
  async updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.superAdminService.updateSettings(dto);
  }

  @Get('profile/:id')
  async getProfile(@Param('id') id: string) {
    return this.superAdminService.getAdminProfile(id);
  }

  @Patch('profile/:id')
  async updateProfile(@Param('id') id: string, @Body() dto: UpdateProfileDto) {
    return this.superAdminService.updateAdminProfile(id, dto);
  }
}
