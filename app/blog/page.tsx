import { staticMetadata } from '@/app/lib/seo';
import BlogSection from '../home/BlogSection';

export const generateMetadata = () => staticMetadata('blog');

export default function BlogPage() {
  return <BlogSection index />;
}
