import React from "react";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">WorkSphere</div>
        <nav className="nav">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/projects">Projects</Link>
          <Link href="/tasks">Tasks</Link>
          <Link href="/audit">Audit</Link>
        </nav>
      </aside>
      <section className="main">
        <h1>Workspaces</h1>
        <p>Plan projects, automate work, and keep delivery on track.</p>
        <div className="cards">
          <article className="card"><h2>12</h2><p>Active projects</p></article>
          <article className="card"><h2>38</h2><p>Open tasks</p></article>
          <article className="card"><h2>94%</h2><p>On-time delivery</p></article>
        </div>
      </section>
    </main>
  );
}
