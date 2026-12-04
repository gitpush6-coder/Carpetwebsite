import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    slug: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Carpet title is required'],
      trim: true,
      maxlength: [160, 'Name cannot exceed 160 characters'],
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category reference is required'],
      index: true,
    },
    categorySlug: {
      type: String,
      required: [true, 'Category slug is required'],
      index: true,
      lowercase: true,
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be a positive number'],
    },
    originalPrice: {
      type: Number,
      default: null,
      min: [0, 'Original price must be a positive number'],
    },
    rating: {
      type: Number,
      default: 5.0,
      min: [1.0, 'Rating must be at least 1.0'],
      max: [5.0, 'Rating cannot exceed 5.0'],
    },
    reviewsCount: {
      type: Number,
      default: 0,
      min: [0, 'Reviews count cannot be negative'],
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isNewArrival: {
      type: Boolean,
      default: false,
    },
    origin: {
      type: String,
      trim: true,
      default: 'Artisanal Atelier',
    },
    knotDensity: {
      type: String,
      trim: true,
      default: '',
    },
    material: {
      type: String,
      trim: true,
      default: '',
    },
    dimensions: {
      type: String,
      trim: true,
      default: '',
    },
    leadTime: {
      type: String,
      trim: true,
      default: 'In Stock - Ready to Ship',
    },
    stock: {
      type: Number,
      required: [true, 'Stock count is required'],
      default: 1,
      min: [0, 'Stock cannot be negative'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    image: {
      type: String,
      required: [true, 'Primary display image URL is required'],
      trim: true,
    },
    gallery: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
    },
    careInstructions: {
      type: String,
      trim: true,
      default: 'Professional rug cleaning recommended. Vacuum regularly with suction-only attachment.',
    },
  },
  {
    timestamps: true,
  }
);

// Text index for search functionality across name, description, material, and origin
productSchema.index({
  name: 'text',
  description: 'text',
  material: 'text',
  origin: 'text',
});

const Product = mongoose.model('Product', productSchema);

export default Product;
