USE webshop3d;
UPDATE accounts SET password_hash = '$2y$10$h5oU6q4Wi2LkWnXoprigsuNbYc/wwaQAMCfKxZeddB4OUapCvC5Sm' WHERE username = 'admin';
UPDATE accounts SET password_hash = '$2y$10$yWBpESNJ.fz18mDFkYuabuw2zOt7mZDUNVg5xoB1PHNtuzad8eNwq' WHERE username = 'owner';
SELECT username, LENGTH(password_hash) AS len FROM accounts WHERE username IN ('admin','owner');
