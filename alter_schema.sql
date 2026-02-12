-- Run this in Supabase SQL Editor to update your table structure

-- 1. Add new columns to shipments
ALTER TABLE shipments 
ADD COLUMN IF NOT EXISTS box_size TEXT DEFAULT 'S',
ADD COLUMN IF NOT EXISTS quantity NUMERIC DEFAULT 1,
ADD COLUMN IF NOT EXISTS declared_value NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS shipping_cost NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS label_url TEXT,
ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;

-- 2. Add zip_code to orders if needed (optional, assuming address text covers it for now)

-- 3. Update Policy to allow soft delete (Logically, we just update is_deleted = true)
-- Existing policies allow all updates, so no change needed for now.
