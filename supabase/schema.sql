-- Disaster Communication App - Supabase Database Schema
-- Run this in Supabase SQL Editor to set up the database

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES TABLE (extends Supabase Auth)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT,
  name TEXT,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'responder', 'admin')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles" ON profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Trigger to create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id)
  VALUES (NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ============================================
-- SOS ALERTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS sos_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  message TEXT,
  severity TEXT DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'acknowledged', 'responding', 'resolved')),
  offline_id TEXT UNIQUE,
  source TEXT DEFAULT 'app' CHECK (source IN ('app', 'sms', 'web')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT
);

-- Indexes for performance
CREATE INDEX idx_sos_alerts_status ON sos_alerts(status);
CREATE INDEX idx_sos_alerts_severity ON sos_alerts(severity);
CREATE INDEX idx_sos_alerts_created_at ON sos_alerts(created_at DESC);
CREATE INDEX idx_sos_alerts_location ON sos_alerts(latitude, longitude);
CREATE INDEX idx_sos_alerts_offline_id ON sos_alerts(offline_id);

-- Enable RLS
ALTER TABLE sos_alerts ENABLE ROW LEVEL SECURITY;

-- SOS Alerts policies
CREATE POLICY "Users can view own SOS alerts" ON sos_alerts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create SOS alerts" ON sos_alerts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins/Responders can view all SOS alerts" ON sos_alerts
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'responder'))
  );

CREATE POLICY "Admins can update any SOS alert" ON sos_alerts
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  recipient_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'sos', 'status_update', 'broadcast')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'read')),
  offline_id TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_recipient ON messages(recipient_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX idx_messages_offline_id ON messages(offline_id);

-- Enable RLS
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Messages policies
CREATE POLICY "Users can view own messages" ON messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = recipient_id OR recipient_id IS NULL);

CREATE POLICY "Users can send messages" ON messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Admins can broadcast" ON messages
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    AND recipient_id IS NULL
  );

-- ============================================
-- SMS QUEUE TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS sms_queue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_to TEXT NOT NULL,
  phone_from TEXT,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'delivered')),
  attempts INT DEFAULT 0,
  last_error TEXT,
  related_sos_id UUID REFERENCES sos_alerts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_sms_queue_status ON sms_queue(status);
CREATE INDEX idx_sms_queue_created_at ON sms_queue(created_at DESC);

-- Enable RLS
ALTER TABLE sms_queue ENABLE ROW LEVEL SECURITY;

-- SMS Queue policies (admin only)
CREATE POLICY "Admins can manage SMS queue" ON sms_queue
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================
-- RESPONDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS responders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  organization TEXT NOT NULL,
  specialty TEXT NOT NULL CHECK (specialty IN ('medical', 'rescue', 'logistics', 'general')),
  available BOOLEAN DEFAULT true,
  last_location_lat DECIMAL(10, 8),
  last_location_lng DECIMAL(11, 8),
  last_location_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_responders_available ON responders(available);
CREATE INDEX idx_responders_specialty ON responders(specialty);
CREATE INDEX idx_responders_location ON responders(last_location_lat, last_location_lng);

-- Enable RLS
ALTER TABLE responders ENABLE ROW LEVEL SECURITY;

-- Responders policies
CREATE POLICY "Responders can view/update own record" ON responders
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all responders" ON responders
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Anyone can view available responders" ON responders
  FOR SELECT USING (available = true);

-- ============================================
-- ASSIGNMENTS TABLE (Links SOS to Responders)
-- ============================================
CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sos_alert_id UUID REFERENCES sos_alerts(id) ON DELETE CASCADE,
  responder_id UUID REFERENCES responders(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'assigned' CHECK (status IN ('assigned', 'en_route', 'on_site', 'completed', 'cancelled')),
  notes TEXT,
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE(sos_alert_id, responder_id)
);

-- Indexes
CREATE INDEX idx_assignments_sos ON assignments(sos_alert_id);
CREATE INDEX idx_assignments_responder ON assignments(responder_id);
CREATE INDEX idx_assignments_status ON assignments(status);

-- Enable RLS
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;

-- Assignments policies
CREATE POLICY "Responders can view own assignments" ON assignments
  FOR SELECT USING (
    responder_id IN (SELECT id FROM responders WHERE user_id = auth.uid())
  );

CREATE POLICY "Admins can manage all assignments" ON assignments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================
-- NOTIFICATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  type TEXT DEFAULT 'info' CHECK (type IN ('info', 'alert', 'sos', 'assignment', 'system')),
  read BOOLEAN DEFAULT false,
  data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(user_id, read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Notifications policies
CREATE POLICY "Users can view/update own notifications" ON notifications
  FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- REAL-TIME SUBSCRIPTIONS
-- ============================================
-- Enable real-time for specific tables
ALTER PUBLICATION supabase_realtime ADD TABLE sos_alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Function to calculate distance between two points (Haversine)
CREATE OR REPLACE FUNCTION calculate_distance(
  lat1 DECIMAL, lng1 DECIMAL,
  lat2 DECIMAL, lng2 DECIMAL
) RETURNS DECIMAL AS $$
DECLARE
  R DECIMAL := 6371; -- Earth's radius in km
  dlat DECIMAL;
  dlng DECIMAL;
  a DECIMAL;
  c DECIMAL;
BEGIN
  dlat := RADIANS(lat2 - lat1);
  dlng := RADIANS(lng2 - lng1);
  a := SIN(dlat/2) * SIN(dlat/2) + COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * SIN(dlng/2) * SIN(dlng/2);
  c := 2 * ATAN2(SQRT(a), SQRT(1-a));
  RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to get nearby alerts
CREATE OR REPLACE FUNCTION get_nearby_alerts(
  p_latitude DECIMAL,
  p_longitude DECIMAL,
  p_radius_km DECIMAL DEFAULT 50
) RETURNS SETOF sos_alerts AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM sos_alerts
  WHERE calculate_distance(p_latitude, p_longitude, latitude, longitude) <= p_radius_km
    AND status != 'resolved'
  ORDER BY created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to get available responders near an alert
CREATE OR REPLACE FUNCTION get_nearby_responders(
  p_latitude DECIMAL,
  p_longitude DECIMAL,
  p_radius_km DECIMAL DEFAULT 100
) RETURNS TABLE (
  responder_id UUID,
  user_id UUID,
  organization TEXT,
  specialty TEXT,
  distance_km DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.user_id,
    r.organization,
    r.specialty,
    calculate_distance(p_latitude, p_longitude, r.last_location_lat, r.last_location_lng) as distance_km
  FROM responders r
  WHERE r.available = true
    AND r.last_location_lat IS NOT NULL
    AND r.last_location_lng IS NOT NULL
    AND calculate_distance(p_latitude, p_longitude, r.last_location_lat, r.last_location_lng) <= p_radius_km
  ORDER BY distance_km ASC;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to tables with updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_responders_updated_at
  BEFORE UPDATE ON responders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- SAMPLE DATA (for testing - remove in production)
-- ============================================
-- Uncomment to insert sample data:

-- INSERT INTO profiles (id, name, phone, role) VALUES
--   ('00000000-0000-0000-0000-000000000001', 'Admin User', '+1234567890', 'admin'),
--   ('00000000-0000-0000-0000-000000000002', 'Test Responder', '+1234567891', 'responder'),
--   ('00000000-0000-0000-0000-000000000003', 'Test User', '+1234567892', 'user');

-- INSERT INTO responders (user_id, organization, specialty, available, last_location_lat, last_location_lng) VALUES
--   ('00000000-0000-0000-0000-000000000002', 'Red Cross', 'medical', true, 40.7128, -74.0060);

-- INSERT INTO sos_alerts (user_id, latitude, longitude, message, severity, status) VALUES
--   ('00000000-0000-0000-0000-000000000003', 40.7580, -73.9855, 'Need medical assistance', 'high', 'pending'),
--   ('00000000-0000-0000-0000-000000000003', 40.7484, -73.9857, 'Trapped after earthquake', 'critical', 'pending');
