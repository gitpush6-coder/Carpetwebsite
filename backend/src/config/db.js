import mongoose from 'mongoose';
import { setServers } from 'node:dns';

/**
 * Connect to MongoDB (Local or MongoDB Atlas)
 */
export const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    throw new Error('MONGODB_URI is required to start the backend.');
  }

  if (process.env.NODE_ENV === 'production' && !mongoURI.startsWith('mongodb+srv://')) {
    throw new Error('Production MONGODB_URI must point to a MongoDB Atlas mongodb+srv:// URI.');
  }

  if (mongoURI.startsWith('mongodb+srv://')) {
    const dnsServers = (process.env.CARPET_SHOP_DNS_SERVERS || '8.8.8.8,1.1.1.1')
      .split(',')
      .map((server) => server.trim())
      .filter(Boolean);
    if (!dnsServers.length) throw new Error('CARPET_SHOP_DNS_SERVERS must contain at least one DNS server.');
    setServers(dnsServers);
    console.log(`[Database] Using process DNS resolvers: ${dnsServers.join(', ')}`);
  }

  try {
    const conn = await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[Database] Connection Error: ${error.message}`);
    throw error;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[Database] MongoDB reconnected.');
});
