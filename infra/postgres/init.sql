-- FAST SHOPPING — Database Initialization
-- =========================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- Set defaults
SET timezone = 'America/Sao_Paulo';

-- Application tables use the active PostgreSQL schema.
-- In the default local/CI setup that is `public`.
