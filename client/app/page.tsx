import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-brand-dark">
          Onlayn navbat — Navbat.uz
        </h1>
        <p className="mt-2 text-slate-600">
          Klinika, bank, salon va davlat xizmatlari uchun navbatni onlayn band
          qiling. Jonli navbat holatini real vaqtda kuzating.
        </p>
        <div className="mt-6 flex gap-4">
          <Link
            href="/services"
            className="rounded-lg bg-brand px-5 py-2.5 text-white hover:bg-brand-dark"
          >
            Xizmatlarni koʻrish
          </Link>
          <Link
            href="/register"
            className="rounded-lg border border-brand px-5 py-2.5 text-brand hover:bg-teal-50"
          >
            Roʻyxatdan oʻtish
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { t: "Band qiling", d: "Xizmatni tanlang va navbatga yoziling." },
          { t: "Jonli kuzating", d: "Socket.io orqali real vaqt yangilanish." },
          { t: "Xabar oling", d: "Navbatingiz yaqinlashganda SMS/push." },
        ].map((c) => (
          <div key={c.t} className="rounded-xl bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-brand-dark">{c.t}</h3>
            <p className="mt-1 text-sm text-slate-600">{c.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
