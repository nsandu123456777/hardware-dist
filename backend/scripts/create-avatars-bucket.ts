/**
 * Create public avatars bucket in Supabase Storage
 *
 * Run with: npx tsx scripts/create-avatars-bucket.ts
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function createAvatarsBucket() {
  const BUCKET_NAME = 'avatars';

  console.log(`Creating public bucket: ${BUCKET_NAME}...`);

  // Check if bucket already exists
  const { data: existingBucket, error: getBucketError } = await supabase.storage.getBucket(BUCKET_NAME);

  if (existingBucket) {
    console.log(`Bucket '${BUCKET_NAME}' already exists.`);

    // Check if it's public
    if (!existingBucket.public) {
      console.log('Bucket is private. Updating to public...');
      const { error: updateError } = await supabase.storage.updateBucket(BUCKET_NAME, {
        public: true,
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
        fileSizeLimit: 5 * 1024 * 1024, // 5MB
      });

      if (updateError) {
        console.error('Failed to update bucket:', updateError.message);
        process.exit(1);
      }
      console.log('Bucket updated to public.');
    } else {
      console.log('Bucket is already public. No changes needed.');
    }
    return;
  }

  // Create new bucket
  const { data, error } = await supabase.storage.createBucket(BUCKET_NAME, {
    public: true,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    fileSizeLimit: 5 * 1024 * 1024, // 5MB
  });

  if (error) {
    console.error('Failed to create bucket:', error.message);
    process.exit(1);
  }

  console.log(`Bucket '${BUCKET_NAME}' created successfully.`);
  console.log('Configuration:');
  console.log('  - Public: true');
  console.log('  - Allowed types: image/jpeg, image/png, image/gif, image/webp');
  console.log('  - Max file size: 5MB');
}

createAvatarsBucket()
  .then(() => {
    console.log('Done.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Unexpected error:', err);
    process.exit(1);
  });
