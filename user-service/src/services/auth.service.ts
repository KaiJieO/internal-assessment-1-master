import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

// Load private key once at startup
const privateKey = fs.readFileSync(
  path.join(__dirname, '../config/keys/auth_private_key.pem'),
  'utf8'
);

const refreshPrivateKey = fs.readFileSync(
  path.join(__dirname, '../config/keys/auth_private_key.pem'),
  'utf8'
);

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Generate a JWT token using RS256 algorithm
 * @param payload User information to encode in the token
 * @param options Token configuration options
 * @returns Generated JWT token
 */
export const generateAccessToken = (
  payload: { username: string }
): string => {
  return jwt.sign(payload, privateKey, {
    algorithm: 'RS256' as const,
    expiresIn: '1d', // Default expiration of 1 day
  });
};

/**
 * Generate a refresh token using RS256 algorithm
 */
export const generateRefreshToken = (
  payload: { username: string }
): string => {
  return jwt.sign(payload, refreshPrivateKey, {
    algorithm: 'RS256' as const,
    expiresIn: '7d', // Longer expiration for refresh tokens
  });
};

/**
 * Generate both access and refresh tokens
 */
export const generateTokenPair = (payload: { username: string }): TokenPair => {
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  return { accessToken, refreshToken };
};

export const login = async (): Promise<TokenPair> => {
  return generateTokenPair({
    username: 'SUPER-ADMIN',
  });
};