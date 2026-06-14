"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";

interface Service { id: string; name: string; durationMin: number; price: number; }
interface Business { id: string; name: string; category: string; address: string; services: Service[]; }

export default function ServicesPage() {
  const router = useRouter();
  const { token } = useAuth();

  const { data, isLoading, error } = useQuery<Business[]>({
    queryKey: ["businesses"],
    queryFn: api.listBusinesses,
  });

  async function book(serviceId: string) {
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      const booking = await api.createBooking(token, { serviceId });
      router.push(`/booking/${booking.id}`);
    } catch (e: any) {
      alert(e.message);
    }
  }

  if (isLoading) return <p>Yuklanmoqda…</p>;
  if (error) return <p className="text-red-600">Xatolik: {(error as Error).message}</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-dark">Xizmatlar</h1>
      {data?.map((b) => (
        <div key={b.id} className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">{b.name}</h2>
            <span className="rounded-full bg-teal-100 px-3 py-0.5 text-sm text-brand-dark">
              {b.category}
            </span>
          </div>
          <p className="text-sm text-slate-500">{b.address}</p>
          <ul className="mt-4 divide-y">
            {b.services.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-slate-500">
                    {s.durationMin} daqiqa · {s.price.toLocaleString()} soʻm
                  </p>
                </div>
                <button
                  onClick={() => book(s.id)}
                  className="rounded-lg bg-brand px-4 py-2 text-white hover:bg-brand-dark"
                >
                  Navbatga yozilish
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
