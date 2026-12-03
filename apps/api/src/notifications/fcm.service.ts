import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { and, eq, inArray } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { roles, userFcmTokens, users } from '../database/schema';

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);
  private readonly initialized: boolean;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService?: ConfigService,
  ) {
    const projectId =
      this.configService?.get<string>('firebase.projectId') ||
      process.env['FIREBASE_PROJECT_ID'];
    const clientEmail =
      this.configService?.get<string>('firebase.clientEmail') ||
      process.env['FIREBASE_CLIENT_EMAIL'];
    const rawPrivateKey =
      this.configService?.get<string>('firebase.privateKey') ||
      process.env['FIREBASE_PRIVATE_KEY'];

    if (projectId && clientEmail && rawPrivateKey) {
      const privateKey = rawPrivateKey.replace(/\\n/g, '\n');
      try {
        if (getApps().length === 0) {
          initializeApp({
            credential: cert({
              projectId,
              clientEmail,
              privateKey,
            }),
          });
        }
        this.initialized = true;
        this.logger.log(`Firebase Admin SDK initialized for project "${projectId}".`);
      } catch (err) {
        this.initialized = false;
        this.logger.warn(`Failed to initialize Firebase Admin SDK: ${(err as Error).message}`);
      }
    } else {
      this.initialized = false;
      this.logger.log(
        'FCM not configured yet (FIREBASE_PROJECT_ID / CLIENT_EMAIL / PRIVATE_KEY absent). Push sends will be skipped cleanly.',
      );
    }
  }

  get isConfigured(): boolean {
    return this.initialized;
  }

  async registerToken(
    tenantId: number,
    userId: number,
    input: {
      token: string;
      platform?: 'android' | 'ios' | 'web';
      deviceId?: string;
      appVersion?: string;
    },
  ) {
    const cleanToken = input.token.trim();
    const existing = await this.databaseService.db
      .select({ id: userFcmTokens.id })
      .from(userFcmTokens)
      .where(
        and(
          eq(userFcmTokens.tenantId, tenantId),
          eq(userFcmTokens.userId, userId),
          eq(userFcmTokens.token, cleanToken),
        ),
      )
      .limit(1);

    if (existing.length > 0 && existing[0]) {
      await this.databaseService.db
        .update(userFcmTokens)
        .set({
          tenantId,
          platform: input.platform || 'android',
          deviceId: input.deviceId || null,
          appVersion: input.appVersion || null,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(userFcmTokens.id, existing[0].id));
      return { success: true, updated: true };
    }

    await this.databaseService.db.insert(userFcmTokens).values({
      tenantId,
      userId,
      token: cleanToken,
      platform: input.platform || 'android',
      deviceId: input.deviceId || null,
      appVersion: input.appVersion || null,
      isActive: true,
    });
    return { success: true, registered: true };
  }

  async unregisterToken(userId: number, token?: string, tenantId?: number) {
    const scope = tenantId !== undefined
      ? [eq(userFcmTokens.tenantId, tenantId), eq(userFcmTokens.userId, userId)]
      : [eq(userFcmTokens.userId, userId)];

    if (token?.trim()) {
      await this.databaseService.db
        .update(userFcmTokens)
        .set({ isActive: false, updatedAt: new Date() })
        .where(and(...scope, eq(userFcmTokens.token, token.trim())));
    } else {
      await this.databaseService.db
        .update(userFcmTokens)
        .set({ isActive: false, updatedAt: new Date() })
        .where(and(...scope));
    }
    return { success: true };
  }

  async sendToUser(tenantId: number, userId: number, payload: PushPayload): Promise<void> {
    if (!this.initialized) return;
    try {
      const rows = await this.databaseService.db
        .select({ token: userFcmTokens.token })
        .from(userFcmTokens)
        .where(
          and(
            eq(userFcmTokens.tenantId, tenantId),
            eq(userFcmTokens.userId, userId),
            eq(userFcmTokens.isActive, true),
          ),
        );
      await this.dispatchTokens(rows.map((r) => r.token), payload);
    } catch (err) {
      this.logger.warn(`FCM sendToUser error for user ${userId}: ${(err as Error).message}`);
    }
  }

  async sendToRoles(tenantId: number, roleCodes: string[], payload: PushPayload): Promise<void> {
    if (!this.initialized || roleCodes.length === 0) return;
    try {
      const rows = await this.databaseService.db
        .select({ token: userFcmTokens.token })
        .from(userFcmTokens)
        .innerJoin(users, eq(userFcmTokens.userId, users.id))
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(
          and(
            eq(userFcmTokens.tenantId, tenantId),
            eq(users.tenantId, tenantId),
            eq(roles.tenantId, tenantId),
            eq(userFcmTokens.isActive, true),
            inArray(roles.code, roleCodes),
          ),
        );
      await this.dispatchTokens(rows.map((r) => r.token), payload);
    } catch (err) {
      this.logger.warn(`FCM sendToRoles error: ${(err as Error).message}`);
    }
  }

  private async dispatchTokens(tokens: string[], payload: PushPayload): Promise<void> {
    const uniqueTokens = Array.from(new Set(tokens.filter(Boolean)));
    if (uniqueTokens.length === 0) return;

    const res = await getMessaging().sendEachForMulticast({
      tokens: uniqueTokens,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      ...(payload.data ? { data: payload.data } : {}),
      android: {
        priority: 'high',
      },
    });

    const staleTokens: string[] = [];
    res.responses.forEach((resp, idx) => {
      const code = resp.error?.code;
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        const badToken = uniqueTokens[idx];
        if (badToken) staleTokens.push(badToken);
      }
    });

    if (staleTokens.length > 0) {
      await this.databaseService.db
        .update(userFcmTokens)
        .set({ isActive: false, updatedAt: new Date() })
        .where(inArray(userFcmTokens.token, staleTokens));
    }
  }
}
