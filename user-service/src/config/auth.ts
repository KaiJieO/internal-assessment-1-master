import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from "path";
import {UserRoleInfo} from "../schema/express.schema";

// Load public key once at startup
const publicKey = fs.readFileSync(
  path.join(__dirname, '../config/keys/auth_public_key.pem'),
  'utf8'
);

// Utility function to verify token
export const verifyToken = (token: string): Promise<UserRoleInfo> => {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      publicKey,
      {
        algorithms: ['RS256'], // Explicitly specify RSA algorithm
      },
      (err, decoded) => {
        if (err) {
          reject(err);
        } else {
          resolve(decoded as UserRoleInfo);
        }
      }
    );
  });
};

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ message: 'No token provided' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded: UserRoleInfo = await verifyToken(token);

    // Check token expiration
    const currentTimestamp = Math.floor(Date.now() / 1000);
    if (decoded.exp && decoded.exp < currentTimestamp) {
      res.status(401).json({ message: 'Token has expired' });
      return;
    }

    // Check token age (optional)
    const MAX_TOKEN_AGE = 7 * 24 * 60 * 60; // 7 days in seconds
    if (decoded.iat && (currentTimestamp - decoded.iat) > MAX_TOKEN_AGE) {
      res.status(401).json({ message: 'Token too old, please refresh' });
      return;
    }

    // Attach decoded user to request
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ message: 'Invalid token' });
      return;
    }
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ message: 'Token has expired' });
      return;
    }
    res.status(500).json({ message: 'Internal server error' });
    return;
  }
};

export const requireRole = (allowedRoles: string | string[]) => {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Insufficient permissions' });
      return;
    }

    next();
  };
};