import React, { useState } from "react";
import { Ticket } from "lucide-react";
import { api } from "./api";
export default function Auth({ onLogin }) {
  const [role, setRole] = useState("user");
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = Object.fromEntries(new FormData(e.target));
    try {
      if (register) await api("/auth/register", { method: "POST", body });
      onLogin(
        await api("/auth/login", { method: "POST", body: { ...body, role } }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="hero">
        <strong className="brand text-white">
          <Ticket /> gather.
        </strong>
        <h1>
          Make time for
          <br />
          something memorable.
        </h1>
        <p>Discover events. Reserve your spot. Make memories.</p>
      </section>
      <form className="panel space-y-4" onSubmit={submit}>
        <div className="portal-options">
          {[
            ["user", "Customer Login"],
            ["admin", "Admin Login"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={role === value}
              disabled={busy}
              onClick={() => {
                setRole(value);
                setRegister(false);
                setError("");
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <h2>
          {role === "admin"
            ? "Administrator sign in"
            : register
              ? "Create your account"
              : "Welcome back"}
        </h2>
        {register && (
          <label>
            Name
            <input name="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={register ? 8 : 1}
            required
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary w-full">
          {busy ? "Please wait…" : register ? "Register" : "Sign in"}
        </button>
        {role === "user" && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setRegister(!register);
              setError("");
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create an account"}
          </button>
        )}
      </form>
    </main>
  );
}
