import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SchedulesService } from './schedules.service';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { GetSchedulesQueryDto } from './dto/get-schedules-query.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@Controller('schedules')
@UseGuards(JwtAuthGuard)
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  @Post()
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() createScheduleDto: CreateScheduleDto,
  ) {
    return this.schedulesService.create(user, createScheduleDto);
  }

  @Get('my-schedule')
  getMySchedule(@CurrentUser() user: CurrentUserPayload) {
    return this.schedulesService.getMySchedule(user);
  }

  @Get()
  findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() queryDto: GetSchedulesQueryDto,
  ) {
    return this.schedulesService.findAll(user, queryDto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.schedulesService.remove(user, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() updateDto: CreateScheduleDto,
  ) {
    return this.schedulesService.update(user, id, updateDto);
  }
}
