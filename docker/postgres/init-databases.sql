-- Idempotently create per-service databases on initial PostgreSQL volume bootstrap.
-- Runs automatically via /docker-entrypoint-initdb.d/ on first container start.

SELECT 'CREATE DATABASE djitsotsu_auth'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'djitsotsu_auth')\gexec

SELECT 'CREATE DATABASE djitsotsu_core'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'djitsotsu_core')\gexec
