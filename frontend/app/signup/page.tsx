"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("test1234");
  const [message, setMessage] = useState("");

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setMessage("Creating account...");

    try {
      const response = await fetch("http://127.0.0.1:8000/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.detail || "Signup failed");
        return;
      }

      localStorage.setItem("token", data.access_token);
      localStorage.setItem("user", JSON.stringify(data.user));

      setMessage("Signup successful");
      router.push("/");
    } catch (error) {
      setMessage("Backend not reachable. Make sure FastAPI is running.");
    }
  }

  return (
    <main style={{ maxWidth: "420px", margin: "60px auto", fontFamily: "Arial" }}>
      <h1>Create Account</h1>
      <p>Sign up for EstateSpace AI.</p>

      <form onSubmit={handleSignup} style={{ display: "grid", gap: "12px" }}>
        <input
          type="text"
          placeholder="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          style={{ padding: "12px", border: "1px solid #ccc", borderRadius: "8px" }}
        />

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ padding: "12px", border: "1px solid #ccc", borderRadius: "8px" }}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ padding: "12px", border: "1px solid #ccc", borderRadius: "8px" }}
        />

        <button
          type="submit"
          style={{
            padding: "12px",
            border: "none",
            borderRadius: "8px",
            background: "black",
            color: "white",
            cursor: "pointer",
          }}
        >
          Sign Up
        </button>
      </form>

      {message && <p style={{ marginTop: "16px" }}>{message}</p>}

      <p style={{ marginTop: "16px" }}>
        Already have an account?{" "}
        <Link href="/login" style={{ color: "blue" }}>
          Login
        </Link>
      </p>
    </main>
  );
}
