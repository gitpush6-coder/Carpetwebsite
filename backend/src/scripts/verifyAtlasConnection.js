import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const uri = process.env.MONGODB_URI || '';
const expectedHost = String(process.env.CARPET_SHOP_ATLAS_HOST || '').trim().toLowerCase();
const expectedDatabase = 'carpet_shop';

const main = async () => {
  if (!uri.startsWith('mongodb+srv://')) throw new Error('MONGODB_URI is not an Atlas SRV URI.');
  const parsed = new URL(uri);
  const hostname = parsed.hostname.toLowerCase();
  const databaseName = decodeURIComponent(parsed.pathname.slice(1).split('/')[0] || '');
  if (!expectedHost || hostname !== expectedHost) throw new Error('Atlas hostname does not match CARPET_SHOP_ATLAS_HOST.');
  if (databaseName !== expectedDatabase) throw new Error('Atlas URI database is not carpet_shop.');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const connection = mongoose.connection;
  const connectedNodes = [...connection.client.topology.description.servers.keys()];
  if (connection.name !== expectedDatabase || !connectedNodes.length ||
      connectedNodes.some((node) => !node.toLowerCase().endsWith('.qzxafvx.mongodb.net:27017'))) {
    throw new Error('Connected database name or resolved Atlas node host differs from the pinned Carpet Shop target.');
  }
  await connection.db.command({ ping: 1 });

  const [products, categories, collections, databaseCollections] = await Promise.all([
    connection.db.collection('products').countDocuments(),
    connection.db.collection('categories').countDocuments(),
    connection.db.collection('collections').countDocuments(),
    connection.db.listCollections({}, { nameOnly: true }).toArray(),
  ]);
  console.log(JSON.stringify({
    connection: 'PASS',
    hostname: expectedHost,
    connectedNodes,
    database: connection.name,
    readOnlyPing: 'PASS',
    counts: { products, categories, collections },
    existingCollectionNames: databaseCollections.map(({ name }) => name).sort(),
  }, null, 2));
};

main()
  .catch((error) => {
    const safeMessage = String(error.message || '')
      .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '<redacted-uri>')
      .replace(/[^\s:@/]+:[^\s@/]+@/g, '<redacted-credentials>@');
    console.error(JSON.stringify({
      connection: 'FAIL',
      errorType: error.name || 'Error',
      errorCode: error.code || error.codeName || null,
      safeMessage,
      reason: error.reason ? 'MongoDB server selection/authentication failed.' : 'Configuration, ping, or count check failed.',
    }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
