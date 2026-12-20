import { PageHeader } from "@/components/datamatics";
import { ProfileEditor } from "@/components/profile/profile-editor";

export default function SettingsPage() {
  return (
    <div className="pb-12">
      <PageHeader title="Settings" meta="Profile & targets" />
      <div className="px-3 @3xl/main:px-6">
        <ProfileEditor />
      </div>
    </div>
  );
}
