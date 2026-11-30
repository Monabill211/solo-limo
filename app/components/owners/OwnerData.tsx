export type OwnerBalance = {
  owner_id: string;
  full_name: string | null;
  phone: string | null;
  apartments_count: number;
  earned_egp: number;
  paid_egp: number;
  remaining_egp: number;
};

export const balanceColumns = 'owner_id,full_name,phone,apartments_count,paid_egp';
export const bookingColumns = 'id,apartment_name_ar:item_name_ar,guest_name:customer_name,guest_phone:customer_phone,start_date,end_date,status,owner_share_egp';
export const payoutColumns = 'id,amount_egp,paid_at,note';

type OwnerBooking = {
  id: string;
  apartment_name_ar: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  start_date: string;
  end_date: string;
  status: string;
  owner_share_egp: number | null;
};

type AdminBooking = OwnerBooking & { total: number; currency: string; commission_egp: number | null };
type Payout = { id: string; amount_egp: number; paid_at: string; note: string | null };

export const numberAr = (value: number) => new Intl.NumberFormat('ar-EG').format(value);
export const money = (value: number, currency = 'EGP') =>
  new Intl.NumberFormat('ar-EG', { style: 'currency', currency }).format(value);
export const dateAr = (value: string) =>
  new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(new Date(value));
export const todayInCairo = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(new Date());

export const button = 'w-fit rounded-xl border border-line font-bold text-gold-light hover:border-gold disabled:opacity-50';
export const primaryButton = 'w-fit rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50';
export const buttonSpacing = { padding: '0.65rem 1rem' };
export const input = 'w-full rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';

export function DataError({ message }: { message: string }) {
  return <p role="alert" className="rounded-xl border border-line bg-navy-light text-gold-light" style={buttonSpacing}>{message}</p>;
}

export function DataTable({ headings, rows, empty }: {
  headings: string[];
  rows: { key: string; cells: React.ReactNode[] }[];
  empty: string;
}) {
  if (!rows.length) return <p className="text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-navy-light">
      <table className="w-full text-sm">
        <thead className="bg-navy text-muted">
          <tr>
            {headings.map((heading) => <th key={heading} scope="col" className="whitespace-nowrap text-start" style={buttonSpacing}>{heading}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells }) => (
            <tr key={key} className="border-t border-line">
              {cells.map((cell, index) => <td key={index} style={buttonSpacing}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const statusLabels: Record<string, string> = {
  pending: 'معلّق', paid: 'مدفوع', cancelled: 'ملغي', deposit_paid: 'العربون مدفوع', reserved: 'محجوز',
};

export function BookingTable(props: { bookings: OwnerBooking[]; admin?: false } | { bookings: AdminBooking[]; admin: true }) {
  const headings = ['الشقة', 'الضيف', 'الدخول', 'الخروج', 'الحالة'];
  if (props.admin) headings.push('الإجمالي', 'قيمة العمولة');
  headings.push('حصة المالك');

  const rows = props.bookings.map((booking, index) => {
    const cells = [
      booking.apartment_name_ar ?? '—', booking.guest_name?.trim() || booking.guest_phone || '—',
      dateAr(booking.start_date), dateAr(booking.end_date),
      statusLabels[booking.status] ?? booking.status,
    ];
    if (props.admin) {
      const entry = props.bookings[index];
      cells.push(money(entry.total, entry.currency), entry.commission_egp == null ? '—' : money(entry.commission_egp));
    }
    cells.push(booking.owner_share_egp == null ? '—' : money(booking.owner_share_egp));
    return { key: booking.id, cells };
  });

  return <DataTable headings={headings} rows={rows} empty="لا توجد حجوزات." />;
}

export function PayoutTable({ payouts }: { payouts: Payout[] }) {
  return (
    <DataTable
      headings={['تاريخ الدفع', 'المبلغ', 'ملاحظة الدفعة']}
      rows={payouts.map((payout) => ({
        key: payout.id,
        cells: [dateAr(payout.paid_at), money(payout.amount_egp), payout.note || '—'],
      }))}
      empty="لا توجد دفعات مسجّلة."
    />
  );
}
