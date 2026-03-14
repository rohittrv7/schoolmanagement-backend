import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { StaffService } from './staff.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { AssignStaffFeaturesDto } from './dto/assign-staff-features.dto';

@Controller('staff')
@UseGuards(JwtAuthGuard) // Sirf logged in school admin isko use kar sake
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  create(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateStaffDto) {
    return this.staffService.create(user, dto);
  }

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.staffService.findAll(user);
  }

  @Get('features')
  StaffFeatures(@CurrentUser() user: CurrentUserPayload) {
    return this.staffService.StaffFeatures(user);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateStaffDto,
  ) {
    return this.staffService.update(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.staffService.remove(user, id);
  }

  @Get(':id/features')
  getStaffFeatures(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.staffService.getStaffFeatures(user, id);
  }

  @Patch(':id/features')
  updateFeature(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: AssignStaffFeaturesDto,
  ) {
    return this.staffService.updateFeature(user, id, dto);
  }
}
