"use client";

import React, { useState } from "react";
import { Landmark, KeyRound, Shield, X } from "lucide-react";

interface AuthModalProps {
  mode: "trader" | "admin";
  onSuccess: () => void;
  onClose?: () => void;
  canClose?: boolean;
}

export function AuthModal({
  mode,
  onSuccess,
  onClose,
  canClose = false,
}: AuthModalProps) {
  const [tab, setTab] = useState<"join" | "login">("join");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload =
        mode === "admin"
          ? { action: "admin_login", password: adminPassword }
          : { action: tab, name: name.trim(), pin: pin.trim() };

      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }
      onSuccess();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1917]/70 p-4 backdrop-blur-xs">
      <div className="retro-card relative w-full max-w-md rounded-xl p-6">
        {canClose && onClose && (
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded p-1 text-stone-500 hover:bg-stone-200 hover:text-[#1c1917]"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        <div className="mb-4 flex items-center gap-3 border-b-2 border-[#1c1917] pb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#1c1917] bg-[#1973b8] text-[#f5e38c]">
            {mode === "admin" ? (
              <Shield className="h-5 w-5" />
            ) : (
              <Landmark className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="font-display text-xl font-black text-[#1c1917] uppercase">
              {mode === "admin" ? "Host Admin Unlock" : "Enter the Exchange"}
            </h2>
            <p className="text-xs text-stone-600">
              {mode === "admin"
                ? "Enter your private host password to manage game settings."
                : "Join with a Display Name and 4-digit PIN — no email needed."}
            </p>
          </div>
        </div>

        {mode === "trader" && (
          <div className="mb-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTab("join");
                setError(null);
              }}
              className={`retro-btn rounded-lg py-2 font-mono text-xs font-black uppercase ${
                tab === "join"
                  ? "bg-[#1973b8] text-[#fbf6ea]"
                  : "bg-[#e4d6b8] text-stone-700"
              }`}
            >
              New Trader
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`retro-btn rounded-lg py-2 font-mono text-xs font-black uppercase ${
                tab === "login"
                  ? "bg-[#1973b8] text-[#fbf6ea]"
                  : "bg-[#e4d6b8] text-stone-700"
              }`}
            >
              Returning Trader
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "admin" ? (
            <div>
              <label className="mb-1 block font-mono text-xs font-bold text-stone-700 uppercase">
                Host Admin Password
              </label>
              <input
                type="password"
                required
                autoFocus
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter host password..."
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2.5 font-mono text-sm font-bold text-[#1c1917] outline-none focus:border-[#1973b8]"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block font-mono text-xs font-bold text-stone-700 uppercase">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  minLength={2}
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Asher"
                  className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2.5 text-sm font-bold text-[#1c1917] outline-none focus:border-[#1973b8]"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-xs font-bold text-stone-700 uppercase">
                  4-Digit PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) =>
                    setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="4 digits (e.g. 1937)"
                  className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2.5 font-mono text-lg font-black tracking-[0.4em] text-[#1c1917] outline-none focus:border-[#1973b8]"
                />
                <p className="mt-1 text-[11px] text-stone-500">
                  {tab === "join"
                    ? "Remember your 4-digit PIN so you can sign back in on any device."
                    : "Enter the same name and 4-digit PIN you picked when joining."}
                </p>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-lg border-2 border-rose-700 bg-rose-100 px-3 py-2 text-xs font-bold text-rose-900">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="retro-btn flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 py-3 font-mono text-sm font-black uppercase tracking-wider text-[#fbf6ea] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {loading
              ? "Connecting..."
              : mode === "admin"
                ? "Unlock Admin Panel"
                : tab === "join"
                  ? "Join Exchange ($5,000 Cash)"
                  : "Sign In to Portfolio"}
          </button>
        </form>
      </div>
    </div>
  );
}
