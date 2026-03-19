import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(EmailService.name);

  constructor(private configService: ConfigService) {
    const host = this.configService.get<string>('MAIL_HOST');
    const port = this.configService.get<number>('MAIL_PORT');
    const user = this.configService.get<string>('MAIL_USER');
    const pass = this.configService.get<string>('MAIL_PASSWORD');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // Auto-secure for port 465
      auth: {
        user,
        pass,
      },
    });
  }

  async sendPasswordResetEmail(to: string, resetLink: string) {
    const subject = 'Password Reset Request - SchoolSync';
    const from = this.configService.get<string>('MAIL_FROM');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <h2 style="color: #333; text-align: center;">SchoolSync</h2>
        <div style="background-color: #f9f9f9; padding: 20px; border-radius: 10px;">
          <p style="color: #666;">Hello,</p>
          <p style="color: #666;">We received a request to reset your password. Click the button below to reset it.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetLink}" style="background-color: #4F46E5; color: white; padding: 12px 30px; border-radius: 6px; text-decoration: none; font-weight: bold;">Reset Password</a>
          </div>
          <p style="color: #999; font-size: 13px;">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
        </div>
      </div>
    `;

    try {
      await this.transporter.sendMail({ from, to, subject, html });
      this.logger.log(`Password reset email sent to ${to}`);
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to send reset email to ${to}`, err.stack);
    }
  }

  async sendPasswordEmail(to: string, password: string) {
    const subject = 'Your AnG Club Account Password';
    const from = this.configService.get<string>('MAIL_FROM');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #333;">AnG Club</h2>
        </div>
        <div style="background-color: #f9f9f9; padding: 20px; border-radius: 10px; text-align: center;">
          <p style="color: #666; font-size: 16px;">Hello,</p>
          <p style="color: #666; font-size: 16px;">Please use the following password to access your AnG Club account.</p>
          
          <div style="margin: 20px 0;">
            <span style="color: #4CAF50; letter-spacing: 2px; font-size: 28px; font-weight: bold; background-color: #e8f5e9; padding: 10px 20px; border-radius: 5px; display: inline-block;">
              ${password}
            </span>
          </div>

          <p style="color: #999; font-size: 14px;">For your security, we highly recommend changing your password immediately after logging in.</p>
        </div>
        <div style="margin-top: 20px; text-align: center; color: #aaa; font-size: 12px;">
          <p>If you didn't request this account or password, please contact our support team.</p>
          <p>&copy; 2026 AnG Club Ecosystem. All rights reserved.</p>
        </div>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from,
        to,
        subject,
        html,
      });
      this.logger.log(`Password email sent successfully to ${to}`);
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to send password email to ${to}`, err.stack);
    }
  }
}
