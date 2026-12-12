import "./Auth.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Landmark,
  User,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck
} from "lucide-react";

import { registerUser } from "./api";

export default function Register() {

  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRegister(e) {

    e.preventDefault();

    if (loading) return;

    setError("");

    if (fullName.trim().length < 2) {
      setError("Please enter a valid full name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {

      await registerUser({
        full_name: fullName.trim(),
        email: email.trim(),
        password: password
      });

      navigate("/login", {
        replace: true,
        state: { registered: true }
      });

    } catch (err) {

      setError(
        err.message || "Registration failed. Please try again."
      );

    } finally {

      setLoading(false);

    }
  }

  return (

    <div className="auth-page">

      <div className="auth-card">

        <div className="auth-logo">
          <Landmark size={32} />
        </div>

        <h1>Create Account</h1>

        <p className="auth-subtitle">
          Start managing your finances with BankAI
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister}>

          {/* Full Name */}

          <div className="auth-field">

            <label htmlFor="fullName">
              Full Name
            </label>

            <div className="auth-input">

              <User size={19} />

              <input
                id="fullName"
                type="text"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                minLength={2}
                maxLength={100}
                required
              />

            </div>

          </div>

          {/* Email */}

          <div className="auth-field">

            <label htmlFor="email">
              Email Address
            </label>

            <div className="auth-input">

              <Mail size={19} />

              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />

            </div>

          </div>

          {/* Password */}

          <div className="auth-field">

            <label htmlFor="password">
              Password
            </label>

            <div className="auth-input">

              <LockKeyhole size={19} />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />

              <button
                type="button"
                className="password-toggle"
                aria-label={
                  showPassword ? "Hide passwords" : "Show passwords"
                }
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword
                  ? <EyeOff size={19} />
                  : <Eye size={19} />
                }
              </button>

            </div>

          </div>

          {/* Confirm Password */}

          <div className="auth-field">

            <label htmlFor="confirmPassword">
              Confirm Password
            </label>

            <div className="auth-input">

              <LockKeyhole size={19} />

              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                autoComplete="new-password"
                required
              />

            </div>

          </div>

          {/* Register Button */}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >

            {loading
              ? "Creating account..."
              : "Create Account"}

            {!loading && <ArrowRight size={19} />}

          </button>

        </form>

        <p className="auth-switch">

          Already have an account?{" "}

          <Link to="/login">
            Sign In
          </Link>

        </p>

        <div className="auth-security">

          <ShieldCheck size={17} />

          Protected account access

        </div>

      </div>

    </div>

  );
}