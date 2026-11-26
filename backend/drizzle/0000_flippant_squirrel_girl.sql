CREATE TABLE `song_key_presets` (
	`id` text PRIMARY KEY NOT NULL,
	`song_id` text NOT NULL,
	`version_id` text,
	`preset_name` text NOT NULL,
	`semitone_offset` integer NOT NULL,
	`created_by` text,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`version_id`) REFERENCES `song_versions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `song_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`song_id` text NOT NULL,
	`version_name` text NOT NULL,
	`content_json` text NOT NULL,
	`base_key` text DEFAULT 'C' NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `songbook_songs` (
	`id` text PRIMARY KEY NOT NULL,
	`songbook_id` text NOT NULL,
	`song_id` text NOT NULL,
	`preferred_version_id` text,
	`preferred_preset_id` text,
	`order_index` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`songbook_id`) REFERENCES `songbooks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`preferred_version_id`) REFERENCES `song_versions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`preferred_preset_id`) REFERENCES `song_key_presets`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `songbooks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `songs` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	`default_key` text DEFAULT 'C' NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`avatar_blob` blob,
	`avatar_mime` text,
	`reset_code` text,
	`reset_code_expires` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);