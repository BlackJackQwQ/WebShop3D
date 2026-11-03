USE webshop3d;
INSERT IGNORE INTO accounts (username, email, password_hash, first_name, last_name, role, is_active) VALUES
('admin', 'admin@webshop3d.local', '$2y$10$testadminhashonly', 'Admin', 'Account', 'admin', 1),
('owner', 'owner@webshop3d.local', '$2y$10$testownerhashonly', 'Site', 'Owner', 'owner', 1);
SELECT username, email, role, first_name FROM accounts;
