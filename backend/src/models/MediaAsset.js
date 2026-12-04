import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema({
  fileId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
  filename: { type: String, required: true, trim: true, maxlength: 255 },
  folder: { type: String, required: true, enum: ['products', 'categories', 'collections', 'banners'], index: true },
  contentType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
  width: { type: Number, required: true, min: 1 },
  height: { type: Number, required: true, min: 1 },
  size: { type: Number, required: true, min: 1 },
  uploadedAt: { type: Date, default: Date.now, index: true },
});

export default mongoose.model('MediaAsset', mediaAssetSchema);
