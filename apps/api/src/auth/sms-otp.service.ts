import * as crypto from 'crypto';
import { Logger } from '@nestjs/common';

export interface DltSmsConfig {
  provider: 'fast2sms' | 'msg91' | 'textlocal' | 'custom';
  apiKey: string;
  senderId: string;
  entityId: string;
  templateId: string;
  dltTeId: string;
  gatewayUrl?: string;
  messageTemplate: string;
}

export function getDltConfig(): DltSmsConfig {
  const provider =
    (process.env['SMS_GATEWAY_PROVIDER'] as DltSmsConfig['provider']) ||
    (process.env['MSG91_AUTH_KEY'] ? 'msg91' : 'fast2sms');

  return {
    provider,
    apiKey: process.env['MSG91_AUTH_KEY'] || process.env['SMS_API_KEY'] || '',
    senderId: process.env['MSG91_SENDER_ID'] || process.env['SMS_SENDER_ID'] || 'NXGATE',
    entityId: process.env['DLT_ENTITY_ID'] || '',
    templateId:
      process.env['MSG91_OTP_FLOW_ID'] ||
      process.env['MSG91_OTP_TEMPLATE_ID'] ||
      process.env['DLT_TEMPLATE_ID'] ||
      '',
    dltTeId: process.env['MSG91_OTP_DLT_TE_ID'] || process.env['DLT_TEMPLATE_ID'] || '',
    gatewayUrl: process.env['SMS_GATEWAY_URL'] || '',
    messageTemplate:
      process.env['SMS_MESSAGE_TEMPLATE'] ||
      '{OTP} is your OTP for NexBuild ERP login. Valid for 10 minutes. Do not share this code with anyone. - NexBuild Technologies',
  };
}

export function generateSecureOtp(digits: number = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return crypto.randomInt(min, max).toString();
}

function normalizeIndianMobile(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

const logger = new Logger('SmsOtpDispatcher');

export async function dispatchSmsOtp(phone: string, otp: string): Promise<boolean> {
  const cfg = getDltConfig();
  if (!cfg.apiKey) {
    logger.warn('SMS_OTP_ENABLED is true but no SMS API key / MSG91_AUTH_KEY is configured.');
    return false;
  }

  const mobile = normalizeIndianMobile(phone);
  if (!mobile || mobile.length < 10) {
    logger.warn(`Cannot send OTP: invalid mobile number "${phone}".`);
    return false;
  }

  const message = cfg.messageTemplate.replace('{OTP}', otp);

  try {
    if (cfg.provider === 'msg91') {
      const res = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: cfg.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: cfg.templateId,
          short_url: '0',
          recipients: [
            {
              mobiles: mobile,
              var1: otp,
              var2: 'NexBuild ERP',
              var3: '10',
              VAR1: otp,
              VAR2: 'NexBuild ERP',
              VAR3: '10',
              var: otp,
              OTP: otp,
              otp: otp,
            },
          ],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        logger.error(`MSG91 OTP send failed (${res.status}): ${body}`);
        return false;
      }
      return true;
    }

    if (cfg.provider === 'fast2sms') {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: cfg.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'dlt',
          sender_id: cfg.senderId,
          message: cfg.templateId || message,
          variables_values: otp,
          flash: 0,
          numbers: mobile.slice(-10),
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        logger.error(`Fast2SMS OTP send failed (${res.status}): ${body}`);
        return false;
      }
      return true;
    }

    if (cfg.provider === 'textlocal') {
      const params = new URLSearchParams({
        apikey: cfg.apiKey,
        numbers: mobile,
        sender: cfg.senderId,
        message,
      });
      const res = await fetch(`https://api.textlocal.in/send/?${params.toString()}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const body = await res.text();
        logger.error(`TextLocal OTP send failed (${res.status}): ${body}`);
        return false;
      }
      return true;
    }

    if (cfg.provider === 'custom' && cfg.gatewayUrl) {
      const res = await fetch(cfg.gatewayUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile,
          otp,
          message,
          senderId: cfg.senderId,
          templateId: cfg.templateId,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        logger.error(`Custom SMS OTP send failed (${res.status}): ${body}`);
        return false;
      }
      return true;
    }

    return false;
  } catch (err) {
    logger.error(`SMS OTP dispatch error: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}
