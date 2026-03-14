import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { Book } from './entities/book.entity';
import { BookIssue } from './entities/book-issue.entity';
import { BookReturn } from './entities/book-return.entity';
import { Fine } from './entities/fine.entity';
import { Reservation } from './entities/reservation.entity';
import {
  CreateBookDto,
  IssueBookDto,
  ReturnBookDto,
  CreateReservationDto,
} from './dto/book.dto';

@Injectable()
export class LibraryService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
  ) {}

  // ==========================================
  // BOOK CATALOG MANAGEMENT
  // ==========================================

  async createBook(user: CurrentUserPayload, dto: CreateBookDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const bookRepo = tenantDataSource.getRepository(Book);

      // Check for duplicate ISBN
      const existing = await bookRepo.findOne({ where: { isbn: dto.isbn } });
      if (existing) {
        throw new ConflictException('Book with this ISBN already exists');
      }

      const book = bookRepo.create({
        ...dto,
        schoolId: user.schoolId,
        availableQuantity: dto.totalQuantity,
      });

      const saved = await bookRepo.save(book);

      return {
        success: true,
        message: 'Book added successfully',
        book: saved,
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      console.error('Create Book Error:', error);
      throw new InternalServerErrorException('Failed to create book');
    }
  }

  async getBooks(user: CurrentUserPayload, search?: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const bookRepo = tenantDataSource.getRepository(Book);

      const queryBuilder = bookRepo.createQueryBuilder('book');
      queryBuilder.where('book.schoolId = :schoolId', {
        schoolId: user.schoolId,
      });
      queryBuilder.andWhere('book.status = :status', { status: 'active' });

      if (search) {
        queryBuilder.andWhere(
          '(book.title ILIKE :search OR book.author ILIKE :search OR book.isbn ILIKE :search)',
          { search: `%${search}%` },
        );
      }

      const books = await queryBuilder.getMany();

      return {
        success: true,
        books,
      };
    } catch (error) {
      console.error('Get Books Error:', error);
      throw new InternalServerErrorException('Failed to get books');
    }
  }

  // ==========================================
  // BOOK ISSUE PROCESS
  // ==========================================

  async issueBook(user: CurrentUserPayload, dto: IssueBookDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const result = await tenantDataSource.transaction(
        async (transactionalEntityManager) => {
          const bookRepo = transactionalEntityManager.getRepository(Book);
          const bookIssueRepo =
            transactionalEntityManager.getRepository(BookIssue);
          const fineRepo = transactionalEntityManager.getRepository(Fine);

          // Get book
          const book = await bookRepo.findOne({ where: { id: dto.bookId } });
          if (!book) {
            throw new NotFoundException('Book not found');
          }

          // Check availability
          if (book.availableQuantity <= 0) {
            throw new BadRequestException('Book not available');
          }

          // Check student borrowing limit (max 3 books)
          const activeIssues = await bookIssueRepo.count({
            where: { studentId: dto.studentId, status: 'active' },
          });
          if (activeIssues >= 3) {
            throw new BadRequestException(
              'Student has reached maximum borrowing limit (3 books)',
            );
          }

          // Check for overdue books
          const overdueIssues = await bookIssueRepo
            .createQueryBuilder('issue')
            .where('issue.studentId = :studentId', {
              studentId: dto.studentId,
            })
            .andWhere('issue.status = :status', { status: 'active' })
            .andWhere('issue.dueDate < :today', { today: new Date() })
            .getCount();

          if (overdueIssues > 0) {
            throw new BadRequestException(
              'Student has overdue books. Cannot issue new books.',
            );
          }

          // Check pending fines
          const pendingFines = await fineRepo
            .createQueryBuilder('fine')
            .where('fine.studentId = :studentId', {
              studentId: dto.studentId,
            })
            .andWhere('fine.status = :status', { status: 'pending' })
            .select('SUM(fine.amount)', 'total')
            .getRawOne();

          const totalFines = parseFloat(pendingFines?.total || '0');
          if (totalFines > 100) {
            throw new BadRequestException(
              `Student has pending fines of ₹${totalFines}. Cannot issue new books.`,
            );
          }

          // Create book issue
          const issueDate = new Date();
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 14); // 14 days from issue

          const bookIssue = bookIssueRepo.create({
            bookId: dto.bookId,
            studentId: dto.studentId,
            schoolId: user.schoolId,
            issueDate,
            dueDate,
            issuedBy: user.id,
            notes: dto.notes,
            status: 'active',
          });

          await bookIssueRepo.save(bookIssue);

          // Decrement available quantity
          book.availableQuantity -= 1;
          await bookRepo.save(book);

          return bookIssue;
        },
      );

      return {
        success: true,
        message: 'Book issued successfully',
        bookIssue: result,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      console.error('Issue Book Error:', error);
      throw new InternalServerErrorException('Failed to issue book');
    }
  }

  // ==========================================
  // BOOK RETURN PROCESS
  // ==========================================

  async returnBook(user: CurrentUserPayload, dto: ReturnBookDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const result = await tenantDataSource.transaction(
        async (transactionalEntityManager) => {
          const bookRepo = transactionalEntityManager.getRepository(Book);
          const bookIssueRepo =
            transactionalEntityManager.getRepository(BookIssue);
          const bookReturnRepo =
            transactionalEntityManager.getRepository(BookReturn);
          const fineRepo = transactionalEntityManager.getRepository(Fine);

          // Get book issue
          const bookIssue = await bookIssueRepo.findOne({
            where: { id: dto.bookIssueId },
            relations: ['book'],
          });
          if (!bookIssue) {
            throw new NotFoundException('Book issue not found');
          }

          if (bookIssue.status !== 'active') {
            throw new BadRequestException('Book already returned');
          }

          // Calculate late fine
          const returnDate = new Date();
          let lateFine = 0;
          if (returnDate > bookIssue.dueDate) {
            const daysLate = Math.floor(
              (returnDate.getTime() - bookIssue.dueDate.getTime()) /
                (1000 * 60 * 60 * 24),
            );
            lateFine = daysLate * 5; // ₹5 per day
          }

          // Calculate damage fine
          let damageFine = 0;
          if (dto.condition === 'damaged') {
            damageFine = 50; // ₹50 for damage
          } else if (dto.condition === 'lost') {
            damageFine = 500; // ₹500 for lost book
          }

          // Create book return record
          const bookReturn = bookReturnRepo.create({
            bookIssueId: dto.bookIssueId,
            returnDate,
            condition: dto.condition || 'good',
            lateFine,
            damageFine,
            returnedTo: user.id,
            notes: dto.notes,
          });
          await bookReturnRepo.save(bookReturn);

          // Update book issue
          bookIssue.status = 'returned';
          bookIssue.returnDate = returnDate;
          await bookIssueRepo.save(bookIssue);

          // Increment available quantity
          const book = await bookRepo.findOne({
            where: { id: bookIssue.bookId },
          });
          if (book) {
            book.availableQuantity += 1;
            await bookRepo.save(book);
          }

          // Create fine if applicable
          if (lateFine > 0) {
            const fine = fineRepo.create({
              studentId: bookIssue.studentId,
              schoolId: user.schoolId,
              bookIssueId: bookIssue.id,
              amount: lateFine,
              reason: 'late_return',
              status: 'pending',
            });
            await fineRepo.save(fine);
          }

          if (damageFine > 0) {
            const fine = fineRepo.create({
              studentId: bookIssue.studentId,
              schoolId: user.schoolId,
              bookIssueId: bookIssue.id,
              amount: damageFine,
              reason: dto.condition === 'lost' ? 'lost_book' : 'damage',
              status: 'pending',
            });
            await fineRepo.save(fine);
          }

          return { bookReturn, lateFine, damageFine };
        },
      );

      return {
        success: true,
        message: 'Book returned successfully',
        bookReturn: result.bookReturn,
        lateFine: result.lateFine,
        damageFine: result.damageFine,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      console.error('Return Book Error:', error);
      throw new InternalServerErrorException('Failed to return book');
    }
  }

  // ==========================================
  // FINE MANAGEMENT
  // ==========================================

  async getStudentFines(user: CurrentUserPayload, studentId: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const fineRepo = tenantDataSource.getRepository(Fine);

      const fines = await fineRepo.find({
        where: { studentId },
        order: { createdAt: 'DESC' },
      });

      const totalPending = fines
        .filter((f) => f.status === 'pending')
        .reduce((sum, f) => sum + parseFloat(f.amount.toString()), 0);

      return {
        success: true,
        fines,
        totalPending,
      };
    } catch (error) {
      console.error('Get Student Fines Error:', error);
      throw new InternalServerErrorException('Failed to get fines');
    }
  }

  async markFinePaid(user: CurrentUserPayload, fineId: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const fineRepo = tenantDataSource.getRepository(Fine);

      const fine = await fineRepo.findOne({ where: { id: fineId } });
      if (!fine) {
        throw new NotFoundException('Fine not found');
      }

      fine.status = 'paid';
      fine.paidAt = new Date();
      await fineRepo.save(fine);

      return {
        success: true,
        message: 'Fine marked as paid',
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Mark Fine Paid Error:', error);
      throw new InternalServerErrorException('Failed to mark fine as paid');
    }
  }

  // ==========================================
  // RESERVATION SYSTEM
  // ==========================================

  async createReservation(user: CurrentUserPayload, dto: CreateReservationDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const reservationRepo = tenantDataSource.getRepository(Reservation);
      const bookRepo = tenantDataSource.getRepository(Book);

      // Check if book is available
      const book = await bookRepo.findOne({ where: { id: dto.bookId } });
      if (!book) {
        throw new NotFoundException('Book not found');
      }

      if (book.availableQuantity > 0) {
        throw new BadRequestException(
          'Book is available. Please issue directly.',
        );
      }

      // Check student reservation limit (max 2)
      const activeReservations = await reservationRepo.count({
        where: { studentId: dto.studentId, status: 'active' },
      });
      if (activeReservations >= 2) {
        throw new BadRequestException(
          'Student has reached maximum reservation limit (2 books)',
        );
      }

      // Get queue position
      const queueCount = await reservationRepo.count({
        where: { bookId: dto.bookId, status: 'active' },
      });

      const reservation = reservationRepo.create({
        bookId: dto.bookId,
        studentId: dto.studentId,
        schoolId: user.schoolId,
        queuePosition: queueCount + 1,
        status: 'active',
      });

      const saved = await reservationRepo.save(reservation);

      return {
        success: true,
        message: 'Reservation created successfully',
        reservation: saved,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      console.error('Create Reservation Error:', error);
      throw new InternalServerErrorException('Failed to create reservation');
    }
  }

  // ==========================================
  // STUDENT LIBRARY CARD
  // ==========================================

  async getStudentLibraryCard(user: CurrentUserPayload, studentId: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const bookIssueRepo = tenantDataSource.getRepository(BookIssue);
      const fineRepo = tenantDataSource.getRepository(Fine);

      // Get current issues
      const currentIssues = await bookIssueRepo.find({
        where: { studentId, status: 'active' },
        relations: ['book'],
        order: { dueDate: 'ASC' },
      });

      // Get pending fines
      const pendingFines = await fineRepo.find({
        where: { studentId, status: 'pending' },
      });

      const totalFines = pendingFines.reduce(
        (sum, f) => sum + parseFloat(f.amount.toString()),
        0,
      );

      return {
        success: true,
        currentIssues,
        pendingFines,
        totalFines,
      };
    } catch (error) {
      console.error('Get Library Card Error:', error);
      throw new InternalServerErrorException('Failed to get library card');
    }
  }

  async getLibraryReport(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const bookRepo = tenantDataSource.getRepository(Book);
      const bookIssueRepo = tenantDataSource.getRepository(BookIssue);
      const fineRepo = tenantDataSource.getRepository(Fine);

      const totalBooksIssued = await bookIssueRepo.count();
      const totalBooksReturned = await bookIssueRepo.count({ where: { status: 'returned' } });
      const totalOverdue = await bookIssueRepo.count({ where: { status: 'overdue' } });

      // Most borrowed books
      const issuedBooks = await bookIssueRepo.find({ relations: ['book'] });
      const borrowCountMap: Record<string, { title: string; author: string; count: number }> = {};
      for (const issue of issuedBooks) {
        if (issue.book) {
          if (!borrowCountMap[issue.bookId]) {
            borrowCountMap[issue.bookId] = { title: issue.book.title, author: issue.book.author, count: 0 };
          }
          borrowCountMap[issue.bookId].count++;
        }
      }
      const mostBorrowedBooks = Object.entries(borrowCountMap)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 5)
        .map(([bookId, data]) => ({ bookId, title: data.title, author: data.author, borrowCount: data.count }));

      // Category distribution
      const allBooks = await bookRepo.find();
      const categoryMap: Record<string, { totalBooks: number; borrowCount: number }> = {};
      for (const book of allBooks) {
        if (!categoryMap[book.category]) categoryMap[book.category] = { totalBooks: 0, borrowCount: 0 };
        categoryMap[book.category].totalBooks++;
      }
      for (const issue of issuedBooks) {
        if (issue.book && categoryMap[issue.book.category]) {
          categoryMap[issue.book.category].borrowCount++;
        }
      }
      const categoryWiseDistribution = Object.entries(categoryMap).map(([category, data]) => ({
        category,
        totalBooks: data.totalBooks,
        borrowCount: data.borrowCount,
      }));

      // Fine collection
      const allFines = await fineRepo.find();
      const totalFineCollected = allFines
        .filter((f) => f.status === 'paid')
        .reduce((sum, f) => sum + parseFloat(f.amount.toString()), 0);
      const totalFinePending = allFines
        .filter((f) => f.status === 'pending')
        .reduce((sum, f) => sum + parseFloat(f.amount.toString()), 0);

      const totalBooks = await bookRepo.count();
      const utilizationPercentage = totalBooks > 0
        ? Math.round((totalBooksIssued / totalBooks) * 100)
        : 0;

      return {
        success: true,
        data: {
          totalBooksIssued,
          totalBooksReturned,
          totalOverdue,
          mostBorrowedBooks,
          categoryWiseDistribution,
          fineCollection: { totalCollected: totalFineCollected, totalPending: totalFinePending },
          utilizationPercentage,
        },
      };
    } catch (error) {
      console.error('Get Library Report Error:', error);
      throw new InternalServerErrorException('Failed to get library report');
    }
  }
}
