-- Migration 002: Automatic Meal Time Management (Asia/Kolkata IST)
-- Creates meal_timings table and safely updates existing meal_times rows.

BEGIN;

CREATE TABLE IF NOT EXISTS meal_timings (
  id VARCHAR(120) PRIMARY KEY,
  meal_name VARCHAR(120) NOT NULL UNIQUE,
  start_time VARCHAR(5) NOT NULL DEFAULT '07:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '11:00',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  manual_override VARCHAR(20) NOT NULL DEFAULT 'auto' CHECK (
    manual_override IN ('auto', 'enabled', 'disabled')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep existing meal_times table compatible if present
ALTER TABLE IF EXISTS meal_times
  ADD COLUMN IF NOT EXISTS manual_override VARCHAR(20) NOT NULL DEFAULT 'auto';

ALTER TABLE IF EXISTS meal_times
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

INSERT INTO meal_timings (id, meal_name, start_time, end_time, is_enabled, manual_override) VALUES
  ('breakfast', 'Breakfast', '07:00', '11:00', TRUE, 'auto'),
  ('lunch', 'Lunch', '12:00', '16:00', TRUE, 'auto'),
  ('dinner', 'Dinner', '19:00', '23:00', TRUE, 'auto')
ON CONFLICT (id) DO NOTHING;

COMMIT;
