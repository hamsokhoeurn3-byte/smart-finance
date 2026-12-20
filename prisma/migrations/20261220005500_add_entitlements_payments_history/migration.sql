-- 1. Extend SubscriptionPlan with configurable limits & entitlements
ALTER TABLE `SubscriptionPlan`
    ADD COLUMN `maxAccounts` INTEGER NULL,
    ADD COLUMN `maxMonthlyBudgets` INTEGER NULL,
    ADD COLUMN `maxTeamMembers` INTEGER NULL,
    ADD COLUMN `entitlementsJson` LONGTEXT NULL;

-- 2. Extend UserSubscription with lifecycle dates & append EXPIRED status
ALTER TABLE `UserSubscription`
    MODIFY COLUMN `status` ENUM('ACTIVE', 'PENDING_APPROVAL', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING_APPROVAL',
    ADD COLUMN `startsAt` DATETIME(3) NULL,
    ADD COLUMN `expiresAt` DATETIME(3) NULL,
    ADD COLUMN `cancelledAt` DATETIME(3) NULL;

-- 3. Create Payment table (InnoDB, provider-scoped providerTxId, ABA PayWay ready)
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `subscriptionId` VARCHAR(191) NULL,
    `planId` VARCHAR(191) NOT NULL,
    `billingInterval` ENUM('MONTHLY', 'YEARLY') NOT NULL DEFAULT 'MONTHLY',
    `amount` DECIMAL(10, 2) NOT NULL,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
    `provider` ENUM('MANUAL', 'ABA_PAYWAY') NOT NULL DEFAULT 'MANUAL',
    `status` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `idempotencyKey` VARCHAR(100) NULL,
    `providerTxId` VARCHAR(120) NULL,
    `providerPayload` LONGTEXT NULL,
    `verifiedAt` DATETIME(3) NULL,
    `recordedById` VARCHAR(191) NULL,
    `notes` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Payment_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `Payment_provider_providerTxId_key`(`provider`, `providerTxId`),
    INDEX `Payment_userId_status_idx`(`userId`, `status`),
    INDEX `Payment_subscriptionId_idx`(`subscriptionId`),
    INDEX `Payment_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Create SubscriptionHistory audit table (InnoDB)
CREATE TABLE `SubscriptionHistory` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `subscriptionId` VARCHAR(191) NULL,
    `fromPlanId` VARCHAR(191) NULL,
    `toPlanId` VARCHAR(191) NULL,
    `action` VARCHAR(60) NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `reason` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SubscriptionHistory_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `SubscriptionHistory_subscriptionId_idx`(`subscriptionId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Enforced InnoDB foreign keys on new tables
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_subscriptionId_fkey` FOREIGN KEY (`subscriptionId`) REFERENCES `UserSubscription`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `SubscriptionPlan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `SubscriptionHistory` ADD CONSTRAINT `SubscriptionHistory_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `SubscriptionHistory` ADD CONSTRAINT `SubscriptionHistory_subscriptionId_fkey` FOREIGN KEY (`subscriptionId`) REFERENCES `UserSubscription`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
