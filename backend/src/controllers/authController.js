import User from '../models/User.js';
import { generateToken } from '../utils/generateToken.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';
import { getAdminPermissions } from '../config/adminPermissions.js';

// Safe email format validation regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

/**
 * Format user payload safely without passwords, hashes, or internal metadata
 */
const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  permissions: getAdminPermissions(user.role),
  phone: user.phone || '',
  profilePicture: user.profilePicture || '',
  address: user.address || {},
  createdAt: user.createdAt,
});

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    // 1. Validate required fields
    if (!name || typeof name !== 'string' || !name.trim()) {
      return sendError(res, 400, 'Please provide your full name');
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return sendError(res, 400, 'Please provide an email address');
    }

    if (!password || typeof password !== 'string') {
      return sendError(res, 400, 'Please provide a password');
    }

    if (!confirmPassword || typeof confirmPassword !== 'string') {
      return sendError(res, 400, 'Please confirm your password');
    }

    if (password !== confirmPassword) {
      return sendError(res, 400, 'Passwords do not match');
    }

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // 2. Validate field constraints
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      return sendError(res, 400, 'Full name must be between 2 and 80 characters');
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return sendError(res, 400, 'Please provide a valid email address');
    }

    // Password policy: min 6 chars
    if (password.length < 6) {
      return sendError(res, 400, 'Password must be at least 6 characters long');
    }

    // 3. Prevent duplicate email registrations
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return sendError(res, 400, 'An account with this email address already exists');
    }

    // 4. Create user (never allow self-assignment of admin role during public registration)
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: 'customer',
    });

    // 5. Generate JWT token
    const token = generateToken(user._id.toString(), user.role);

    // 6. Return response (password is never exposed)
    return sendResponse(res, 201, 'Client profile registered successfully', {
      user: sanitizeUser(user),
      token,
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return sendError(res, 409, 'An account with this email address already exists');
    }
    next(error);
  }
};

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Validate input existence
    if (!email || typeof email !== 'string' || !email.trim()) {
      return sendError(res, 400, 'Please provide an email address');
    }

    if (!password || typeof password !== 'string') {
      return sendError(res, 400, 'Please provide your password');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Query user including password field for comparison
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    // 3. Check user existence and compare password safely
    if (!user) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 401, 'Invalid email or password');
    }

    // 4. Check active account status
    if (!user.isActive) {
      return sendError(res, 403, 'Account is inactive. Please contact atelier client support.');
    }

    // 5. Generate JWT token
    const token = generateToken(user._id.toString(), user.role);

    // 6. Return safe sanitized user
    return sendResponse(res, 200, 'Authentication successful', {
      user: sanitizeUser(user),
      token,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get current user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
export const getProfile = async (req, res, next) => {
  try {
    if (!req.user) {
      return sendError(res, 401, 'Not authorized');
    }

    return sendResponse(res, 200, 'Profile retrieved successfully', {
      user: sanitizeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    const { name, email, phone, profilePicture } = req.body || {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return sendError(res, 400, 'Name must be between 2 and 80 characters.');
      updates.name = name.trim();
    }
    if (email !== undefined) {
      const normalized = String(email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(normalized)) return sendError(res, 400, 'Provide a valid email address.');
      const duplicate = await User.findOne({ email: normalized, _id: { $ne: req.user._id } }).select('_id');
      if (duplicate) return sendError(res, 409, 'That email address is already in use.');
      updates.email = normalized;
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string' || phone.length > 40) return sendError(res, 400, 'Phone must be at most 40 characters.');
      updates.phone = phone.trim();
    }
    if (profilePicture !== undefined) {
      if (typeof profilePicture !== 'string' || profilePicture.length > 1000) return sendError(res, 400, 'Profile picture reference is invalid.');
      updates.profilePicture = profilePicture.trim();
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide profile fields to update.');
    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true }).select('-password').lean();
    return sendResponse(res, 200, 'Profile updated.', { user: sanitizeUser(user) });
  } catch (error) { return next(error); }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') return sendError(res, 400, 'Current and new passwords are required.');
    if (newPassword.length < 8 || newPassword.length > 128) return sendError(res, 400, 'New password must be 8 to 128 characters.');
    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.comparePassword(currentPassword))) return sendError(res, 400, 'Current password is incorrect.');
    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();
    return sendResponse(res, 200, 'Password changed successfully. Please sign in again.');
  } catch (error) { return next(error); }
};
