import CatalogDetailPage, { catalogMetadata } from '@/app/components/details/CatalogDetailPage';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  return catalogMetadata('car', (await params).id);
}

export default async function Page({ params }: Props) {
  return <CatalogDetailPage type="car" id={(await params).id} />;
}
