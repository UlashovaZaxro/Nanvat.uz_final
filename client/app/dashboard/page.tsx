"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, gql } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { getSocket } from "@/lib/socket";

interface Business { id: string; name: string; services: any[]; }
interface QueueState {
  businessId: string;
  current: number;
  waiting: number;
  bookings: { id: string; queueNumber: number; status: string; user: { name: string } }[];
}

export default function DashboardPage() {
  const { token, user } = useAuth();
  const [businessId, setBusinessId] = useState<string>("");
  const [queue, setQueue] = useState<QueueState | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);

  // Pick the first business (demo). A real app would scope to the owner.
  const { data: businesses } = useQuery<Business[]>({
    queryKey: ["businesses"],
    queryFn: api.listBusinesses,
  });

  useEffect(() => {
    if (businesses && businesses.length && !businessId) {
      setBusinessId(businesses[0].id);
    }
  }, [businesses, businessId]);

  // Load queue + subscribe to live updates
  useEffect(() => {
    if (!businessId) return;
    const load = () => api.getQueue(businessId).then(setQueue).catch(() => {});
    load();

    const socket = getSocket();
    socket.emit("join:business", businessId);
    const onUpdate = () => load();
    socket.on("queue:update", onUpdate);

    return () => {
      socket.emit("leave:business", businessId);
      socket.off("queue:update", onUpdate);
    };
  }, [businessId]);

  // Analytics from Server 2 via GraphQL
  useEffect(() => {
    if (!businessId) return;
    gql(
      `query($b: String!){ analytics(businessId: $b){ totalClients avgWaitMin date } }`,
      { b: businessId }
    )
      .then((d) => setAnalytics(d.analytics))
      .catch(() => setAnalytics(null));
  }, [businessId, queue?.current]);

  async function nextClient() {
    if (!token || !businessId) return;
    await api.nextClient(token, businessId);
    api.getQueue(businessId).then(setQueue).catch(() => {});
  }

  if (!token) return <p className="text-red-600">Iltimos, biznes hisobi bilan kiring.</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-dark">Biznes paneli</h1>
        {businesses && (
          <select
            className="rounded-lg border px-3 py-2"
            value={businessId}
            onChange={(e) => setBusinessId(e.target.value)}
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Queue control */}
        <div className="md:col-span-2 rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Hozir xizmatda</p>
              <p className="text-4xl font-bold text-brand">{queue?.current ?? 0}</p>
            </div>
            <button
              onClick={nextClient}
              className="rounded-lg bg-brand px-6 py-3 text-white hover:bg-brand-dark"
            >
              Keyingi mijoz →
            </button>
          </div>

          <h3 className="mt-6 font-semibold">Navbat ({queue?.waiting ?? 0} kutmoqda)</h3>
          <ul className="mt-2 divide-y">
            {queue?.bookings?.length ? (
              queue.bookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2">
                  <span className="font-mono text-lg">#{b.queueNumber}</span>
                  <span>{b.user?.name}</span>
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-sm">{b.status}</span>
                </li>
              ))
            ) : (
              <li className="py-3 text-slate-400">Navbat boʻsh</li>
            )}
          </ul>
        </div>

        {/* Analytics from GraphQL */}
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="font-semibold text-brand-dark">Analitika</h3>
          <p className="mt-1 text-xs text-slate-400">Server 2 · GraphQL</p>
          {analytics ? (
            <dl className="mt-4 space-y-3">
              <Metric label="Bugungi mijozlar" value={analytics.totalClients} />
              <Metric label="Oʻrtacha kutish (daq)" value={analytics.avgWaitMin} />
              <Metric label="Sana" value={analytics.date} />
            </dl>
          ) : (
            <p className="mt-4 text-sm text-slate-400">Hali maʼlumot yoʻq</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}
