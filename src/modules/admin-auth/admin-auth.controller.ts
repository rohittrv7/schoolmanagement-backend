import { Controller, Body, Res, Get, UseGuards, Post, Patch, UnauthorizedException, Query } from '@nestjs/common';
import type { Response } from 'express';
import { AdminAuthService } from './admin-auth.service';
import { UniversalLoginDto } from './dto/admin-login.dto';
import { ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto, AdminChangePasswordDto } from './dto/forgot-password.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { ApiCookieAuth } from '@nestjs/swagger';

@Controller('admin-auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  private setCookie(res: Response, token: string) {
    const isProduction = process.env.NODE_ENV === 'production';
    const isSameDomain = !!process.env.COOKIE_DOMAIN; // set only on same-domain (Hostinger)

    res.cookie('Authentication', token, {
      httpOnly: true,
      secure: isProduction,
      // same-domain: 'lax' (more secure), cross-domain: 'none' (required for cross-origin)
      sameSite: isSameDomain ? 'lax' : 'none',
      // domain only set on same-domain deployment (e.g. .yoursite.com covers all subdomains)
      ...(isSameDomain && { domain: process.env.COOKIE_DOMAIN }),
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/',
    });
  }

  @Post('login')
  async login(@Body() dto: UniversalLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.adminAuthService.loginUniversal(dto);
    this.setCookie(res, result.accessToken);
    // Return accessToken in body too — frontend uses Bearer header (cross-origin safe)
    return { message: 'Login successful', data: { user: result.user, school: result.school }, accessToken: result.accessToken };
  }

  @Post('parent/login')
  async parentLogin(@Body() dto: UniversalLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.adminAuthService.loginUniversal(dto);
    if (result.user.role !== 'PARENT') throw new UnauthorizedException('Invalid credentials for parent login');
    this.setCookie(res, result.accessToken);
    return { message: 'Parent login successful', data: { user: result.user, school: result.school }, accessToken: result.accessToken };
  }

  @Get('my-features')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  getMyFeatures(@CurrentUser() user: CurrentUserPayload) {
    return this.adminAuthService.getMyActiveFeatures(user);
  }

  @Get('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    const isSameDomain = !!process.env.COOKIE_DOMAIN;
    res.cookie('Authentication', '', {
      httpOnly: true,
      secure: true,
      sameSite: isSameDomain ? 'lax' : 'none',
      ...(isSameDomain && { domain: process.env.COOKIE_DOMAIN }),
      expires: new Date(0),
      path: '/',
    });
    return { message: 'Logged out successfully' };
  }

  // ── Forgot / Reset Password ──────────────────────────────────────────────

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.adminAuthService.forgotPassword(dto);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto, @Query('school') schoolCode: string) {
    return this.adminAuthService.resetPassword(dto, schoolCode);
  }

  // ── Change Own Password ──────────────────────────────────────────────────

  @Patch('change-password')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  changePassword(@CurrentUser() user: CurrentUserPayload, @Body() dto: ChangePasswordDto) {
    return this.adminAuthService.changePassword(user, dto);
  }

  // ── Admin Change Password for Staff/Teacher/Student ─────────────────────

  @Patch('admin/change-password')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  adminChangePassword(@CurrentUser() user: CurrentUserPayload, @Body() dto: AdminChangePasswordDto) {
    return this.adminAuthService.adminChangePassword(user, dto);
  }

  // ── Dashboard Stats ──────────────────────────────────────────────────────

  @Get('dashboard/stats')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  getDashboardStats(@CurrentUser() user: CurrentUserPayload) {
    return this.adminAuthService.getDashboardStats(user);
  }

  // ── Profile ──────────────────────────────────────────────────────────────

  @Get('profile')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  getProfile(@CurrentUser() user: CurrentUserPayload) {
    return this.adminAuthService.getProfile(user);
  }

  @Patch('profile')
  @ApiCookieAuth('Authentication')
  @UseGuards(JwtAuthGuard)
  updateProfile(@CurrentUser() user: CurrentUserPayload, @Body() body: Record<string, any>) {
    return this.adminAuthService.updateProfile(user, body);
  }
}
