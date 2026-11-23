-- Local/dev only (docker-compose). Production roles are created by ops with secrets from the secret manager.
CREATE ROLE fit_owner LOGIN PASSWORD 'fit_owner';
CREATE ROLE fit_app LOGIN PASSWORD 'fit_app';
CREATE DATABASE fit1998 OWNER fit_owner;
