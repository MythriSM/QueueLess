import AppShell from "../../components/layout/AppShell";
import ProfileEditor from "../../components/common/ProfileEditor";

export default function CustomerProfilePage() {
  return (
    <AppShell title="Customer Profile">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">My Profile</h1>
            <p className="page-subtitle">
              Manage your personal contact information and account password.
            </p>
          </div>
        </div>
        <ProfileEditor />
      </div>
    </AppShell>
  );
}
