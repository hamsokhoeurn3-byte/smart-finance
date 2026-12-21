-- Phase 1: Business Workspace Foundation (Additive Only, InnoDB, utf8mb4)
-- Does NOT alter or drop any existing Personal Finance, Subscription, or Blog tables.

CREATE TABLE `Business` (
    `id` VARCHAR(191) NOT NULL,
    `ownerId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `baseCurrency` ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
    `defaultExchangeRate` DECIMAL(10, 2) NOT NULL DEFAULT 4100.00,
    `khrRoundingUnit` INTEGER NOT NULL DEFAULT 100,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Business_ownerId_idx`(`ownerId`),
    INDEX `Business_status_idx`(`status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BusinessMember` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `role` ENUM('OWNER', 'MANAGER', 'CASHIER', 'STOCK_CLERK') NOT NULL DEFAULT 'CASHIER',
    `status` ENUM('ACTIVE', 'INVITED', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BusinessMember_businessId_userId_key`(`businessId`, `userId`),
    INDEX `BusinessMember_userId_status_idx`(`userId`, `status`),
    INDEX `BusinessMember_businessId_role_idx`(`businessId`, `role`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BusinessAccount` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `type` ENUM('CASH', 'BANK', 'WALLET') NOT NULL DEFAULT 'CASH',
    `currency` ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
    `balance` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `status` ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BusinessAccount_businessId_name_key`(`businessId`, `name`),
    INDEX `BusinessAccount_businessId_status_idx`(`businessId`, `status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BusinessAuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `action` VARCHAR(80) NOT NULL,
    `targetType` VARCHAR(50) NOT NULL,
    `targetId` VARCHAR(191) NULL,
    `summary` VARCHAR(255) NOT NULL,
    `metadataJson` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BusinessAuditLog_businessId_createdAt_idx`(`businessId`, `createdAt`),
    INDEX `BusinessAuditLog_actorId_idx`(`actorId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Business`
    ADD CONSTRAINT `Business_ownerId_fkey`
    FOREIGN KEY (`ownerId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `BusinessMember`
    ADD CONSTRAINT `BusinessMember_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BusinessMember`
    ADD CONSTRAINT `BusinessMember_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BusinessAccount`
    ADD CONSTRAINT `BusinessAccount_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BusinessAuditLog`
    ADD CONSTRAINT `BusinessAuditLog_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BusinessAuditLog`
    ADD CONSTRAINT `BusinessAuditLog_actorId_fkey`
    FOREIGN KEY (`actorId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
