import 'server-only';

export async function readAllRows<Row>(
  load: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
) {
  const rows: Row[] = [];
  const pageSize = 200;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await load(from, from + pageSize - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return { data: rows, error: null };
  }
}
