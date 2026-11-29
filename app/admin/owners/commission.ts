import { money, numberAr } from '@/app/components/owners/OwnerData';

export type OwnerCommission = {
  commission_type: 'percent' | 'fixed';
  commission_percent: number | null;
  commission_fixed_egp: number | null;
  commission_fixed_usd: number | null;
};

export const commissionColumns = 'commission_type,commission_percent,commission_fixed_egp,commission_fixed_usd';

export function formatCommission(settings: OwnerCommission | null | undefined) {
  if (!settings) return '—';
  if (settings.commission_type === 'fixed') {
    return [money(settings.commission_fixed_egp ?? 0), money(settings.commission_fixed_usd ?? 0, 'USD')]
      .map((amount) => `${amount} / ليلة`).join(' · ');
  }
  return numberAr(settings.commission_percent ?? 0) + '٪';
}
