"use client";

import { useEffect, useRef, useState } from "react";

type Reminder = {
  id: number;
  title: string;
  status: "pending" | "triggered";
  priority?: string;
  time?: string;
};

export default function ReminderPopup() {
  const [active, setActive] = useState<Reminder | null>(null);
  const shownIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    async function fetchReminders() {
      try {
        const res = await fetch("http://localhost:5000/api/reminderer");
        if (!res.ok) return;

        const reminders: Reminder[] = await res.json();

        const triggered = reminders.filter(
          (r) => r.status === "triggered" && !shownIds.current.has(r.id)
        );

        if (triggered.length > 0) {
          const latest = triggered[triggered.length - 1];
          shownIds.current.add(latest.id);
          setActive(latest);

          setTimeout(() => setActive(null), 6000);
        }
      } catch (err) {
        console.error("Reminder fetch failed", err);
      }
    }

    fetchReminders();
    const interval = setInterval(fetchReminders, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!active) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-red-100 border border-red-400 rounded-xl shadow-lg p-4 max-w-sm">
      <div className="flex gap-3">
        <span className="text-xl">🔔</span>
        <div>
          <p className="text-xs uppercase text-gray-500">GST Reminder</p>
          <p className="font-semibold">{active.title}</p>
        </div>
      </div>
    </div>
  );
}
