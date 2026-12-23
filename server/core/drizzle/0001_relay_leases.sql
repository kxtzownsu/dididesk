CREATE TABLE `relay_leases` (
	`id` text PRIMARY KEY NOT NULL,
	`machine_id` text NOT NULL,
	`account_hash` text NOT NULL,
	`route` text NOT NULL,
	`revocation` text,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`due_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `relay_leases_machine_due` ON `relay_leases` (`machine_id`,`due_at`);