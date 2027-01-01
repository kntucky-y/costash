import { readFileSync } from "node:fs";
import postgres, { type Sql } from "postgres";

const server = "postgresql://postgres:local@localhost:5433";

export const testPassphrase = "a passphrase for tests";
export const databaseUrl = (name: string) => `${server}/${name}`;
export const connect = (name: string) => postgres(databaseUrl(name), { onnotice: () => {} });

/** Makes an empty database from the schema, replacing one left by an earlier run. */
export async function createDatabase(name: `test_${string}`) {
  const admin = connect("postgres");
  await admin`drop database if exists ${admin(name)} with (force)`;
  await admin`create database ${admin(name)}`;
  await admin.end();
  const sql = connect(name);
  await sql.unsafe(readFileSync("database/schema.sql", "utf8"));
  await sql.end();
}

export const clearDatabase = (sql: Sql) => sql`truncate years, ranges, draws, unlock_attempts`;

/** Starts the year, moved into the past so that today is the given day. */
export async function startYearOnDay(sql: Sql, day: number, totalDays = 365, size = totalDays) {
  const [year] = await sql<[{ id: string }]>`
    insert into years (currency, time_zone, start_date, total_days)
    values ('PHP', 'UTC', (now() at time zone 'UTC')::date - ${day - 1}::int, ${totalDays})
    returning id
  `;
  await sql`insert into ranges (year_id, first_day, size) values (${year.id}, 1, ${size})`;
  return year.id;
}
