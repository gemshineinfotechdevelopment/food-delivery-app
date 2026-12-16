"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { BrandIcon } from "@/components/Icons";

interface InviteContext {
  accessToken?: string;
  tokenHash?: string;
  type: string;
}

function UnifiedLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteContext, setInviteContext] = useState<InviteContext | null>(
    null,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tokenHash = searchParams.get("token_hash") ?? "";
    const queryType = searchParams.get("type") ?? "invite";
    if (tokenHash) {
      setInviteContext({ tokenHash, type: queryType });
      return;
    }

    if (typeof window !== "undefined" && window.location.hash.length > 1) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = hashParams.get("access_token") ?? "";
      const hashType = hashParams.get("type") ?? "invite";
      const hashError =
        hashParams.get("error_description") ?? hashParams.get("error");
      if (hashError) {
        setError(hashError.replace(/\+/g, " "));
      } else if (accessToken) {
        setInviteContext({ accessToken, type: hashType });
      }
    }
  }, [searchParams]);

  function navigateForRole(
    role?: "super-admin" | "admin",
    redirectTo?: string,
  ) {
    const defaultDest = role === "admin" ? "/admin" : "/";
    let target = redirectTo || defaultDest;

    if (nextPath && nextPath.startsWith("/")) {
      const isNextAdmin =
        nextPath === "/admin" || nextPath.startsWith("/admin/");
      if (role === "super-admin" || isNextAdmin) {
        target = nextPath;
      }
    }

    router.push(target);
    router.refresh();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as {
        error?: string;
        role?: "super-admin" | "admin";
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Invalid email or password.");
        return;
      }

      navigateForRole(json.role, json.redirectTo);
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteInvite(e: FormEvent) {
    e.preventDefault();
    if (!inviteContext) return;
    setError(null);

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/complete-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: inviteContext.accessToken,
          tokenHash: inviteContext.tokenHash,
          type: inviteContext.type,
          password: newPassword,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        role?: "super-admin" | "admin";
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Unable to activate account.");
        return;
      }

      if (typeof window !== "undefined" && window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      navigateForRole(json.role, json.redirectTo);
    } catch {
      setError("Network error while setting password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(180deg, #fffafa 0%, #ffffff 45%, #fef2f2 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          background: "#ffffff",
          border: "1px solid var(--red-border)",
          borderRadius: 20,
          padding: 32,
          boxShadow: "0 18px 42px rgba(220, 38, 38, 0.08)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="brand-icon">
              <BrandIcon />
            </div>
            <div>
              <h1 className="brand-title">SpiceCraft</h1>
              <p className="brand-subtitle">Kitchen Management</p>
            </div>
          </div>
          <span className="badge-red">Portal Login</span>
        </div>

        <h2
          style={{
            margin: "0 0 6px",
            fontSize: 22,
            fontWeight: 700,
            color: "var(--text-dark)",
            letterSpacing: "-0.02em",
          }}
        >
          {inviteContext
            ? inviteContext.type === "recovery"
              ? "Reset Password"
              : "Accept Invite & Set Password"
            : "Sign In"}
        </h2>

        {error && (
          <div className="alert-banner" style={{ marginBottom: 16 }}>
            <span>{error}</span>
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={() => setError(null)}
            >
              Close
            </button>
          </div>
        )}

        {inviteContext ? (
          <form
            onSubmit={handleCompleteInvite}
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            <div className="form-field">
              <label className="form-label" htmlFor="invite-password">
                New Password *
              </label>
              <input
                id="invite-password"
                type={showPassword ? "text" : "password"}
                className="input"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="invite-confirm-password">
                Confirm Password *
              </label>
              <input
                id="invite-confirm-password"
                type={showPassword ? "text" : "password"}
                className="input"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: 6 }}
              disabled={submitting}
            >
              {submitting ? "Activating..." : "Save Password & Enter Portal"}
            </button>

            <button
              type="button"
              className="btn-outline"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => setInviteContext(null)}
            >
              Back to Regular Sign In
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            <div className="form-field">
              <label className="form-label" htmlFor="login-email">
                Email Address *
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="Enter your portal email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">
                Password *
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  className="input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="btn-outline"
                  style={{ flexShrink: 0, padding: "0 12px" }}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: 6 }}
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <UnifiedLoginForm />
    </Suspense>
  );
}
