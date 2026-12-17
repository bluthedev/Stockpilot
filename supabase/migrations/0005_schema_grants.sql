-- Grant schema, table, sequence, and function privileges to Supabase roles.
-- RLS policies in 0002_rls_policies.sql and 0004_phase1_hardening.sql still enforce tenant and role isolation.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
