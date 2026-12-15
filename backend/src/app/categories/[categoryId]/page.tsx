import { Suspense } from "react";

import { CategoryProductsView } from "@/components/views/CategoryProductsView";

async function CategoryProductsContent({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  const { categoryId } = await params;
  return (
    <CategoryProductsView
      categoryId={decodeURIComponent(categoryId)}
      role="super-admin"
    />
  );
}

export default function CategoryProductsPage({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <CategoryProductsContent params={params} />
    </Suspense>
  );
}
