
import { useState } from "react";
import "./Sidebar.css";

import {
  Landmark,
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  ReceiptText,
  Bot,
  UserCircle,
  LogOut,
  Menu,
  X
} from "lucide-react";

export default function Sidebar({
  activePage,
  setActivePage,
  user,
  onLogout
}) {

  const [menuOpen, setMenuOpen] = useState(false);

  const menuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard
    },
    {
      id: "transactions",
      label: "Transactions",
      icon: ArrowLeftRight
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: ChartPie
    },
    {
      id: "receipts",
      label: "Receipts",
      icon: ReceiptText
    },
    {
      id: "assistant",
      label: "AI Assistant",
      icon: Bot
    },
    {
      id: "profile",
      label: "My Profile",
      icon: UserCircle
    }
  ];

  function handleNavigation(pageId) {
    setActivePage(pageId);
    setMenuOpen(false);
  }

  return (
    <aside className={`sidebar ${menuOpen ? "mobile-open" : ""}`}>

      {/* Brand Logo */}

      <div className="sidebar-brand">

        <div className="sidebar-logo">
          <Landmark size={28} />
        </div>

        <div>
          <h2>BankAI</h2>
          <p>Smart Finance</p>
        </div>

        {/* Mobile Menu Button */}

        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="sidebar-navigation"
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>

      </div>

      {/* Navigation Menu */}

      <div
        className="sidebar-menu"
        id="sidebar-navigation"
      >

        <p className="sidebar-label">
          WORKSPACE
        </p>

        {menuItems.map((item) => {

          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => handleNavigation(item.id)}
              aria-current={
                activePage === item.id ? "page" : undefined
              }
            >

              <Icon size={21} />

              <span>{item.label}</span>

            </button>
          );
        })}

      </div>

      {/* Sidebar Bottom Section */}

      <div className="sidebar-bottom">

        <div className="sidebar-profile">

          <div className="sidebar-avatar">
            <UserCircle size={30} />
          </div>

          <div className="sidebar-user-details">

            <strong>
              {user?.full_name || "BankAI User"}
            </strong>

            <span>
              Personal Account
            </span>

          </div>

        </div>

        <button
          type="button"
          className="sidebar-logout"
          onClick={onLogout}
        >

          <LogOut size={20} />

          <span>Logout</span>

        </button>

      </div>

    </aside>
  );
}
