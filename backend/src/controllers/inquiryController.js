import mongoose from 'mongoose';
import Inquiry from '../models/Inquiry.js';
import { sendError, sendResponse } from '../utils/apiResponse.js';

const INQUIRY_STATUSES = ['New', 'In Progress', 'Resolved', 'Closed'];

export const createInquiry = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phone = '',
      serviceType = '',
      carpetStyle = '',
      roomDimensions = '',
      message,
    } = req.body;

    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
      return sendError(res, 400, 'Full name must be between 2 and 80 characters.');
    }
    if (
      typeof email !== 'string' ||
      email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return sendError(res, 400, 'Please provide a valid email address.');
    }
    if (typeof message !== 'string' || message.trim().length < 10 || message.trim().length > 2000) {
      return sendError(res, 400, 'Message must be between 10 and 2000 characters.');
    }

    const optionalFields = [
      ['phone', phone, 40],
      ['service type', serviceType, 100],
      ['carpet style', carpetStyle, 100],
      ['room dimensions', roomDimensions, 120],
    ];
    for (const [label, value, maxLength] of optionalFields) {
      if (typeof value !== 'string' || value.trim().length > maxLength) {
        return sendError(res, 400, `${label} cannot exceed ${maxLength} characters.`);
      }
    }

    const inquiry = await Inquiry.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      serviceType: serviceType.trim(),
      carpetStyle: carpetStyle.trim(),
      roomDimensions: roomDimensions.trim(),
      message: message.trim(),
    });

    return sendResponse(res, 201, 'Your consultation request has been received.', {
      id: inquiry._id,
      fullName: inquiry.fullName,
    });
  } catch (error) {
    next(error);
  }
};

export const getInquiries = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) {
      if (!INQUIRY_STATUSES.includes(status)) {
        return sendError(res, 400, `Status must be one of: ${INQUIRY_STATUSES.join(', ')}.`);
      }
      filter.status = status;
    }

    const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNumber = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
    const [total, inquiries] = await Promise.all([
      Inquiry.countDocuments(filter),
      Inquiry.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber)
        .lean(),
    ]);

    return sendResponse(res, 200, 'Consultation requests retrieved successfully.', inquiries, {
      page: pageNumber,
      limit: limitNumber,
      total,
      pages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    next(error);
  }
};

export const updateInquiry = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid inquiry ID.');
    }

    const updates = {};
    if (req.body.status !== undefined) {
      if (!INQUIRY_STATUSES.includes(req.body.status)) {
        return sendError(res, 400, `Status must be one of: ${INQUIRY_STATUSES.join(', ')}.`);
      }
      updates.status = req.body.status;
    }
    if (req.body.adminNotes !== undefined) {
      if (typeof req.body.adminNotes !== 'string' || req.body.adminNotes.length > 2000) {
        return sendError(res, 400, 'Admin notes cannot exceed 2000 characters.');
      }
      updates.adminNotes = req.body.adminNotes.trim();
    }
    if (!Object.keys(updates).length) {
      return sendError(res, 400, 'Provide a status or admin notes update.');
    }

    const inquiry = await Inquiry.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).lean();
    if (!inquiry) return sendError(res, 404, 'Inquiry not found.');

    return sendResponse(res, 200, 'Inquiry updated successfully.', inquiry);
  } catch (error) {
    next(error);
  }
};

export const deleteInquiry = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid inquiry ID.');
    }
    const inquiry = await Inquiry.findByIdAndDelete(id).select('_id');
    if (!inquiry) return sendError(res, 404, 'Inquiry not found.');
    return sendResponse(res, 200, 'Inquiry deleted successfully.', { id: inquiry._id });
  } catch (error) {
    next(error);
  }
};
