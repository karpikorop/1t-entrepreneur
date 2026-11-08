-- Local only: the login role the app uses. Migrations still run as postgres.
CREATE ROLE app_user LOGIN PASSWORD 'app_user';
