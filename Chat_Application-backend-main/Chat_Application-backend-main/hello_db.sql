-- MySQL Workbench Forward Engineering

SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;
SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- -----------------------------------------------------

-- -----------------------------------------------------
-- -----------------------------------------------------
-- Schema hello_db
-- -----------------------------------------------------

-- -----------------------------------------------------
-- Schema hello_db
-- -----------------------------------------------------
CREATE SCHEMA IF NOT EXISTS `hello_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ;
USE `hello_db` ;

-- -----------------------------------------------------
-- Table `hello_db`.`ai_messages`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`ai_messages` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `role` ENUM('user', 'assistant') NOT NULL,
  `message` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_ai_messages_user` (`user_id` ASC) VISIBLE)
ENGINE = InnoDB
AUTO_INCREMENT = 18
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`users`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`users` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `mobile` VARCHAR(20) NOT NULL,
  `first_name` VARCHAR(100) NOT NULL DEFAULT 'User',
  `email` VARCHAR(150) NULL DEFAULT NULL,
  `passkey_hash` TEXT NOT NULL,
  `profile_image_url` VARCHAR(255) NULL DEFAULT NULL,
  `avatar_emoji` VARCHAR(10) NULL DEFAULT NULL,
  `initials` VARCHAR(2) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `terms_accepted_at` DATETIME NULL DEFAULT NULL,
  `expo_push_token` VARCHAR(255) NULL DEFAULT NULL,
  `password_reset_code_hash` VARCHAR(255) NULL DEFAULT NULL,
  `password_reset_expires_at` DATETIME NULL DEFAULT NULL,
  `face_template_hash` VARCHAR(255) NULL DEFAULT NULL,
  `fingerprint_template_hash` VARCHAR(255) NULL DEFAULT NULL,
  `biometric_enabled` TINYINT(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE INDEX `mobile` (`mobile` ASC) VISIBLE)
ENGINE = InnoDB
AUTO_INCREMENT = 17
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`calls`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`calls` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `caller_id` BIGINT NOT NULL,
  `receiver_id` BIGINT NOT NULL,
  `type` ENUM('audio', 'video') NULL DEFAULT 'audio',
  `status` ENUM('missed', 'rejected', 'completed', 'outgoing', 'incoming') NULL DEFAULT 'outgoing',
  `duration` INT NULL DEFAULT '0',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `caller_id` (`caller_id` ASC) VISIBLE,
  INDEX `receiver_id` (`receiver_id` ASC) VISIBLE,
  CONSTRAINT `calls_ibfk_1`
    FOREIGN KEY (`caller_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `calls_ibfk_2`
    FOREIGN KEY (`receiver_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`chats`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`chats` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `is_group` TINYINT(1) NULL DEFAULT '0',
  `name` VARCHAR(100) NULL DEFAULT 'Private Chat',
  `created_by` BIGINT NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `profile_image_url` VARCHAR(255) NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `created_by` (`created_by` ASC) VISIBLE,
  CONSTRAINT `chats_ibfk_1`
    FOREIGN KEY (`created_by`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE SET NULL)
ENGINE = InnoDB
AUTO_INCREMENT = 9
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`chat_participants`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`chat_participants` (
  `chat_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `joined_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `is_favorite` TINYINT(1) NULL DEFAULT '0',
  PRIMARY KEY (`chat_id`, `user_id`),
  INDEX `user_id` (`user_id` ASC) VISIBLE,
  CONSTRAINT `chat_participants_ibfk_1`
    FOREIGN KEY (`chat_id`)
    REFERENCES `hello_db`.`chats` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `chat_participants_ibfk_2`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`messages`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`messages` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `chat_id` BIGINT NOT NULL,
  `sender_id` BIGINT NOT NULL,
  `message` TEXT NOT NULL,
  `message_type` ENUM('text', 'image', 'video', 'file', 'voice') CHARACTER SET 'utf8mb4' COLLATE 'utf8mb4_unicode_ci' NULL DEFAULT 'text',
  `reply_to` BIGINT NULL DEFAULT NULL,
  `sent_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `edited_at` TIMESTAMP NULL DEFAULT NULL,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  `status` ENUM('sent', 'delivered', 'read') NOT NULL DEFAULT 'sent',
  PRIMARY KEY (`id`),
  INDEX `chat_id` (`chat_id` ASC) VISIBLE,
  INDEX `sender_id` (`sender_id` ASC) VISIBLE,
  INDEX `reply_to` (`reply_to` ASC) VISIBLE,
  INDEX `idx_messages_sent_at` (`sent_at` ASC) VISIBLE,
  CONSTRAINT `messages_ibfk_1`
    FOREIGN KEY (`chat_id`)
    REFERENCES `hello_db`.`chats` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `messages_ibfk_2`
    FOREIGN KEY (`sender_id`)
    REFERENCES `hello_db`.`users` (`id`),
  CONSTRAINT `messages_ibfk_3`
    FOREIGN KEY (`reply_to`)
    REFERENCES `hello_db`.`messages` (`id`)
    ON DELETE SET NULL)
ENGINE = InnoDB
AUTO_INCREMENT = 71
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`message_reactions`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`message_reactions` (
  `message_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `reaction` VARCHAR(10) NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`message_id`, `user_id`, `reaction`),
  INDEX `user_id` (`user_id` ASC) VISIBLE,
  CONSTRAINT `message_reactions_ibfk_1`
    FOREIGN KEY (`message_id`)
    REFERENCES `hello_db`.`messages` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `message_reactions_ibfk_2`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`otps`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`otps` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `mobile` VARCHAR(20) NOT NULL,
  `code` VARCHAR(10) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `uq_otps_mobile` (`mobile` ASC) VISIBLE)
ENGINE = InnoDB
AUTO_INCREMENT = 2
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`stories`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`stories` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `type` ENUM('text', 'image', 'video') NULL DEFAULT 'text',
  `content` TEXT NOT NULL,
  `background_color` VARCHAR(20) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` TIMESTAMP NOT NULL,
  `visibility` ENUM('public', 'contacts') NOT NULL DEFAULT 'public',
  `target_user_ids` TEXT NULL DEFAULT NULL,
  `media_url` TEXT NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `user_id` (`user_id` ASC) VISIBLE,
  CONSTRAINT `stories_ibfk_1`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
AUTO_INCREMENT = 19
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`story_comments`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`story_comments` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `story_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `comment` TEXT NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `story_id` (`story_id` ASC) VISIBLE,
  INDEX `fk_story_comments_user` (`user_id` ASC) VISIBLE,
  CONSTRAINT `fk_story_comments_story`
    FOREIGN KEY (`story_id`)
    REFERENCES `hello_db`.`stories` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_story_comments_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
AUTO_INCREMENT = 3
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`story_likes`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`story_likes` (
  `story_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`story_id`, `user_id`),
  INDEX `fk_story_likes_user` (`user_id` ASC) VISIBLE,
  CONSTRAINT `fk_story_likes_story`
    FOREIGN KEY (`story_id`)
    REFERENCES `hello_db`.`stories` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_story_likes_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`story_shares`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`story_shares` (
  `story_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `shared_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`story_id`, `user_id`),
  INDEX `fk_story_shares_user` (`user_id` ASC) VISIBLE,
  CONSTRAINT `fk_story_shares_story`
    FOREIGN KEY (`story_id`)
    REFERENCES `hello_db`.`stories` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_story_shares_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`story_targets`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`story_targets` (
  `story_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`story_id`, `user_id`),
  INDEX `idx_story_targets_user` (`user_id` ASC) VISIBLE,
  CONSTRAINT `fk_story_targets_story`
    FOREIGN KEY (`story_id`)
    REFERENCES `hello_db`.`stories` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_story_targets_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`token_blacklist`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`token_blacklist` (
  `token` VARCHAR(500) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  PRIMARY KEY (`token`))
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


-- -----------------------------------------------------
-- Table `hello_db`.`user_presence`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hello_db`.`user_presence` (
  `user_id` BIGINT NOT NULL,
  `status` ENUM('online', 'offline', 'away') NULL DEFAULT 'offline',
  `last_seen` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `user_presence_ibfk_1`
    FOREIGN KEY (`user_id`)
    REFERENCES `hello_db`.`users` (`id`)
    ON DELETE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_unicode_ci;


SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;
