import multer from 'multer';

// 5 MB maximum file size
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Allowed MIME types
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Magic number signatures for true content verification
const MAGIC_NUMBERS = {
  // JPEG: FF D8 FF
  jpeg: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  png: (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a,
  // WebP: RIFF ... WEBP
  webp: (buf) =>
    buf.length >= 12 &&
    buf[0] === 0x52 && // R
    buf[1] === 0x49 && // I
    buf[2] === 0x46 && // F
    buf[3] === 0x46 && // F
    buf[8] === 0x57 && // W
    buf[9] === 0x45 && // E
    buf[10] === 0x42 && // B
    buf[11] === 0x50, // P
};

/**
 * Validate buffer binary content against expected image magic bytes
 * @param {Buffer} buffer
 * @returns {boolean}
 */
export const validateImageBuffer = (buffer) => {
  if (!buffer || !Buffer.isBuffer(buffer)) return false;
  return (
    MAGIC_NUMBERS.jpeg(buffer) ||
    MAGIC_NUMBERS.png(buffer) ||
    MAGIC_NUMBERS.webp(buffer)
  );
};

export const inspectImage = (buffer, contentType) => {
  let width;
  let height;
  if (contentType === 'image/png' && buffer.length >= 24) {
    width = buffer.readUInt32BE(16);
    height = buffer.readUInt32BE(20);
  } else if (contentType === 'image/jpeg') {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset += 1; continue; }
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        height = buffer.readUInt16BE(offset + 5);
        width = buffer.readUInt16BE(offset + 7);
        break;
      }
      if (length < 2) break;
      offset += 2 + length;
    }
  } else if (contentType === 'image/webp' && buffer.length >= 30) {
    const chunk = buffer.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      width = 1 + buffer.readUIntLE(24, 3);
      height = 1 + buffer.readUIntLE(27, 3);
    } else if (chunk === 'VP8 ' && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      width = buffer.readUInt16LE(26) & 0x3fff;
      height = buffer.readUInt16LE(28) & 0x3fff;
    } else if (chunk === 'VP8L' && buffer[20] === 0x2f) {
      width = 1 + (((buffer[22] & 0x3f) << 8) | buffer[21]);
      height = 1 + (((buffer[23] & 0x0f) << 10) | (buffer[22] << 2) | ((buffer[21] & 0xc0) >> 6));
    }
  }
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width > 30000 || height > 30000) {
    throw new Error('Unable to read valid image dimensions.');
  }
  return { width, height };
};

// Use memory storage to avoid writing temporary files to disk
const storage = multer.memoryStorage();

// Multer MIME type and extension pre-filter
const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(
      new Error('Unsupported file type. Only JPEG, PNG, and WebP images are allowed.'),
      false
    );
  }
  cb(null, true);
};

export const uploadSingleImage = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
}).single('image');

/**
 * Express middleware wrapper that also verifies binary magic numbers
 */
export const handleImageUpload = (req, res, next) => {
  uploadSingleImage(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400);
        return next(new Error('File size exceeds the 5 MB limit.'));
      }
      res.status(400);
      return next(new Error(`Upload error: ${err.message}`));
    } else if (err) {
      res.status(400);
      return next(err);
    }

    if (!req.file) {
      res.status(400);
      return next(new Error('Please provide an image file with field name "image".'));
    }

    // Verify true buffer content beyond filename/mime
    if (!validateImageBuffer(req.file.buffer)) {
      res.status(400);
      return next(
        new Error('Invalid image content. File signature does not match JPEG, PNG, or WebP.')
      );
    }

    const expectedType = req.file.mimetype;
    const signatureType = MAGIC_NUMBERS.jpeg(req.file.buffer) ? 'image/jpeg'
      : MAGIC_NUMBERS.png(req.file.buffer) ? 'image/png' : 'image/webp';
    if (signatureType !== expectedType) {
      res.status(400);
      return next(new Error('Image content does not match the selected file type.'));
    }
    try {
      req.file.imageInfo = inspectImage(req.file.buffer, expectedType);
    } catch (error) {
      res.status(400);
      return next(error);
    }

    next();
  });
};
