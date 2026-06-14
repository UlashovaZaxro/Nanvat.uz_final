"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuth((s) => s.setAuth);
  const [form, setForm] = useState({ phone: "", name: "", password: "", role: "client" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.register(form);
      setAuth(res.token, res.user);
      router.push(form.role === "business" ? "/dashboard" : "/services");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-brand-dark">Roʻyxatdan oʻtish</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label="Telefon" placeholder="+99890..." value={form.phone}
          onChange={(v) => setForm({ ...form, phone: v })} />
        <Input label="Ism" value={form.name}
          onChange={(v) => setForm({ ...form, name: v })} />
        <Input label="Parol" type="password" value={form.password}
          onChange={(v) => setForm({ ...form, password: v })} />
        <div>
          <label className="block text-sm font-medium text-slate-600">Rol</label>
          <select
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="client">Mijoz (client)</option>
            <option value="business">Biznes (business)</option>
          </select>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          disabled={loading}
          className="w-full rounded-lg bg-brand py-2.5 text-white hover:bg-brand-dark disabled:opacity-50"
        >
          {loading ? "..." : "Roʻyxatdan oʻtish"}
        </button>
      </form>
    </div>
  );
}

function Input({ label, value, onChange, type = "text", placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-600">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border px-3 py-2"
        required
      />
    </div>
  );
}
