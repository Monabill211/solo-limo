export function groupBookings<T extends { id: string; order_id: string | null }>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = item.order_id ?? item.id;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([id, bookings]) => ({ id, orderId: bookings[0].order_id, bookings }));
}
