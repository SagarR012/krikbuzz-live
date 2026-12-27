
import { useState } from "react";

import {
  loginUser,
  registerUser,
  logoutUser,
} from "../services/api";

export default function AuthPanel() {
  const [loggedIn, setLoggedIn] = useState(
    !!(localStorage.getItem("token") ||
       localStorage.getItem("access_token"))
  );

  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    setBusy(true);
    setError("");

    try {
      if (register) {
        await registerUser(username, email, password);
      }

      await loginUser(email, password);

      window.location.reload();

    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : "Authentication failed. Check your details."
      );
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    logoutUser();
    setLoggedIn(false);
    window.location.reload();
  }

  const inputClass =
    "w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-emerald-500";

  if (loggedIn) {
    return (
      <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-xl p-4">
        <span className="text-emerald-400 font-semibold">
          Fan Account
        </span>

        <button
          onClick={handleLogout}
          className="bg-red-500/10 text-red-400 px-5 py-2 rounded-lg"
        >
          Logout
        </button>
      </div>
    );
  }

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6">

      <h2 className="text-xl font-bold mb-2">
        {register ? "Create Fan Account" : "Fan Login"}
      </h2>

      <p className="text-slate-400 text-sm mb-5">
        Join predictions and earn points.
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >

        {register && (
          <input
            className={inputClass}
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3}
            required
          />
        )}

        <input
          type="email"
          className={inputClass}
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          className={inputClass}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />

        {error && (
          <p className="text-red-400 text-sm">
            {error}
          </p>
        )}

        <button
          disabled={busy}
          className="w-full bg-emerald-600 hover:bg-emerald-500 p-3 rounded-xl font-bold disabled:opacity-50"
        >
          {busy
            ? "Please wait..."
            : register
              ? "Create Account"
              : "Login"}
        </button>

      </form>

      <button
        onClick={() => {
          setRegister(!register);
          setError("");
        }}
        className="mt-4 text-emerald-400 text-sm"
      >
        {register
          ? "Already have an account? Login"
          : "New fan? Create an account"}
      </button>

    </section>
  );
}
