"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/Sidebar";
import { DashboardCard } from "../../components/DashboardCard";
import { InvoiceTable } from "../../components/InvoiceTable";
import { FilingActions } from "../../components/FilingActions";
import ReminderPopup from "../../components/ReminderPopup";
import { Invoice, Insight } from "../../types/invoice";

type BackendInvoice = {
  id: number | string;
  date: string;
  supplier: string;
  gstin: string;
  totalAmount: string;
  gstAmount: string;
  status: string;
  insights: Insight[];
  ocrData?: { date?: string; supplier?: string };
  gst?: { amount?: number };
  tds?: { amount?: number };
  tcs?: { amount?: number };
};

export default function DashboardPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [totalITC, setTotalITC] = useState<number>(0);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/flask/invoices");
        const data = await res.json();

        if (!Array.isArray(data.invoices)) return;

        const formatted: Invoice[] = data.invoices.map((inv: BackendInvoice) => {
          const tdsVal = inv.tds?.amount || 0;
          const tcsVal = inv.tcs?.amount || 0;

          return {
            id: inv.id.toString(),
            date: inv.date,
            supplier: inv.supplier,
            gstin: inv.gstin || "-",
            gstAmount: inv.gstAmount || "₹0",
            totalAmount: inv.totalAmount || "₹0",
            status: inv.status || "Processed",
            insights: inv.insights || [],
            tdsAmount: tdsVal ? `₹${tdsVal}` : undefined,
            tcsAmount: tcsVal ? `₹${tcsVal}` : undefined,
          };
        });

        setInvoices(formatted);

        const itc = formatted.reduce<number>((sum, i) => {
          const v = parseFloat(i.gstAmount.replace(/[₹,]/g, ""));
          return sum + (isNaN(v) ? 0 : v);
        }, 0);

        setTotalITC(itc);
      } catch (e) {
        console.error("Dashboard error", e);
      }
    }

    fetchData();
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 flex">
      <Sidebar />

      <main className="flex-1 py-6 px-8">
        <h1 className="text-2xl font-semibold mb-4">
          Welcome! Your AI GST Co-Pilot is active.
        </h1>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <DashboardCard
            title="Unclaimed ITC Identified"
            value={`₹${totalITC.toLocaleString("en-IN")}`}
            subtitle="Based on invoices"
            accent="green"
          />
          <DashboardCard
            title="GSTR-1 Due"
            value="5 Days"
            subtitle="Due soon"
            accent="red"
          />
          <DashboardCard
            title="Last GSTR-3B"
            value="Filed"
            subtitle="Aug 20"
            accent="blue"
          />
        </section>

        <InvoiceTable invoices={invoices.slice(0, 5)} />
        <FilingActions />
      </main>

      {/* 🔔 Reminder Popup */}
      <ReminderPopup />
    </div>
  );
}
