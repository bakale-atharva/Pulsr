import { PageHeader } from "@/components/datamatics";
import { DataManagement } from "@/components/profile/data-management";
import { ProfileEditor } from "@/components/profile/profile-editor";

export default function SettingsPage() {
  return (
    <div className="pb-12">
      <PageHeader title="Settings" meta="Profile & data" />
      <div className="px-3 @3xl/main:px-6">
        <ProfileEditor />
        <div className="mt-8">
          <DataManagement />
        </div>
      </div>
    </div>
  );
}
