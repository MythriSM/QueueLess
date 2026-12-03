import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { authService } from "../../services/authService";
import PasswordInput from "./PasswordInput";

export default function ProfileEditor() {
  const { user, updateUser } = useAuth();
  const { notifySuccess, notifyError } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await authService.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
      });
      updateUser(data.user);
      notifySuccess("Profile updated successfully.");
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notifyError("New password and confirmation do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const data = await authService.updateProfile({
        current_password: currentPassword,
        new_password: newPassword,
      });
      updateUser(data.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notifySuccess("Password updated successfully.");
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to update password."));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid-two">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Account Details</h2>
            <p className="card-subtitle">
              Keep your contact details accurate for queue updates.
            </p>
          </div>
        </div>

        <form className="form-stack" onSubmit={handleProfileSubmit}>
          <div className="field">
            <label htmlFor="profile-email">Email Address</label>
            <input
              id="profile-email"
              type="email"
              className="input"
              value={user?.email || ""}
              disabled
            />
            <span className="field-hint">
              Role: <strong style={{ textTransform: "capitalize" }}>{user?.role}</strong>
            </span>
          </div>

          <div className="field">
            <label htmlFor="profile-name">Full Name</label>
            <input
              id="profile-name"
              name="full_name"
              type="text"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              minLength={2}
              maxLength={120}
              autoComplete="name"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="profile-phone">Phone Number</label>
            <input
              id="profile-phone"
              name="phone"
              type="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              placeholder="+1-555-0100"
            />
          </div>

          <div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingProfile}
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Change Password</h2>
            <p className="card-subtitle">
              Use at least 8 characters for strong account security.
            </p>
          </div>
        </div>

        <form className="form-stack" onSubmit={handlePasswordSubmit}>
          <div className="field">
            <label htmlFor="current-password">Current Password</label>
            <PasswordInput
              id="current-password"
              name="current_password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="new-password">New Password</label>
            <PasswordInput
              id="new-password"
              name="new_password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-password">Confirm New Password</label>
            <PasswordInput
              id="confirm-password"
              name="confirm_password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <div>
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={savingPassword}
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
