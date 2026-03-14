import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Query,
} from '@nestjs/common';
import { TeachersService } from './teachers.service';
import {
  CreateTeacherDto,
  GetTeachersQueryDto,
} from './dto/create-teacher.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@UseGuards(JwtAuthGuard)
@Controller('teachers')
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Post()
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateTeacherDto,
  ) {
    return this.teachersService.create(user, dto);
  }

  @Get('dropdown')
  getTeachersDropdown(@CurrentUser() user: CurrentUserPayload) {
    return this.teachersService.getTeachersDropdown(user);
  }

  @Get()
  findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() queryDto: GetTeachersQueryDto,
  ) {
    return this.teachersService.findAll(user, queryDto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateTeacherDto,
  ) {
    return this.teachersService.update(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.teachersService.remove(user, id);
  }
}
