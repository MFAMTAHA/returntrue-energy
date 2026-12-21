create extension if not exists pgcrypto;

create table if not exists sensor_devices (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  facility text,
  branch text,
  serial text,
  connection text not null default 'http',
  api_key_hash text not null,
  interval_min integer not null default 5,
  min_value double precision,
  max_value double precision,
  multiplier double precision not null default 1,
  unit text,
  asset_id text,
  created_at timestamptz not null default now()
);

create table if not exists sensor_readings (
  id bigint generated always as identity primary key,
  device_id uuid not null references sensor_devices(id) on delete cascade,
  value double precision not null,
  battery double precision,
  signal double precision,
  recorded_at timestamptz not null default now()
);

create index if not exists sensor_readings_device_time_idx
  on sensor_readings (device_id, recorded_at desc);

create unique index if not exists sensor_devices_serial_unique_idx
  on sensor_devices (lower(serial)) where serial is not null and serial <> '';
create unique index if not exists sensor_readings_duplicate_unique_idx
  on sensor_readings (device_id, recorded_at, value);
