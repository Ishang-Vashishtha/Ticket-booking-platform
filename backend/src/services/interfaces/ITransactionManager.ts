import { PoolClient, QueryResult, QueryResultRow } from 'pg';

export interface DbQueryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<T>>;
}

export interface ITransactionManager {
  runInTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T>;
}
