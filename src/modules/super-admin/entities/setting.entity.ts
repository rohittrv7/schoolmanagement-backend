import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('platform_settings')
export class PlatformSetting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 'SchoolSync' })
  platformName: string;

  @Column({ default: 'support@schoolsync.com' })
  supportEmail: string;

  @Column({ default: false })
  maintenanceMode: boolean;

  @Column({ default: true })
  emailNotifications: boolean;
}
