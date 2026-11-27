"use client";

import { FormEvent, useState } from "react";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1"}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          organizationId: "org-demo"
        })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || "Login failed");
      sessionStorage.setItem("worksphere.accessToken", body.data.accessToken);
      sessionStorage.setItem("worksphere.refreshToken", body.data.refreshToken);
      document.cookie = `worksphere.accessToken=${encodeURIComponent(body.data.accessToken)}; Path=/; SameSite=Lax`;
      window.location.href = "/dashboard";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="main">
      <form onSubmit={submit} aria-label="Sign in" className="card" style={{ maxWidth: 420, margin: "48px auto" }}>
        <h1>Sign in</h1>
        <label>Email<input name="email" type="email" required defaultValue="owner@worksphere.test" /></label>
        <label>Password<input name="password" type="password" required defaultValue="Owner123!" /></label>
        {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
        <button type="submit" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button>
      </form>
    </main>
  );
}
