import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateAnnouncementDto,
  GetAnnouncementsQueryDto,
} from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Announcement } from './entities/announcement.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PushService } from '../notifications/push.service';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly pushService: PushService,
  ) {}

  // ==========================================
  // CREATE ANNOUNCEMENT
  // ==========================================
  async create(user: CurrentUserPayload, dto: CreateAnnouncementDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const announcementRepo = tenantDataSource.getRepository(Announcement);

      const newAnnouncement = announcementRepo.create(dto);
      const savedAnnouncement = await announcementRepo.save(newAnnouncement);

      // Broadcast real-time notification to all connected users (socket)
      this.notificationsGateway.broadcast('announcement', {
        id: savedAnnouncement.id,
        title: savedAnnouncement.title,
        message: savedAnnouncement.message,
        type: savedAnnouncement.type,
        targetAudience: savedAnnouncement.targetAudience,
        createdAt: savedAnnouncement.createdAt,
      });

      // Web Push — sends to all subscribed devices (shows in status bar like WhatsApp)
      const typeIcon: Record<string, string> = {
        Event: '🎉', Exam: '📝', Holiday: '🏖️', General: '📢',
      };
      const icon = typeIcon[savedAnnouncement.type] ?? '📢';
      this.pushService.broadcastPush({
        title: `${icon} ${savedAnnouncement.title}`,
        body: savedAnnouncement.message.slice(0, 150),
        tag: `announcement-${savedAnnouncement.id}`,
        url: '/notices',
        data: {
          type: savedAnnouncement.type,
          targetAudience: savedAnnouncement.targetAudience,
        },
      }).catch((err) => console.error('[Push] Broadcast failed:', err));

      return {
        success: true,
        message: 'Announcement posted successfully!',
        data: savedAnnouncement,
      };
    } catch (error) {
      console.error('Create Announcement Error:', error);
      throw new InternalServerErrorException('Failed to post announcement.');
    }
  }

  // ==========================================
  // GET ALL ANNOUNCEMENTS (With Basic Filter)
  // ==========================================
  async findAll(user: CurrentUserPayload, query: GetAnnouncementsQueryDto) {
    try {
      const { type, search, page = 1, limit = 10 } = query;
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const announcementRepo = tenantDataSource.getRepository(Announcement);

      const queryBuilder = announcementRepo.createQueryBuilder('announcement');

      // Filter by Type (e.g., only Holidays)
      if (type) {
        queryBuilder.andWhere('announcement.type = :type', { type });
      }

      // Search by Title or Message
      if (search) {
        queryBuilder.andWhere(
          '(announcement.title ILIKE :search OR announcement.message ILIKE :search)',
          { search: `%${search}%` },
        );
      }

      const skip = (page - 1) * limit;
      queryBuilder
        .orderBy('announcement.createdAt', 'DESC')
        .skip(skip)
        .take(limit);

      const [announcements, total] = await queryBuilder.getManyAndCount();

      return {
        success: true,
        data: announcements,
        meta: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      console.error('Fetch Announcements Error:', error);
      throw new InternalServerErrorException('Failed to fetch announcements.');
    }
  }

  // ==========================================
  // UPDATE ANNOUNCEMENT
  // ==========================================
  async update(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateAnnouncementDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const announcementRepo = tenantDataSource.getRepository(Announcement);

      const existing = await announcementRepo.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Announcement not found.');

      Object.assign(existing, dto);
      const updated = await announcementRepo.save(existing);

      return {
        success: true,
        message: 'Announcement updated successfully!',
        data: updated,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to update announcement.');
    }
  }

  // ==========================================
  // DELETE ANNOUNCEMENT
  // ==========================================
  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const announcementRepo = tenantDataSource.getRepository(Announcement);

      const existing = await announcementRepo.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Announcement not found.');

      await announcementRepo.delete(id);
      return { success: true, message: 'Announcement deleted successfully.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to delete announcement.');
    }
  }

  // ==========================================
  // GET NOTICES BASED ON USER ROLE (Formatted)
  // ==========================================
  async getMyNotices(user: CurrentUserPayload) {
    try {
      console.log(`[Announcements] getMyNotices → tenant: ${user.email}, role: ${user.role}, schoolId: ${user.schoolId}`);
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const announcementRepo = tenantDataSource.getRepository(Announcement);
      const userRole = user.role ? user.role.toUpperCase() : '';

      const queryBuilder = announcementRepo
        .createQueryBuilder('notice')
        .select([
          'notice.id',
          'notice.title',
          'notice.message',
          'notice.type',
          'notice.targetAudience',
          'notice.createdAt',
        ])
        .where('notice.status = :status', { status: 'active' });

      // Agar user ADMIN nahi hai, toh Role-Based filtering
      if (userRole !== 'ADMIN') {
        const allowedAudiences: string[] = ['All'];

        if (userRole === 'STUDENT') {
          allowedAudiences.push('Students');
        } else if (userRole === 'TEACHER') {
          allowedAudiences.push('Teachers');
        } else if (userRole === 'STAFF') {
          allowedAudiences.push('Staff');
        }

        queryBuilder.andWhere('notice.targetAudience IN (:...audiences)', {
          audiences: allowedAudiences,
        });
      }

      queryBuilder.orderBy('notice.createdAt', 'DESC').take(20);

      // Database se raw data nikalenge
      const rawNotices = await queryBuilder.getMany();

      // ==========================================
      // UI ke hisaab se data ko Format kar rahe hain
      // ==========================================
      const formattedNotices = rawNotices.map((notice) => {
        // Date ko "10 Mar 2025" format me convert karna
        const dateObj = new Date(notice.createdAt);
        const formattedDate = dateObj
          .toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
          .replace(',', ''); // Safety ke liye comma hata diya

        return {
          id: notice.id,
          title: notice.title,
          message: notice.message,
          date: formattedDate,
          // Frontend UI type ko lowercase me expect kar raha hai
          type: notice.type ? notice.type.toLowerCase() : 'general',
        };
      });

      return {
        success: true,
        data: formattedNotices, // 👈 Ab yahan wahi array jayega jo aapko chahiye
      };
    } catch (error) {
      console.error(`[Announcements] getMyNotices FAILED → tenant: ${user.email}`, error?.message ?? error);
      throw new InternalServerErrorException('Failed to fetch announcements.');
    }
  }
}
