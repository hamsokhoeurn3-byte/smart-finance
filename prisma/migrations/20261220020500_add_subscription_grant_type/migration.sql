-- Add explicit grantType column to UserSubscription (additive, preserves all existing rows as STANDARD)
ALTER TABLE `UserSubscription`
    ADD COLUMN `grantType` ENUM('STANDARD', 'PAYMENT_VERIFIED', 'ADMIN_GRANTED') NOT NULL DEFAULT 'STANDARD';
