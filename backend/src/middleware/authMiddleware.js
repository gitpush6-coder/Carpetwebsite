import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { sendError } from '../utils/apiResponse.js';
import { getJwtSecret } from '../config/jwt.js';
import { hasAdminPermission } from '../config/adminPermissions.js';

/**
 * Protect routes: verifies JWT from Authorization Bearer header
 * Attaches authenticated user to req.user (excluding password)
 */
export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];

      if (!token) {
        return sendError(res, 401, 'Not authorized, token missing');
      }

      const decoded = jwt.verify(token, getJwtSecret());

      // Fetch user from DB excluding password
      const user = await User.findById(decoded.id).select('-password +passwordChangedAt');

      if (!user) {
        return sendError(res, 401, 'User associated with this token no longer exists');
      }

      if (user.passwordChangedAt && decoded.iat * 1000 < user.passwordChangedAt.getTime()) {
        return sendError(res, 401, 'Password changed. Please sign in again.');
      }

      if (!user.isActive) {
        return sendError(res, 403, 'Account is inactive. Please contact customer support.');
      }

      req.user = user;
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return sendError(res, 401, 'Authentication token has expired. Please sign in again.');
      }
      return sendError(res, 401, 'Not authorized, invalid token');
    }
  }

  if (!token) {
    return sendError(res, 401, 'Not authorized, no token provided');
  }
};

/**
 * Authorize roles: restrict route access to specific roles
 * @param  {...string} roles - e.g. 'admin', 'customer'
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'Authentication required before checking permissions');
    }

  const isLegacyFullAdmin = roles.includes('admin') && ['admin', 'superAdmin'].includes(req.user.role);
  if (!roles.includes(req.user.role) && !isLegacyFullAdmin) {
      return sendError(
        res,
        403,
        `Access denied: role '${req.user.role}' is not authorized to access this resource`
      );
    }

    next();
  };
};

export const authorizePermission = (permission) => (req, res, next) => {
  if (!req.user) return sendError(res, 401, 'Authentication required before checking permissions');
  if (!hasAdminPermission(req.user, permission)) return sendError(res, 403, 'Insufficient permissions for this action.');
  next();
};

export const authorizeSuperAdmin = (req, res, next) => {
  if (!req.user) return sendError(res, 401, 'Authentication required before checking permissions');
  // Legacy admin records have historically held full administrative authority.
  if (!['superAdmin', 'admin'].includes(req.user.role)) return sendError(res, 403, 'Super Admin access required.');
  next();
};
