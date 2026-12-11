/**
 * Manual Supabase Storage cleanup script for legacy `aura_scans` bucket (if present).
 *
 * NOTE: `supabase/migrations/0002_storage_and_policies.sql` only provisions `twin-avatars`,
 * so `aura_scans` does not exist in baseline migrations, though an older client helper
 * referenced `supabase.storage.from('aura_scans')`.
 *
 * Usage (run manually against Staging first, then Production):
 *   SUPABASE_URL=https://<project>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
 *   node supabase/scripts/purge-aura-storage.mjs --confirm
 */

import { createClient } from '@supabase/supabase-js';

const BUCKET = 'aura_scans';
const confirmed = process.argv.includes('--confirm');
const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

if (!confirmed) {
  console.error('Dry check only. Re-run with --confirm to delete objects and bucket.');
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: buckets, error: listBucketsErr } = await supabase.storage.listBuckets();
if (listBucketsErr) {
  console.error('Failed to list storage buckets:', listBucketsErr.message);
  process.exit(1);
}

const exists = (buckets ?? []).some((b) => b.id === BUCKET || b.name === BUCKET);
if (!exists) {
  console.log(`Bucket "${BUCKET}" does not exist. Nothing to clean up.`);
  process.exit(0);
}

async function listAllPaths(prefix = '') {
  const paths = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit, offset });
    if (error) throw new Error(`List failed at "${prefix}": ${error.message}`);
    if (!data || data.length === 0) break;

    for (const entry of data) {
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        paths.push(...(await listAllPaths(fullPath)));
      } else {
        paths.push(fullPath);
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return paths;
}

const allPaths = await listAllPaths();
console.log(`Found ${allPaths.length} object(s) in bucket "${BUCKET}".`);

if (!confirmed) {
  process.exit(0);
}

for (let i = 0; i < allPaths.length; i += 100) {
  const batch = allPaths.slice(i, i + 100);
  const { error: rmErr } = await supabase.storage.from(BUCKET).remove(batch);
  if (rmErr) {
    console.error('Failed to remove batch:', rmErr.message);
    process.exit(1);
  }
}

const { error: delBucketErr } = await supabase.storage.deleteBucket(BUCKET);
if (delBucketErr) {
  console.error('Failed to delete bucket:', delBucketErr.message);
  process.exit(1);
}

console.log(`Deleted ${allPaths.length} object(s) and removed bucket "${BUCKET}".`);
