import {
  Controller,
  Post,
  Body,
  UseGuards,
  Get,
  Query,
  Patch,
  Param,
  Delete,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { GetStudentsQueryDto } from './dto/get-students-query.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

@ApiTags('Students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
// @RolesGuard(UserRole.ADMIN)
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create new student' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() createStudentDto: CreateStudentDto,
  ) {
    return this.studentsService.create(user, createStudentDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all students with filters' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() queryDto: GetStudentsQueryDto,
  ) {
    return this.studentsService.findAll(user, queryDto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update student details' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() updateStudentDto: UpdateStudentDto,
  ) {
    return this.studentsService.update(user, id, updateStudentDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete student' })
  async remove(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string, // URL se student ki ID nikalenge
  ) {
    return this.studentsService.remove(user, id);
  }

  // ==========================================
  // MULTI-ACCOUNT ENDPOINTS (WhatsApp-Style)
  // ==========================================

  @Post(':id/link-account')
  @ApiOperation({
    summary: 'Link sibling account (WhatsApp-style multi-account)',
  })
  async linkAccount(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() linkAccountDto: any,
  ) {
    return this.studentsService.linkAccount(
      user,
      id,
      linkAccountDto.email,
      linkAccountDto.password,
    );
  }

  @Delete(':id/unlink-account/:linkedId')
  @ApiOperation({ summary: 'Unlink sibling account' })
  async unlinkAccount(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Param('linkedId') linkedId: string,
  ) {
    return this.studentsService.unlinkAccount(user, id, linkedId);
  }

  @Get(':id/linked-accounts')
  @ApiOperation({ summary: 'Get all linked sibling accounts' })
  async getLinkedAccounts(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.studentsService.getLinkedAccounts(user, id);
  }

  @Post(':id/switch-account')
  @ApiOperation({ summary: 'Switch to linked account (like WhatsApp)' })
  async switchAccount(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() switchAccountDto: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.studentsService.switchAccount(
      user,
      id,
      switchAccountDto.targetStudentId,
    );

    // Set new JWT cookie for the switched account
    const isProduction = process.env.NODE_ENV === 'production';
    const isSameDomain = !!process.env.COOKIE_DOMAIN;
    res.cookie('Authentication', result.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isSameDomain ? 'lax' : 'none',
      ...(isSameDomain && { domain: process.env.COOKIE_DOMAIN }),
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    return {
      success: result.success,
      message: result.message,
      accessToken: result.accessToken,
      student: result.student,
    };
  }
}
