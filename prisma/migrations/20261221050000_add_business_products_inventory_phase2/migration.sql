-- Phase 2: Business Workspace — Products & Inventory (Additive Only, InnoDB, utf8mb4)
-- Does NOT alter or drop any existing Personal Finance, Subscription, Blog, or Phase 1 tables.

CREATE TABLE `ProductCategory` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `status` ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProductCategory_businessId_id_key`(`businessId`, `id`),
    UNIQUE INDEX `ProductCategory_businessId_name_key`(`businessId`, `name`),
    INDEX `ProductCategory_businessId_status_idx`(`businessId`, `status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Product` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NULL,
    `name` VARCHAR(150) NOT NULL,
    `sku` VARCHAR(64) NULL,
    `barcode` VARCHAR(64) NULL,
    `description` VARCHAR(500) NULL,
    `brand` VARCHAR(100) NULL,
    `unit` ENUM('PIECE', 'BOTTLE', 'BOX', 'PACK', 'KG', 'G', 'LITER', 'CARTON', 'BAG') NOT NULL DEFAULT 'PIECE',
    `costCurrency` ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
    `purchaseCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `averageCostBase` DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    `sellingCurrency` ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
    `sellingPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `stockQty` DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
    `minStock` DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
    `maxStock` DECIMAL(14, 3) NULL,
    `imageUrl` VARCHAR(500) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Product_businessId_id_key`(`businessId`, `id`),
    UNIQUE INDEX `Product_businessId_sku_key`(`businessId`, `sku`),
    UNIQUE INDEX `Product_businessId_barcode_key`(`businessId`, `barcode`),
    INDEX `Product_businessId_status_idx`(`businessId`, `status`),
    INDEX `Product_businessId_categoryId_idx`(`businessId`, `categoryId`),
    INDEX `Product_businessId_name_idx`(`businessId`, `name`),
    CONSTRAINT `Product_stockQty_bounds` CHECK (`stockQty` >= 0 AND `stockQty` <= 10000000),
    CONSTRAINT `Product_minStock_bounds` CHECK (`minStock` >= 0 AND `minStock` <= 10000000),
    CONSTRAINT `Product_maxStock_valid` CHECK (`maxStock` IS NULL OR (`maxStock` >= `minStock` AND `maxStock` <= 10000000)),
    CONSTRAINT `Product_costs_prices_nonneg` CHECK (`purchaseCost` >= 0 AND `averageCostBase` >= 0 AND `sellingPrice` >= 0),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `StockMovement` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `locationCode` VARCHAR(40) NOT NULL DEFAULT 'MAIN',
    `movementType` ENUM('INITIAL_STOCK', 'STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'RETURN_IN', 'PURCHASE_IN', 'SALE_OUT', 'TRANSFER_IN', 'TRANSFER_OUT') NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `quantityDelta` DECIMAL(14, 3) NOT NULL,
    `previousQty` DECIMAL(14, 3) NOT NULL,
    `newQty` DECIMAL(14, 3) NOT NULL,
    `originalCurrency` ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
    `unitCostOriginal` DECIMAL(14, 4) NOT NULL,
    `exchangeRateUsed` DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
    `unitCostBase` DECIMAL(14, 4) NOT NULL,
    `totalCostBase` DECIMAL(14, 4) NOT NULL,
    `previousAvgCostBase` DECIMAL(14, 4) NOT NULL,
    `newAvgCostBase` DECIMAL(14, 4) NOT NULL,
    `sourceType` VARCHAR(40) NULL,
    `sourceId` VARCHAR(191) NULL,
    `reason` VARCHAR(255) NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `idempotencyKey` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `StockMovement_businessId_idempotencyKey_key`(`businessId`, `idempotencyKey`),
    INDEX `StockMovement_businessId_productId_createdAt_idx`(`businessId`, `productId`, `createdAt`),
    INDEX `StockMovement_businessId_createdAt_idx`(`businessId`, `createdAt`),
    INDEX `StockMovement_actorId_idx`(`actorId`),
    CONSTRAINT `StockMovement_qty_bounds` CHECK (`quantity` > 0 AND `quantity` <= 1000000),
    CONSTRAINT `StockMovement_qty_state_bounds` CHECK (`previousQty` >= 0 AND `previousQty` <= 10000000 AND `newQty` >= 0 AND `newQty` <= 10000000),
    CONSTRAINT `StockMovement_qty_arithmetic` CHECK (`newQty` = `previousQty` + `quantityDelta`),
    CONSTRAINT `StockMovement_delta_sign` CHECK (
        (`movementType` IN ('INITIAL_STOCK', 'STOCK_IN', 'ADJUSTMENT_IN', 'RETURN_IN', 'PURCHASE_IN', 'TRANSFER_IN') AND `quantityDelta` = `quantity`)
        OR
        (`movementType` IN ('STOCK_OUT', 'ADJUSTMENT_OUT', 'SALE_OUT', 'TRANSFER_OUT') AND `quantityDelta` = -`quantity`)
    ),
    CONSTRAINT `StockMovement_costs_nonneg` CHECK (
        `unitCostOriginal` >= 0
        AND `unitCostBase` >= 0
        AND `totalCostBase` >= 0
        AND `previousAvgCostBase` >= 0
        AND `newAvgCostBase` >= 0
        AND `exchangeRateUsed` > 0
    ),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Foreign keys (with composite business-isolation FKs)
ALTER TABLE `ProductCategory`
    ADD CONSTRAINT `ProductCategory_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `Product`
    ADD CONSTRAINT `Product_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `Product`
    ADD CONSTRAINT `Product_businessId_categoryId_fkey`
    FOREIGN KEY (`businessId`, `categoryId`) REFERENCES `ProductCategory`(`businessId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `StockMovement`
    ADD CONSTRAINT `StockMovement_businessId_fkey`
    FOREIGN KEY (`businessId`) REFERENCES `Business`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `StockMovement`
    ADD CONSTRAINT `StockMovement_businessId_productId_fkey`
    FOREIGN KEY (`businessId`, `productId`) REFERENCES `Product`(`businessId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `StockMovement`
    ADD CONSTRAINT `StockMovement_actorId_fkey`
    FOREIGN KEY (`actorId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
