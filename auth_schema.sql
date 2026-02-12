-- 1. Create Profiles Table (to store Role)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  role TEXT DEFAULT 'USER', -- 'ADMIN', 'COACH', 'USER'
  full_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

-- 3. Trigger to Auto-Create Profile on Signup
-- This ensures every new user gets a 'USER' profile automatically
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'full_name', 'USER');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 4. RLS Policies for Shipments
-- ADMIN: Full Access
CREATE POLICY "Admin can do everything" ON shipments
  FOR ALL USING (
    exists (select 1 from profiles where id = auth.uid() and role = 'ADMIN')
  );

-- USER: View OWN shipments only (assuming order_id tracks ownership or we add user_id)
-- For now, let's add `user_id` to shipments to track ownership explicitly
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

CREATE POLICY "Users can view own shipments" ON shipments
  FOR SELECT USING (
    auth.uid() = user_id
  );

CREATE POLICY "Users can insert own shipments" ON shipments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
  );

-- (If you want Coaches to see their team's shipments, you'd need a 'team_id' or 'coach_id' column in profiles. 
-- For simplicity in this step, let's keep it simple: Admin vs User)

-- 5. RLS Policies for Profiles
CREATE POLICY "Public profiles are viewable by everyone" 
ON profiles FOR SELECT USING ( true );

CREATE POLICY "Users can insert their own profile" 
ON profiles FOR INSERT WITH CHECK ( auth.uid() = id );

CREATE POLICY "Users can update own profile" 
ON profiles FOR UPDATE USING ( auth.uid() = id );
