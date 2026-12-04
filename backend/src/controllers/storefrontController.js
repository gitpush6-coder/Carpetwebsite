import StorefrontContent from '../models/StorefrontContent.js';
import { sendError, sendResponse } from '../utils/apiResponse.js';

const CONTENT_FIELDS = {
  heroEyebrow: 100,
  heroTitle: 180,
  heroSubtitle: 700,
  heroImage: 1000,
  primaryCtaLabel: 80,
  secondaryCtaLabel: 80,
  categoryHeading: 160,
  categoryDescription: 500,
  featuredHeading: 160,
  ctaEyebrow: 100,
  ctaHeading: 160,
  ctaDescription: 500,
  spotlightImage: 1000,
  spotlightBadge: 80,
  spotlightFloatingText: 180,
  spotlightEyebrow: 100,
  spotlightHeading: 180,
  spotlightDescription: 1000,
};
const REQUIRED_CONTENT_FIELDS = [
  'heroTitle',
  'primaryCtaLabel',
  'secondaryCtaLabel',
  'categoryHeading',
  'featuredHeading',
  'ctaHeading',
];
const ARRAY_CONTENT_FIELDS = {
  heroMetrics: 3,
  valuePillars: 6,
  spotlightPerks: 8,
  homeSectionSettings: 12,
};
const PAGE_FIELDS = {
  heritage: [
    'heritageHeroEyebrow', 'heritageHeroTitle', 'heritageHeroSubtitle', 'storyImage', 'storyImageAlt',
    'storyStampTop', 'storyStampBottom', 'storyEyebrow', 'storyHeading', 'storyParagraphs', 'quote',
    'quoteAuthor', 'processEyebrow', 'processHeading', 'processDescription', 'processSteps',
    'materialsEyebrow', 'materialsHeading', 'materialsDescription', 'materials',
    'heritageCtaHeading', 'heritageCtaDescription',
  ],
  contact: [
    'contactHeroTitle', 'contactHeroSubtitle', 'contactFormTitle', 'contactFormDescription',
    'serviceOptions', 'styleOptions', 'consultationHeading', 'consultationDescription',
    'responseDescription', 'businessPhone', 'businessEmail', 'businessAddress', 'footerBrand',
    'footerDescription', 'footerContactDescription', 'footerSocialProfiles',
  ],
};

const readHomepageContent = async () => StorefrontContent.findOne({ key: 'homepage' }).lean();

export const getHomepageContent = async (req, res, next) => {
  try {
    const content = await readHomepageContent();
    return sendResponse(res, 200, 'Homepage content retrieved successfully.', content || {});
  } catch (error) {
    next(error);
  }
};

export const getAdminHomepageContent = async (req, res, next) => {
  try {
    const content = await readHomepageContent();
    return sendResponse(res, 200, 'Homepage content retrieved successfully.', content || {});
  } catch (error) {
    next(error);
  }
};

export const updateHomepageContent = async (req, res, next) => {
  try {
    const updates = {};
    for (const [field, maxLength] of Object.entries(CONTENT_FIELDS)) {
      if (req.body[field] === undefined) continue;
      if (typeof req.body[field] !== 'string' || req.body[field].length > maxLength) {
        return sendError(res, 400, `${field} must be a string of at most ${maxLength} characters.`);
      }
      const value = req.body[field].trim();
      if (REQUIRED_CONTENT_FIELDS.includes(field) && !value) {
        return sendError(res, 400, `${field} cannot be empty.`);
      }
      if (['heroImage', 'spotlightImage'].includes(field) && value) {
        let url;
        try {
          url = new URL(value);
        } catch {
          return sendError(res, 400, 'Image must be a valid HTTP or HTTPS URL.');
        }
        if (!['http:', 'https:'].includes(url.protocol)) {
          return sendError(res, 400, 'Image must be a valid HTTP or HTTPS URL.');
        }
      }
      updates[field] = value;
    }
    for (const [field, maxEntries] of Object.entries(ARRAY_CONTENT_FIELDS)) {
      if (req.body[field] === undefined) continue;
      if (!Array.isArray(req.body[field]) || req.body[field].length > maxEntries) {
        return sendError(res, 400, `${field} must be an array with at most ${maxEntries} entries.`);
      }
      updates[field] = req.body[field];
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide at least one homepage content field to update.');

    const content = await StorefrontContent.findOneAndUpdate(
      { key: 'homepage' },
      { $set: updates, $setOnInsert: { key: 'homepage' } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    return sendResponse(res, 200, 'Homepage content updated successfully.', content);
  } catch (error) {
    next(error);
  }
};

export const getStorefrontPageContent = async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!PAGE_FIELDS[key]) return sendError(res, 404, 'Storefront content page not found.');
    const content = await StorefrontContent.findOne({ key }).lean();
    return sendResponse(res, 200, `${key} content retrieved successfully.`, content || {});
  } catch (error) {
    next(error);
  }
};

export const updateStorefrontPageContent = async (req, res, next) => {
  try {
    const { key } = req.params;
    const allowedFields = PAGE_FIELDS[key];
    if (!allowedFields) return sendError(res, 404, 'Storefront content page not found.');
    const updates = {};
    for (const [field, value] of Object.entries(req.body || {})) {
      if (!allowedFields.includes(field)) return sendError(res, 400, `Field "${field}" cannot be changed on this content page.`);
      if (Array.isArray(value)) {
        if (value.length > 30) return sendError(res, 400, `${field} can contain at most 30 entries.`);
        if (field === 'footerSocialProfiles') {
          for (const profile of value) {
            if (!profile || typeof profile.name !== 'string' || typeof profile.url !== 'string') {
              return sendError(res, 400, 'Each social profile requires a name and URL.');
            }
            try {
              const url = new URL(profile.url);
              if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol.');
            } catch {
              return sendError(res, 400, 'Social profile URLs must use HTTP or HTTPS.');
            }
          }
        }
        updates[field] = value;
      } else if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed.length > 2000) return sendError(res, 400, `${field} cannot exceed 2000 characters.`);
        if (['storyImage'].includes(field) && trimmed) {
          let url;
          try { url = new URL(trimmed); } catch { return sendError(res, 400, `${field} must be a valid HTTP or HTTPS URL.`); }
          if (!['http:', 'https:'].includes(url.protocol)) return sendError(res, 400, `${field} must be a valid HTTP or HTTPS URL.`);
        }
        updates[field] = trimmed;
      } else {
        return sendError(res, 400, `${field} must be text or an array.`);
      }
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide at least one content field to update.');
    if (key === 'heritage' && updates.storyImage === undefined) {
      const existing = await StorefrontContent.findOne({ key }).select('storyImage').lean();
      if (!existing) return sendError(res, 400, 'Heritage content requires a story image field.');
    }
    const content = await StorefrontContent.findOneAndUpdate(
      { key },
      { $set: updates, $setOnInsert: { key } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    return sendResponse(res, 200, `${key} content updated successfully.`, content);
  } catch (error) {
    next(error);
  }
};
