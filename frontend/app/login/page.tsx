"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

type MessageType = "idle" | "info" | "success" | "error";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<MessageType>("idle");
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setMessage("Please enter your email and password.");
      setMessageType("error");
      return;
    }

    setIsLoading(true);
    setMessage("Signing you in to EstateSpace AI...");
    setMessageType("info");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(
          result.detail || "Login failed. Please check your email and password."
        );
        setMessageType("error");
        setIsLoading(false);
        return;
      }

      localStorage.setItem("token", result.access_token);
      localStorage.setItem("user", JSON.stringify(result.user));

      setMessage("Login successful. Opening your rental intelligence dashboard...");
      setMessageType("success");

      setTimeout(() => {
        router.push("/");
      }, 600);
    } catch {
      setMessage("Backend not reachable. Make sure FastAPI is running on port 8000.");
      setMessageType("error");
      setIsLoading(false);
    }
  }

  return (
    <main style={pageShell}>
      <style>{responsiveStyles}</style>

      <section style={heroPanel}>
        <div style={gridOverlay} />
        <div style={orbOne} />
        <div style={orbTwo} />

        <div className="login-layout" style={layout}>
          <section style={storySide}>
            <div style={brandRow}>
              <div style={brandLogo}>ES</div>
              <div>
                <div style={brandName}>EstateSpace AI</div>
                <div style={brandSubline}>REAL ESTATE INTELLIGENCE PLATFORM</div>
              </div>
            </div>

            <div style={heroContent}>
              <div style={heroBadge}>SECURE AI DASHBOARD ACCESS</div>

              <h1 style={heroTitle}>Welcome back to your rental command center.</h1>

              <p style={heroText}>
                Sign in to explore rentals, review saved properties, compare value
                signals, and continue your search history from PostgreSQL.
              </p>

              <div style={insightStrip}>
                <div style={miniMetricCard}>
                  <span style={metricLabel}>AI Search</span>
                  <strong style={metricValue}>Natural queries</strong>
                </div>

                <div style={miniMetricCard}>
                  <span style={metricLabel}>Deal Signals</span>
                  <strong style={metricValue}>Value scoring</strong>
                </div>

                <div style={miniMetricCard}>
                  <span style={metricLabel}>Saved Vault</span>
                  <strong style={metricValue}>PostgreSQL</strong>
                </div>
              </div>

              <div style={checklistCard}>
                <div style={checkItem}>✓ Cached listings protect RentCast calls</div>
                <div style={checkItem}>✓ Grounded AI answers from loaded data</div>
                <div style={checkItem}>✓ Saved listings and search history included</div>
              </div>
            </div>
          </section>

          <section style={formSide}>
            <form onSubmit={handleLogin} style={formCard}>
              <div style={formIcon}>AI</div>

              <div style={formTopBadge}>MEMBER ACCESS</div>

              <h2 style={formTitle}>Sign in</h2>
              <p style={formSubtitle}>
                Enter your account details to unlock your EstateSpace dashboard.
              </p>

              <label style={fieldLabel}>
                Email address
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  type="email"
                  required
                  autoComplete="email"
                  style={input}
                />
              </label>

              <label style={fieldLabel}>
                Password
                <div style={passwordWrap}>
                  <input
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    style={passwordInput}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    style={showButton}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </label>

              <div style={securityNote}>
                Your session opens saved listings, recent searches, apartment
                comparison tools, and premium AI market briefings.
              </div>

              <button
                type="submit"
                disabled={isLoading}
                style={{
                  ...submitButton,
                  opacity: isLoading ? 0.72 : 1,
                  cursor: isLoading ? "not-allowed" : "pointer",
                }}
              >
                {isLoading ? "Signing in..." : "Login to Dashboard"}
              </button>

              {message && (
                <div
                  style={{
                    ...messageBox,
                    ...(messageType === "success"
                      ? successMessage
                      : messageType === "error"
                        ? errorMessage
                        : infoMessage),
                  }}
                >
                  {message}
                </div>
              )}

              <div style={divider}>
                <span style={dividerLine} />
                <span style={dividerText}>New here?</span>
                <span style={dividerLine} />
              </div>

              <Link href="/signup" style={signupLink}>
                Create an EstateSpace AI account
              </Link>
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}

const responsiveStyles = `
  @media (max-width: 980px) {
    .login-layout {
      grid-template-columns: 1fr !important;
      gap: 28px !important;
    }
  }

  @media (max-width: 640px) {
    .login-layout {
      padding: 18px !important;
    }
  }
`;

const pageShell = {
  minHeight: "100vh",
  fontFamily: "Arial, sans-serif",
  background: "#020617",
  color: "white",
} as const;

const heroPanel = {
  minHeight: "100vh",
  position: "relative",
  overflow: "hidden",
  background:
    "linear-gradient(180deg, rgba(2,6,23,0.74), rgba(2,6,23,0.96)), url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2200&q=80')",
  backgroundSize: "cover",
  backgroundPosition: "center",
} as const;

const gridOverlay = {
  position: "absolute",
  inset: 0,
  background:
    "linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
  backgroundSize: "78px 78px",
  pointerEvents: "none",
} as const;

const orbOne = {
  position: "absolute",
  width: "420px",
  height: "420px",
  borderRadius: "999px",
  background: "rgba(249,115,22,0.22)",
  filter: "blur(36px)",
  top: "-120px",
  right: "-120px",
} as const;

const orbTwo = {
  position: "absolute",
  width: "360px",
  height: "360px",
  borderRadius: "999px",
  background: "rgba(37,99,235,0.24)",
  filter: "blur(42px)",
  bottom: "-130px",
  left: "-110px",
} as const;

const layout = {
  position: "relative",
  minHeight: "100vh",
  maxWidth: "1180px",
  margin: "0 auto",
  padding: "34px",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.08fr) minmax(420px, 0.92fr)",
  gap: "46px",
  alignItems: "center",
} as const;

const storySide = {
  display: "flex",
  flexDirection: "column",
  gap: "54px",
} as const;

const brandRow = {
  display: "flex",
  alignItems: "center",
  gap: "18px",
} as const;

const brandLogo = {
  width: "76px",
  height: "76px",
  borderRadius: "26px",
  background: "linear-gradient(135deg, white, #dbeafe)",
  color: "#0f172a",
  display: "grid",
  placeItems: "center",
  fontWeight: 1000,
  fontSize: "30px",
  boxShadow: "0 22px 54px rgba(0,0,0,0.38)",
} as const;

const brandName = {
  fontSize: "clamp(32px, 5vw, 48px)",
  fontWeight: 1000,
  letterSpacing: "-2px",
  lineHeight: 1,
} as const;

const brandSubline = {
  marginTop: "10px",
  color: "#dbeafe",
  fontSize: "13px",
  letterSpacing: "3px",
  fontWeight: 900,
} as const;

const heroContent = {
  maxWidth: "700px",
} as const;

const heroBadge = {
  display: "inline-flex",
  padding: "10px 16px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.14)",
  border: "1px solid rgba(255,255,255,0.25)",
  color: "#fef3c7",
  fontWeight: 1000,
  letterSpacing: "1px",
} as const;

const heroTitle = {
  fontSize: "clamp(44px, 7vw, 68px)",
  lineHeight: 1,
  margin: "24px 0",
  letterSpacing: "-2.7px",
} as const;

const heroText = {
  fontSize: "18px",
  lineHeight: 1.75,
  color: "#dbeafe",
  maxWidth: "650px",
} as const;

const insightStrip = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
  gap: "14px",
  marginTop: "30px",
} as const;

const miniMetricCard = {
  padding: "16px",
  borderRadius: "20px",
  background: "rgba(255,255,255,0.12)",
  border: "1px solid rgba(255,255,255,0.18)",
  backdropFilter: "blur(14px)",
} as const;

const metricLabel = {
  display: "block",
  color: "#bfdbfe",
  fontSize: "12px",
  fontWeight: 1000,
  textTransform: "uppercase",
  letterSpacing: "1px",
  marginBottom: "7px",
} as const;

const metricValue = {
  color: "white",
  fontSize: "16px",
} as const;

const checklistCard = {
  marginTop: "22px",
  padding: "18px",
  borderRadius: "22px",
  background: "rgba(15,23,42,0.62)",
  border: "1px solid rgba(255,255,255,0.16)",
  display: "grid",
  gap: "10px",
  color: "#e2e8f0",
  fontWeight: 850,
} as const;

const checkItem = {
  lineHeight: 1.45,
} as const;

const formSide = {
  display: "grid",
  placeItems: "center",
} as const;

const formCard = {
  width: "100%",
  maxWidth: "500px",
  background: "rgba(255,255,255,0.94)",
  color: "#0f172a",
  borderRadius: "34px",
  padding: "34px",
  boxShadow: "0 40px 110px rgba(0,0,0,0.48)",
  border: "1px solid rgba(255,255,255,0.52)",
  backdropFilter: "blur(18px)",
} as const;

const formIcon = {
  width: "58px",
  height: "58px",
  borderRadius: "20px",
  background: "linear-gradient(135deg, #0f172a, #2563eb)",
  color: "white",
  display: "grid",
  placeItems: "center",
  fontWeight: 1000,
  fontSize: "22px",
  marginBottom: "16px",
} as const;

const formTopBadge = {
  display: "inline-flex",
  padding: "9px 13px",
  borderRadius: "999px",
  background: "#ffedd5",
  color: "#9a3412",
  border: "1px solid #fed7aa",
  fontWeight: 1000,
  fontSize: "12px",
  letterSpacing: "1px",
} as const;

const formTitle = {
  fontSize: "38px",
  margin: "18px 0 8px",
  letterSpacing: "-1.4px",
} as const;

const formSubtitle = {
  color: "#64748b",
  lineHeight: 1.6,
  marginBottom: "24px",
} as const;

const fieldLabel = {
  display: "grid",
  gap: "8px",
  color: "#334155",
  fontWeight: 900,
  fontSize: "14px",
  marginBottom: "16px",
} as const;

const input = {
  width: "100%",
  boxSizing: "border-box",
  padding: "15px 16px",
  border: "1px solid #cbd5e1",
  borderRadius: "18px",
  background: "#f8fafc",
  color: "#0f172a",
  outline: "none",
  fontSize: "15px",
} as const;

const passwordWrap = {
  display: "flex",
  alignItems: "center",
  background: "#f8fafc",
  border: "1px solid #cbd5e1",
  borderRadius: "18px",
  overflow: "hidden",
} as const;

const passwordInput = {
  flex: 1,
  padding: "15px 16px",
  border: "none",
  background: "transparent",
  color: "#0f172a",
  outline: "none",
  fontSize: "15px",
} as const;

const showButton = {
  border: "none",
  background: "transparent",
  color: "#f97316",
  fontWeight: 1000,
  padding: "0 16px",
  cursor: "pointer",
} as const;

const securityNote = {
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  color: "#475569",
  padding: "13px",
  borderRadius: "18px",
  lineHeight: 1.5,
  fontSize: "13px",
  fontWeight: 800,
  marginBottom: "16px",
} as const;

const submitButton = {
  width: "100%",
  padding: "16px",
  borderRadius: "18px",
  border: "none",
  background: "linear-gradient(135deg, #f97316, #ea580c)",
  color: "white",
  fontWeight: 1000,
  fontSize: "16px",
  boxShadow: "0 18px 36px rgba(249,115,22,0.34)",
} as const;

const messageBox = {
  marginTop: "18px",
  padding: "14px",
  borderRadius: "18px",
  fontWeight: 900,
  lineHeight: 1.5,
} as const;

const successMessage = {
  background: "#dcfce7",
  color: "#166534",
  border: "1px solid #86efac",
} as const;

const errorMessage = {
  background: "#fee2e2",
  color: "#991b1b",
  border: "1px solid #fecaca",
} as const;

const infoMessage = {
  background: "#dbeafe",
  color: "#1e40af",
  border: "1px solid #93c5fd",
} as const;

const divider = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  margin: "24px 0",
} as const;

const dividerLine = {
  flex: 1,
  height: "1px",
  background: "#cbd5e1",
} as const;

const dividerText = {
  color: "#64748b",
  fontSize: "13px",
  fontWeight: 800,
} as const;

const signupLink = {
  display: "block",
  textAlign: "center",
  padding: "15px",
  borderRadius: "18px",
  background: "#0f172a",
  color: "white",
  textDecoration: "none",
  fontWeight: 1000,
} as const;
