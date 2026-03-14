import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ParentsService } from './parents.service';
import { CreateParentDto } from './dto/create-parent.dto';
import { UpdateParentDto } from './dto/update-parent.dto';
import { LinkStudentDto } from './dto/link-student.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@Controller('parents')
@UseGuards(JwtAuthGuard)
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  @Post()
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() createParentDto: CreateParentDto,
  ) {
    return this.parentsService.create(user, createParentDto);
  }

  @Get()
  findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limit = pageSize ? parseInt(pageSize, 10) : 20;
    return this.parentsService.findAll(user, pageNum, limit);
  }

  @Get(':id')
  findOne(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.parentsService.findOne(user, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() updateParentDto: UpdateParentDto,
  ) {
    return this.parentsService.update(user, id, updateParentDto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.parentsService.remove(user, id);
  }

  @Post(':id/students')
  linkStudent(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') parentId: string,
    @Body() linkStudentDto: LinkStudentDto,
  ) {
    return this.parentsService.linkStudent(
      user,
      parentId,
      linkStudentDto.studentId,
    );
  }

  @Delete(':id/students/:studentId')
  unlinkStudent(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') parentId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.parentsService.unlinkStudent(user, parentId, studentId);
  }

  @Get(':id/students')
  async getLinkedStudents(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') parentId: string,
  ) {
    const result = await this.parentsService.findOne(user, parentId);
    return {
      success: true,
      data: result.parent.parentStudents || [],
    };
  }
}
