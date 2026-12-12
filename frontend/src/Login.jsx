import "./Auth.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Landmark,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck
} from "lucide-react";

import { loginUser } from "./api";

export default function Login() {

  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {

    e.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {

      await loginUser({
        email: email.trim(),
        password: password
      });

      navigate("/dashboard", { replace: true });

    } catch (err) {

      setError(err.message || "Login failed. Please try again.");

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

        <h1>Welcome Back</h1>

        <p className="auth-subtitle">
          Sign in to your BankAI account
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>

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

          <div className="auth-field">

            <label htmlFor="password">
              Password
            </label>

            <div className="auth-input">

              <LockKeyhole size={19} />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                aria-label={
                  showPassword ? "Hide password" : "Show password"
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

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}

            {!loading && <ArrowRight size={19} />}
          </button>

        </form>

        <p className="auth-switch">

          Don't have an account?{" "}

          <Link to="/register">
            Create Account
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
