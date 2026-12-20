import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { User, type UserRole } from '../models/index.ts';
import { AppError, isValidObjectId } from '../utils/helpers.ts';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token || null;
  }
  return null;
}

export async function authenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, 'Please sign in to continue.');
    }

    let payload: { sub?: string; role?: string };
    try {
      payload = jwt.verify(token, env.jwtSecret) as { sub?: string; role?: string };
    } catch {
      throw new AppError(401, 'Session expired or invalid. Please sign in again.');
    }

    if (!payload.sub || !isValidObjectId(payload.sub)) {
      throw new AppError(401, 'Invalid session token.');
    }

    const user = await User.findById(payload.sub).select('-passwordHash').lean();
    if (!user) {
      throw new AppError(401, 'Account not found.');
    }
    if (user.status !== 'active') {
      throw new AppError(403, 'Your account has been suspended.');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      phone: user.phone || '',
      role: user.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = jwt.verify(token, env.jwtSecret) as { sub?: string };
    if (payload.sub && isValidObjectId(payload.sub)) {
      const user = await User.findById(payload.sub).select('-passwordHash').lean();
      if (user && user.status === 'active') {
        req.user = {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          phone: user.phone || '',
          role: user.role,
        };
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}
