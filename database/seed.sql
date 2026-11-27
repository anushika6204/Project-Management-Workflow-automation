INSERT INTO organizations (id, name)
VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Organization')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, email, password_hash)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'owner@worksphere.test', '$2b$12$replace-with-a-real-generated-password-hash'),
  ('10000000-0000-0000-0000-000000000002', 'member@worksphere.test', '$2b$12$replace-with-a-real-generated-password-hash')
ON CONFLICT (email) DO NOTHING;
