-- Thuram Cell — Database Initialization
-- =========================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- Set defaults
SET timezone = 'America/Sao_Paulo';

-- Create schema for tenant isolation
CREATE SCHEMA IF NOT EXISTS thuram;
