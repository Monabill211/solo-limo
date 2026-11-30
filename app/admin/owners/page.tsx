import Link from 'next/link';
import { balanceColumns, DataError, DataTable, money, numberAr } from '@/app/components/owners/OwnerData';
import { requireAdmin } from '@/app/lib/admin-server';
import { createAuthClient } from '@/app/lib/auth-server';
import { readAllRows } from '@/app/lib/owner-rows';
import { readWebsiteOwnerEarnings } from '@/app/lib/website-owner-earnings';
import OwnerAction from './OwnerAction';
import { commissionColumns, formatCommission } from './commission';

export default async function AdminOwners() {
  await requireAdmin();
  const db = await createAuthClient({ writable: false });
  const [result, settings, earnings] = await Promise.all([
    readAllRows((from, to) => db.from('owner_balances').select(balanceColumns)
      .order('full_name').order('owner_id').range(from, to)),
    readAllRows((from, to) => db.from('owner_settings').select(`owner_id,${commissionColumns}`)
      .order('owner_id').range(from, to)),
    readWebsiteOwnerEarnings(),
  ]);
  const commissions = new Map((settings.data ?? []).map((row) => [row.owner_id, row]));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold text-gold">الملاك</h1>
      <OwnerAction action="create" />
      {settings.error && <DataError message={'تعذّر تحميل عمولات الملاك. ' + settings.error.message} />}
      {earnings.error && <DataError message={'تعذّر تحميل أرباح الموقع. ' + earnings.error.message} />}
      {result.error ? <DataError message={'تعذّر تحميل الملاك. ' + result.error.message} /> :
        <DataTable
          headings={['المالك', 'الهاتف', 'العمولة', 'عدد الشقق', 'إجمالي الأرباح', 'إجمالي المدفوع', 'الرصيد المتبقي', 'التفاصيل']}
          empty="لا يوجد ملاك."
          rows={(result.data ?? []).map((owner) => ({
            key: owner.owner_id,
            cells: [
              owner.full_name || '—', <bdi key="phone">{owner.phone || '—'}</bdi>, formatCommission(commissions.get(owner.owner_id)),
              numberAr(owner.apartments_count), earnings.error ? '—' : money(earnings.earned(owner.owner_id)), money(owner.paid_egp),
              <strong key="balance" className="whitespace-nowrap text-gold-light">{earnings.error ? '—' : money(earnings.remaining(owner.owner_id, owner.paid_egp))}</strong>,
              <Link key="details" href={`/admin/owners/${owner.owner_id}`} prefetch={false} className="whitespace-nowrap text-gold-light hover:underline">
                عرض التفاصيل<span className="sr-only"> {owner.full_name}</span>
              </Link>,
            ],
          }))}
        />
      }
    </div>
  );
}
