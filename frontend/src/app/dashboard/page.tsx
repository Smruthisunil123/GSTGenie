"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/Sidebar";
import { DashboardCard } from "../../components/DashboardCard";
import { InvoiceTable } from "../../components/InvoiceTable";
// Removed FilingActions import
import { Invoice, Insight } from "../../types/invoice"; 

// --- Helper Types (Kept for mapping) ---
type BackendInvoice = {
    id: number | string;
    date: string;
    supplier: string;
    gstin: string;
    gstAmount: string;
    totalAmount: string;
    status: string;
    type: string;
    insights: Insight[];
    tds?: { amount?: number };
    tcs?: { amount?: number };
};

// --- Helpers for Dynamic Deadlines (Kept for cards) ---
const TODAY = new Date();
const NEXT_MONTH = TODAY.getMonth() + 1;
const NEXT_YEAR = TODAY.getFullYear() + (NEXT_MONTH === 0 ? 1 : 0);
const daysUntil = (day: number) => {
    const nextDueDate = new Date(NEXT_YEAR, NEXT_MONTH, day);
    const diffTime = nextDueDate.getTime() - TODAY.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};
// --- End Helpers ---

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
                        gstAmount: inv.gstAmount || "₹0",
                        totalAmount: inv.totalAmount || "₹0",
                        status: inv.status || "Processed",
                        type: (inv.type as "Sales" | "Purchase") || "Purchase", 
                        insights: inv.insights || [],
                        tdsAmount: tdsVal ? `₹${tdsVal}` : undefined,
                        tcsAmount: tcsVal ? `₹${tcsVal}` : undefined,
                        slabs: [], 
                        isInterState: false 
                    };
                });

                setInvoices(formatted);
                
                const itc = formatted
                    .filter(inv => inv.type === "Purchase")
                    .reduce<number>((sum, i) => {
                        const v = parseFloat(i.gstAmount.replace(/[₹,]/g, "") || "0"); 
                        return sum + (isNaN(v) ? 0 : v);
                    }, 0);

                setTotalITC(itc);
            } catch (e) {
                console.error("Dashboard error", e);
            }
        }

        fetchData();
    }, []);

    // Calculate Dynamic Deadlines
    const gstr1Days = daysUntil(11); 
    
    // GSTR-3B Status Check (Assumed Filed for Oct, due Nov 20th)
    const last3BStatus = TODAY.getDate() > 20 ? "Filed" : "Pending";


    return (
        <div className="min-h-screen bg-slate-100 flex">
            <Sidebar />

            <main className="flex-1 py-6 px-8">
                <h1 className="text-2xl font-semibold mb-4 text-slate-800">
                    Welcome! Your AI GST Co-Pilot is active.
                </h1>

                <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <DashboardCard
                        title="Unclaimed ITC Identified"
                        value={`₹${totalITC.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
                        subtitle="Based on Purchase invoices"
                        accent="green"
                    />
                    {/* GSTR-1 Dynamic Alert */}
                    <DashboardCard
                        title="GSTR-1 Due (Nov Sales)"
                        value={`${gstr1Days} Days`}
                        subtitle={`Due Dec 11`}
                        accent={gstr1Days <= 5 ? "red" : "yellow"}
                    />
                    {/* LAST GSTR-3B STATUS */}
                    <DashboardCard
                        title="Last GSTR-3B"
                        value={last3BStatus}
                        subtitle={`Filed for Oct (Due Nov 20)`}
                        accent={last3BStatus === "Filed" ? "blue" : "red"}
                    />
                </section>

                {/* Table Section */}
                <section className="mb-6">
                   <h2 className="text-lg font-bold text-slate-800 mb-4">Recent Invoices & AI Processing</h2>
                   {/* This table now shows the TDS/TCS badges */}
                   <InvoiceTable invoices={invoices.slice(0, 5)} /> 
                </section>

                {/* AGENTIC ACTIONS SECTION REMOVED HERE */}
                {/* UPLOAD BUTTON REMOVED HERE */}
                
            </main>
        </div>
    );
}