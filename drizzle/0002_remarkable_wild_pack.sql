CREATE TABLE `push_issues` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`hospital` integer NOT NULL,
	`at` integer NOT NULL,
	`failures` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `registry` (
	`id` integer PRIMARY KEY NOT NULL,
	`rev` integer NOT NULL,
	`data` text NOT NULL
);
