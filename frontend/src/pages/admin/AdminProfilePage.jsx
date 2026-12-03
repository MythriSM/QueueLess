import ProfileEditor from "../../components/common/ProfileEditor";
import AppShell from "../../components/layout/AppShell";

export default function AdminProfilePage() {
  return (
    <AppShell title="Admin Profile">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Administrator Profile</h1>
            <p className="page-subtitle">
              Manage your administrator contact information and security credentials.
            </p>
          </div>
        </div>
        <ProfileEditor />
      </div>
    </AppShell>
  );
}
