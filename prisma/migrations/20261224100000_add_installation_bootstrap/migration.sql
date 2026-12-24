-- Technical one-time gate for the first administrator bootstrap.
CREATE TABLE `installation_bootstrap` (
    `key` VARCHAR(64) NOT NULL,
    `completedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
