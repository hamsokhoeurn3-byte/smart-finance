-- 1. Extend existing `user` table (all existing users default to ACTIVE)
ALTER TABLE `user`
    ADD COLUMN `status` ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN `suspendedAt` DATETIME(3) NULL,
    ADD INDEX `User_status_idx`(`status`);

-- 2. Create SystemSetting table (InnoDB, utf8mb4_unicode_ci)
CREATE TABLE `SystemSetting` (
    `key` VARCHAR(80) NOT NULL,
    `value` LONGTEXT NOT NULL,
    `updatedById` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Create AdminAuditLog table (InnoDB, utf8mb4_unicode_ci)
CREATE TABLE `AdminAuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `action` VARCHAR(80) NOT NULL,
    `targetType` VARCHAR(50) NOT NULL,
    `targetId` VARCHAR(191) NULL,
    `summary` VARCHAR(255) NOT NULL,
    `metadataJson` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AdminAuditLog_createdAt_idx`(`createdAt`),
    INDEX `AdminAuditLog_actorId_idx`(`actorId`),
    INDEX `AdminAuditLog_target_idx`(`targetType`, `targetId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Enforced InnoDB foreign key
ALTER TABLE `AdminAuditLog`
    ADD CONSTRAINT `AdminAuditLog_actorId_fkey`
    FOREIGN KEY (`actorId`) REFERENCES `user`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
