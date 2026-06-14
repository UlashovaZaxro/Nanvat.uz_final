"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { getSocket } from "@/lib/socket";

interface Booking {
  id: string;
  queueNumber: number;
  status: string;
  current: number;
  peopleAhead: number;
  service: { name: string; businessId: string; business: { name: string } };
}

export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [live, setLive] = useState<{ current: number; waiting: number } | null>(null);
  const [yourTurn, setYourTurn] = useState(false);
  const [error, setError] = useState("");

  // Initial load
  useEffect(() => {
    if (!token) {
      setError("Iltimos, avval tizimga kiring.");
      return;
    }
    api.getBooking(token, id).then(setBooking).catch((e) => setError(e.message));
  }, [id, token]);

  // Live queue updates via socket.io
  useEffect(() => {
    if (!booking) return;
    const businessId = booking.service.businessId;
    const socket = getSocket();

    socket.emit("join:business", businessId);

    const onUpdate = (data: { current: number; waiting: number; queue: string[] }) => {
      setLive({ current: data.current, waiting: data.waiting });
      // Refresh my position
      if (token) api.getBooking(token, id).then(setBooking).catch(() => {});
    };
    const onYourTurn = (data: { upcomingBookingIds: string[] }) => {
      if (data.upcomingBookingIds?.includes(id)) setYourTurn(true);
    };

    socket.on("queue:update", onUpdate);
    socket.on("queue:your-turn", onYourTurn);

    return () => {
      socket.emit("leave:business", businessId);
      socket.off("queue:update", onUpdate);
      socket.off("queue:your-turn", onYourTurn);
    };
  }, [booking?.service.businessId, id, token]);

  async function cancel() {
    if (!token) return;
    await api.cancelBooking(token, id);
    api.getBooking(token, id).then(setBooking).catch(() => {});
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!booking) return <p>Yuklanmoqda…</p>;

  const current = live?.current ?? booking.current;
  const ahead = Math.max(0, booking.queueNumber - current - 1);

  return (
    <div className="mx-auto max-w-lg space-y-6">
      {yourTurn && (
        <div className="rounded-xl bg-amber-100 p-4 text-amber-800">
          🔔 Navbatingiz yaqinlashdi! Iltimos tayyor boʻling.
        </div>
      )}

      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-slate-500">{booking.service.business.name}</p>
        <h1 className="text-lg font-semibold">{booking.service.name}</h1>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <Stat label="Sizning raqamingiz" value={booking.queueNumber} highlight />
          <Stat label="Hozir xizmatda" value={current} />
        </div>

        <p className="mt-6 text-slate-600">
          Oldindagi mijozlar: <b>{ahead}</b>
        </p>
        <p className="mt-1 text-sm">
          Holat:{" "}
          <span className="rounded-full bg-slate-100 px-3 py-0.5">{booking.status}</span>
        </p>

        {booking.status === "waiting" && (
          <button
            onClick={cancel}
            className="mt-6 rounded-lg border border-red-300 px-4 py-2 text-red-600 hover:bg-red-50"
          >
            Bekor qilish
          </button>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-4 ${highlight ? "bg-brand text-white" : "bg-slate-100"}`}>
      <p className={`text-sm ${highlight ? "text-teal-50" : "text-slate-500"}`}>{label}</p>
      <p className="text-4xl font-bold">{value}</p>
    </div>
  );
}
