import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';

/**
 * Generate a JWT token for authenticated users
 * @param {string} id - User ObjectId string
 * @param {string} role - User role (e.g. 'customer', 'admin')
 * @returns {string} Signed JWT token
 */
export const generateToken = (id, role = 'customer') => {
  const expiresIn = process.env.JWT_EXPIRES_IN || '30d';

  return jwt.sign({ id, role }, getJwtSecret(), {
    expiresIn,
  });
};
