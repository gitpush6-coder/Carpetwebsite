# Carpet Shop Project

This repository contains the existing React storefront and Express/Mongoose API.

## Setup

1. Install dependencies in both `frontend/` and `backend/`.
2. Create `backend/.env` from `backend/.env.example`. For production, set `NODE_ENV=production` and configure `MONGODB_URI` with the MongoDB Atlas `mongodb+srv://` URI. Production startup rejects a local MongoDB URI.
3. Configure `frontend/.env` with `VITE_API_URL` if the deployed API is not available at the same origin under `/api`. Local development defaults to `http://localhost:5000/api`.
4. Start the backend with `npm run dev` from `backend/` and the frontend with `npm run dev` from `frontend/`.

The application does not seed or clear catalog collections during server startup. Categories are the persisted records used for the homepage's curated collection cards.

## Migrate the retained demo catalog to the separate Carpet Shop Atlas cluster

`backend/src/scripts/migrateDemoCatalog.js` reads the current `frontend/src/data/demoCatalog.js` and `frontend/src/data/storefrontDefaults.js` directly. It plans/imports 6 categories, 8 products, 6 matching collections, and the current homepage, Heritage, and Contact/Footer copy. It preserves image URLs, galleries, descriptions, prices, featured/new flags, specifications, category/collection product associations, and current visible page copy. Product slugs and SKUs are deterministic from the existing `prod-###` source IDs, so reruns do not create duplicates. Existing category, product and collection records are preserved without updates or deletes; existing storefront documents receive only missing fields and retain their current values. The migration stops on identity conflicts. Product stock defaults to 1 because the source demo catalog has no stock field.

Before any migration command can connect, configure `backend/.env` with the verified Carpet Shop Atlas `MONGODB_URI` (database path `carpet_shop`) and a separate `CARPET_SHOP_ATLAS_HOST` value containing that cluster's exact hostname. Do not point either value at the CRM cluster. Then review a dry run:

```text
npm run catalog:migrate-demo -- --dry-run
```

Only after verifying the target is the separate Carpet Shop cluster and reviewing the plan, set `CONFIRM_CARPET_SHOP_ATLAS_IMPORT=yes` for the apply command:

```text
npm run catalog:migrate-demo -- --apply
```

Run verification after import:

```text
npm run catalog:migrate-demo -- --verify
```

The storefront remains on the existing demo source unless `VITE_CATALOG_SOURCE=api` is explicitly set. Do not set this until the verification command reports every source catalog record and storefront page passing. API mode reads active MongoDB products, categories, collections, homepage, Heritage, and Contact/Footer content; existing Admin changes then appear on the next appropriate storefront load.

## Import authentic catalog data

Prepare a JSON file with top-level `categories` and `products` arrays, then review the dry-run inventory and import plan from `backend/`:

```text
npm run catalog:import -- path\to\catalog.json --dry-run
```

Each category requires `name` and `slug`. Each product requires a stable `sku` or `slug`, `name`, `categorySlug`, INR `price`, `image` reference, and `description`; supported product properties follow `backend/src/models/Product.js`. The dry run reports the connected database, collection counts, and planned additions without changing data. Only after reviewing and approving that report should the script be run with `--apply`; it inserts missing records using `$setOnInsert` and never updates or deletes existing records, including their images and featured flags. Use only original catalog data and image references: `zip_source/frontend/src/services/productService.js` contains legacy hard-coded demo products and generic Unsplash image URLs, not an authentic catalog export. No authentic catalog export or original product image files were found in this workspace.
