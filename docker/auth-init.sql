CREATE SCHEMA IF NOT EXISTS auth;

-- GoTrue grants access to this role during migration. The dev cluster uses luyen_tranh as its login.
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'postgres') THEN
        CREATE ROLE postgres NOLOGIN;
    END IF;
END $$;
