import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { MarksService } from './marks.service';
import { SubmitMarksDto } from './dto/marks.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('Marks')
@UseGuards(JwtAuthGuard)
@Controller('marks')
export class MarksController {
  constructor(private readonly marksService: MarksService) {}

  @Post('submit')
  @ApiOperation({ summary: 'Submit marks for a class' })
  async submitMarks(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SubmitMarksDto,
  ) {
    return this.marksService.submitMarks(user, dto);
  }

  @Get('my-report')
  @ApiOperation({ summary: 'Get student report card' })
  async getMyReportCard(@CurrentUser() user: CurrentUserPayload) {
    return this.marksService.getMyReportCard(user);
  }

  @Get('students')
  @ApiOperation({ summary: 'Get students for marks entry' })
  async getClassStudents(
    @CurrentUser() user: CurrentUserPayload,
    @Query('classId') classId: string,
    @Query('section') section: string,
  ) {
    return this.marksService.getClassStudentsForMarks(user, classId, section);
  }
}
