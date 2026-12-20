import mongoose from 'mongoose';
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { AuditLog, type UserRole } from '../models/index.ts';

export class AppError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function generateOrderNumber(): string {
  const num = crypto.randomInt(100000, 999999);
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `SG-${stamp}-${num}`;
}

export function isSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeNoSqlInput(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeNoSqlInput);
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeNoSqlInput(val);
    }
    return clean;
  }
  return value;
}

export function sanitizeBodyMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeNoSqlInput(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeNoSqlInput(req.query) as Request['query'];
  }
  next();
}

export async function recordAuditLog(params: {
  actorId: string;
  actorEmail: string;
  actorRole: UserRole | string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}): Promise<void> {
  try {
    await AuditLog.create(params);
  } catch {
    // Non-blocking audit logging
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export const ORDER_STATUS_META: Record<
  string,
  { noteEn: string; noteTe: string }
> = {
  placed: {
    noteEn: 'Order placed and waiting for shop confirmation.',
    noteTe: 'ఆర్డర్ నమోదైంది. దుకాణం నిర్ధారణ కోసం వేచి ఉంది.',
  },
  accepted: {
    noteEn: 'Shop accepted your order.',
    noteTe: 'దుకాణం మీ ఆర్డర్‌ను ఆమోదించింది.',
  },
  preparing: {
    noteEn: 'Fresh items are being packed carefully.',
    noteTe: 'తాజా సరుకులను జాగ్రత్తగా ప్యాక్ చేస్తున్నారు.',
  },
  ready_for_pickup: {
    noteEn: 'Your order is packed and ready for store pickup.',
    noteTe: 'మీ ఆర్డర్ ప్యాక్ చేయబడింది. దుకాణంలో తీసుకోవడానికి సిద్ధంగా ఉంది.',
  },
  out_for_delivery: {
    noteEn: 'Your order is on the way to your address.',
    noteTe: 'మీ ఆర్డర్ మీ చిరునామాకు వస్తోంది.',
  },
  delivered: {
    noteEn: 'Order delivered successfully. Thank you for shopping!',
    noteTe: 'ఆర్డర్ విజయవంతంగా డెలివరీ చేయబడింది. ధన్యవాదాలు!',
  },
  cancelled: {
    noteEn: 'Order has been cancelled.',
    noteTe: 'ఆర్డర్ రద్దు చేయబడింది.',
  },
};
