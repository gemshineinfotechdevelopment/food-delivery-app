import { Suspense } from "react";

import { CategoryProductsView } from "@/components/views/CategoryProductsView";

async function AdminCategoryProductsContent({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  const { categoryId } = await params;
  return (
    <CategoryProductsView
      categoryId={decodeURIComponent(categoryId)}
      role="admin"
    />
  );
}

export default function AdminCategoryProductsPage({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <AdminCategoryProductsContent params={params} />
    </Suspense>
  );
}
