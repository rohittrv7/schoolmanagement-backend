import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LibraryService } from './library.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import {
  CreateBookDto,
  IssueBookDto,
  ReturnBookDto,
  CreateReservationDto,
} from './dto/book.dto';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('Library')
@UseGuards(JwtAuthGuard)
@Controller('library')
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  // ==========================================
  // BOOK CATALOG ENDPOINTS
  // ==========================================

  @Post('books')
  @ApiOperation({ summary: 'Add new book to catalog' })
  async createBook(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateBookDto,
  ) {
    return this.libraryService.createBook(user, dto);
  }

  @Get('books')
  @ApiOperation({ summary: 'Get all books with optional search' })
  async getBooks(
    @CurrentUser() user: CurrentUserPayload,
    @Query('search') search?: string,
  ) {
    return this.libraryService.getBooks(user, search);
  }

  // ==========================================
  // BOOK ISSUE/RETURN ENDPOINTS
  // ==========================================

  @Post('issue')
  @ApiOperation({ summary: 'Issue book to student' })
  async issueBook(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: IssueBookDto,
  ) {
    return this.libraryService.issueBook(user, dto);
  }

  @Post('return')
  @ApiOperation({ summary: 'Return book from student' })
  async returnBook(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ReturnBookDto,
  ) {
    return this.libraryService.returnBook(user, dto);
  }

  // ==========================================
  // FINE MANAGEMENT ENDPOINTS
  // ==========================================

  @Get('fines/student/:studentId')
  @ApiOperation({ summary: 'Get student fines' })
  async getStudentFines(
    @CurrentUser() user: CurrentUserPayload,
    @Param('studentId') studentId: string,
  ) {
    return this.libraryService.getStudentFines(user, studentId);
  }

  @Patch('fines/:id/pay')
  @ApiOperation({ summary: 'Mark fine as paid' })
  async markFinePaid(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.libraryService.markFinePaid(user, id);
  }

  // ==========================================
  // RESERVATION ENDPOINTS
  // ==========================================

  @Post('reservations')
  @ApiOperation({ summary: 'Create book reservation' })
  async createReservation(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateReservationDto,
  ) {
    return this.libraryService.createReservation(user, dto);
  }

  // ==========================================
  // STUDENT LIBRARY CARD ENDPOINTS
  // ==========================================

  @Get('card/student/:studentId')
  @ApiOperation({ summary: 'Get student library card' })
  async getStudentLibraryCard(
    @CurrentUser() user: CurrentUserPayload,
    @Param('studentId') studentId: string,
  ) {
    return this.libraryService.getStudentLibraryCard(user, studentId);
  }

  @Get('reports')
  @ApiOperation({ summary: 'Get library analytics report' })
  async getLibraryReport(@CurrentUser() user: CurrentUserPayload) {
    return this.libraryService.getLibraryReport(user);
  }
}
