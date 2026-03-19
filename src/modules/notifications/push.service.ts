import { Injectable, OnModuleInit } from '@nestjs/common';
import * as webpush from 'web-push';

// In-memory store: studentId -> PushSubscription[]
// In production, store in DB/Redis
const pushSubscriptions = new Map<string, webpush.PushSubscription[]>();

@Injectable()
export class PushService implements OnModuleInit {
  onModuleInit() {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:support@schoolsync.com',
      process.env.VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );
  }

  saveSubscription(studentId: string, subscription: webpush.PushSubscription) {
    const existing = pushSubscriptions.get(studentId) || [];
    // Avoid duplicate endpoints
    const alreadyExists = existing.some(
      (s) => s.endpoint === subscription.endpoint,
    );
    if (!alreadyExists) {
      existing.push(subscription);
      pushSubscriptions.set(studentId, existing);
    }
  }

  removeSubscription(studentId: string, endpoint: string) {
    const existing = pushSubscriptions.get(studentId) || [];
    pushSubscriptions.set(
      studentId,
      existing.filter((s) => s.endpoint !== endpoint),
    );
  }

  async sendPush(
    studentId: string,
    payload: {
      title: string;
      body: string;
      icon?: string;
      tag?: string;
      requireInteraction?: boolean;
      actions?: { action: string; title: string; icon?: string }[];
      data?: any;
    },
  ) {
    const subscriptions = pushSubscriptions.get(studentId) || [];
    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webpush.sendNotification(sub, JSON.stringify(payload)),
      ),
    );

    // Remove expired/invalid subscriptions
    results.forEach((result, i) => {
      if (
        result.status === 'rejected' &&
        (result.reason?.statusCode === 410 ||
          result.reason?.statusCode === 404)
      ) {
        this.removeSubscription(studentId, subscriptions[i].endpoint);
      }
    });
  }

  getVapidPublicKey() {
    return process.env.VAPID_PUBLIC_KEY;
  }

  /** Send push to ALL subscribed users (for announcements) */
  async broadcastPush(payload: {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
    url?: string;
    data?: any;
  }) {
    const allEntries = Array.from(pushSubscriptions.entries());
    const allSubs: { userId: string; sub: webpush.PushSubscription }[] = [];
    for (const [userId, subs] of allEntries) {
      for (const sub of subs) {
        allSubs.push({ userId, sub });
      }
    }

    const results = await Promise.allSettled(
      allSubs.map(({ sub }) =>
        webpush.sendNotification(sub, JSON.stringify(payload)),
      ),
    );

    // Clean up expired subscriptions
    results.forEach((result, i) => {
      if (
        result.status === 'rejected' &&
        (result.reason?.statusCode === 410 || result.reason?.statusCode === 404)
      ) {
        this.removeSubscription(allSubs[i].userId, allSubs[i].sub.endpoint);
      }
    });
  }
}
