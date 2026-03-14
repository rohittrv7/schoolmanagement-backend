import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { Mark } from './entities/mark.entity';
import { SubmitMarksDto } from './dto/marks.dto';

const GRADE_THRESHOLDS = [
  { min: 90, grade: 'A+' },
  { min: 80, grade: 'A' },
  { min: 70, grade: 'B+' },
  { min: 60, grade: 'B' },
  { min: 50, grade: 'C' },
  { min: 40, grade: 'D' },
  { min: 0, grade: 'F' },
];

function calculateGrade(marks: number, total: number): string {
  const pct = (marks / total) * 100;
  return GRADE_THRESHOLDS.find((t) => pct >= t.min)?.grade || 'F';
}

@Injectable()
export class MarksService {
  constructor(private readonly tenantConnectionService: TenantConnectionService) {}

  async submitMarks(user: CurrentUserPayload, dto: SubmitMarksDto) {
    try {
      const ds = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      const markRepo = ds.getRepository(Mark);

      const saved = [];
      for (const entry of dto.marks) {
        const grade = calculateGrade(entry.marks, 100);
        const existing = await markRepo.findOne({
          where: { studentId: entry.studentId, subject: dto.subject, examName: dto.examName },
        });

        if (existing) {
          existing.marks = entry.marks;
          existing.grade = grade;
          existing.submittedBy = user.email;
          saved.push(await markRepo.save(existing));
        } else {
          const mark = markRepo.create({
            studentId: entry.studentId,
            classId: dto.classId,
            section: dto.section,
            subject: dto.subject,
            examName: dto.examName,
            marks: entry.marks,
            totalMarks: 100,
            grade,
            submittedBy: user.email,
          });
          saved.push(await markRepo.save(mark));
        }
      }

      return { success: true, count: saved.length, message: 'Marks saved successfully' };
    } catch (error) {
      console.error('Submit Marks Error:', error);
      throw new InternalServerErrorException('Failed to submit marks');
    }
  }

  async getMyReportCard(user: CurrentUserPayload) {
    try {
      const ds = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      const markRepo = ds.getRepository(Mark);

      const marks = await markRepo.find({ where: { studentId: user.id } });

      // Group by examName
      const examMap: Record<string, { subject: string; marks: number; total: number; grade: string }[]> = {};
      for (const m of marks) {
        if (!examMap[m.examName]) examMap[m.examName] = [];
        examMap[m.examName].push({
          subject: m.subject,
          marks: parseFloat(m.marks.toString()),
          total: m.totalMarks,
          grade: m.grade || calculateGrade(parseFloat(m.marks.toString()), m.totalMarks),
        });
      }

      return {
        success: true,
        data: {
          exams: Object.keys(examMap),
          results: examMap,
        },
      };
    } catch (error) {
      console.error('Get Report Card Error:', error);
      throw new InternalServerErrorException('Failed to get report card');
    }
  }

  async getClassStudentsForMarks(user: CurrentUserPayload, classId: string, section: string) {
    try {
      const ds = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      // Import Student entity dynamically to avoid circular deps
      const studentRepo = ds.getRepository('Student');
      const students = await studentRepo.find({
        where: { classId, section },
        select: ['id', 'name', 'rollNo'],
        order: { rollNo: 'ASC' },
      });

      return { success: true, data: students };
    } catch (error) {
      console.error('Get Students For Marks Error:', error);
      throw new InternalServerErrorException('Failed to get students');
    }
  }
}
