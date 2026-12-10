-- Migration: Add allow_for_sale flag to sites (MySQL)
ALTER TABLE sites
  ADD COLUMN allow_for_sale BOOLEAN NOT NULL DEFAULT TRUE;
