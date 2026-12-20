import { EmptyState, PageHeader } from "@/components/datamatics";

export function PlaceholderPage({
  title,
  description,
  meta,
}: {
  title: string;
  description: string;
  meta?: string;
}) {
  return (
    <div className="pb-12">
      <PageHeader title={title} meta={meta} />
      <div className="px-3 pt-6 @3xl/main:px-6">
        <EmptyState title={`${title} is next`} body={description} />
      </div>
    </div>
  );
}
