import CatalogDetailPage, { catalogMetadata } from '@/app/components/details/CatalogDetailPage';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  return catalogMetadata('apartment', (await params).id);
}

export default async function Page({ params }: Props) {
  return <CatalogDetailPage type="apartment" id={(await params).id} />;
}
