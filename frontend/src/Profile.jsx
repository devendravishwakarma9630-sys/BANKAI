import "./Profile.css";
import { UserCircle, Mail, ShieldCheck, LogOut } from "lucide-react";

export default function Profile({ user, onLogout }) {
  return (
    <div className="profile-page">

      <h2>My Profile</h2>
      <p>Manage your personal account information.</p>

      <div className="profile-card">

        <div className="profile-large-avatar">
          <UserCircle size={80} />
        </div>

        <h2>{user?.full_name || "BankAI User"}</h2>
        <p>Personal Account</p>

        <div className="profile-information">

          <div className="profile-info-row">
            <UserCircle size={24} />

            <div>
              <label>Full Name</label>
              <p>{user?.full_name || "Unavailable"}</p>
            </div>
          </div>

          <div className="profile-info-row">
            <Mail size={24} />

            <div>
              <label>Email Address</label>
              <p>{user?.email || "Unavailable"}</p>
            </div>
          </div>

          <div className="profile-info-row">
            <ShieldCheck size={24} />

            <div>
              <label>Account Status</label>
              <p>{user ? "Authenticated" : "Unavailable"}</p>
            </div>
          </div>

        </div>

        <button
          type="button"
          className="logout-button"
          onClick={onLogout}
        >
          <LogOut size={18} />
          Logout
        </button>

      </div>

    </div>
  );
}