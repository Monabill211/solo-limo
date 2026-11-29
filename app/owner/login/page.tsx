import LoginForm from '@/app/admin/login/LoginForm';

export default async function OwnerLoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <LoginForm owner key={String(error)} reason={error} />;
}
