import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Pool, QueryResult, QueryResultRow } from "pg";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DB_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 4_000,
      application_name: "discord-tube-api"
    });
    this.pool.on("error", (error) => {
      console.error("Unexpected idle PostgreSQL client error", error.message);
    });
  }

  query<T extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, values as never[] | undefined);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
