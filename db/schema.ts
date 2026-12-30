import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const desk=sqliteTable("desk",{id:integer("id").primaryKey(),rev:integer("rev").notNull(),data:text("data").notNull()});
export const devices=sqliteTable("devices",{ticket:text("ticket").primaryKey(),subscription:text("subscription").notNull(),expires:integer("expires").notNull(),tested:integer("tested").notNull().default(0),reminded:integer("reminded").notNull().default(0)})
export const registry=sqliteTable("registry",{id:integer("id").primaryKey(),rev:integer("rev").notNull(),data:text("data").notNull()})
export const pushIssues=sqliteTable("push_issues",{id:integer("id").primaryKey({autoIncrement:true}),hospital:integer("hospital").notNull(),at:integer("at").notNull(),failures:integer("failures").notNull()})
