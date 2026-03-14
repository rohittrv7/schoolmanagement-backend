import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { Book } from './entities/book.entity';
import { BookIssue } from './entities/book-issue.entity';
import { BookReturn } from './entities/book-return.entity';
import { Fine } from './entities/fine.entity';
import { Reservation } from './entities/reservation.entity';
import { CommonModule } from '../../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Book, BookIssue, BookReturn, Fine, Reservation]),
    CommonModule,
  ],
  controllers: [LibraryController],
  providers: [LibraryService],
  exports: [LibraryService],
})
export class LibraryModule {}
