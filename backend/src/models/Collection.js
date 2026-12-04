import mongoose from 'mongoose';

const collectionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Collection name is required'],
      trim: true,
      maxlength: [100, 'Collection name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Collection slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    image: { type: String, trim: true, default: '' },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true }
);

collectionSchema.index({ isActive: 1, sortOrder: 1, name: 1 });

const Collection = mongoose.model('Collection', collectionSchema);

export default Collection;
