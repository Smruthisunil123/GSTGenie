"use client";

import { useState, useEffect } from "react";
import Sidebar from "../../components/Sidebar";
import { InvoiceTable } from "../../components/InvoiceTable"; 
import UploadInvoiceModal from "../../components/UploadInvoiceModal";
import Toast from "../../components/Toast";
import { Invoice, Insight } from "../../types/invoice"; 
import InsightsPanel from "../../components/InsightsPanel";

// The shape of data coming from the Backend
type BackendInvoice = {
  id: string;
  date: string;
  supplier: string;
  gstin: string;
  totalAmount: string; 
  gstAmount: string;    
  status: string;
  type: string; // ✅ Added Type
  insights: Insight[];
};

export default function InvoicesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [toastMessage, setToastMessage] = useState("");
  const [showToast, setShowToast] = useState(false);

  // ✅ New State for Toggling Views
  const [activeTab, setActiveTab] = useState<"Sales" | "Purchase">("Sales");

  // -------- Fetch invoices from backend --------
  useEffect(() => {
    async function fetchInvoices() {
      try {
        const res = await fetch("/api/flask/invoices"); 
        
        if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);

        const data = await res.json();

        if (Array.isArray(data.invoices)) {
          const formatted = data.invoices.map((inv: BackendInvoice): Invoice => ({
            id: inv.id,
            date: inv.date,
            supplier: inv.supplier,
            gstin: inv.gstin,
            totalAmount: inv.totalAmount, 
            gstAmount: inv.gstAmount,     
            status: (inv.status as any) || "Processed",
            // ✅ Map the type or default to Sales
            type: (inv.type as "Sales" | "Purchase") || "Sales", 
            insights: inv.insights || [] 
          }));

          setInvoices(formatted);
        } else {
          setInvoices([]);
        }
      } catch (err) {
        console.error("Failed to load invoices:", err);
      }
    }

    fetchInvoices();
  }, []);

  const handleAddInvoice = (inv: Invoice) => {
    setInvoices((prev) => [inv, ...prev]);
    
    const count = inv.insights?.length || 0;
    setToastMessage(`Processed! Found ${count} AI insights.`);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // ✅ Filter Invoices based on Active Tab
  const filteredInvoices = invoices.filter(inv => inv.type === activeTab);
  
  // Get insights only from the filtered view
  const latestInsights = filteredInvoices.length > 0 ? filteredInvoices[0].insights : [];

  return (
    <div className="min-h-screen bg-slate-100 flex">
      <Sidebar />

      <main className="flex-1 py-6 px-8 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-800">Invoices</h1>
            <p className="text-xs text-slate-500 mt-1">
              All invoices processed by your AI co-pilot. Upload to auto-extract GST & ITC.
            </p>
          </div>

          <div className="flex gap-4">
             {/* ✅ View Toggles */}
             <div className="bg-white p-1 rounded-lg border border-slate-300 flex shadow-sm">
                <button 
                  onClick={() => setActiveTab("Sales")}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "Sales" ? "bg-blue-50 text-blue-700 shadow-sm border border-blue-100" : "text-slate-500 hover:bg-slate-50"}`}
                >
                  Sales
                </button>
                <button 
                  onClick={() => setActiveTab("Purchase")}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "Purchase" ? "bg-green-50 text-green-700 shadow-sm border border-green-100" : "text-slate-500 hover:bg-slate-50"}`}
                >
                  Purchase
                </button>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className={`px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm shadow-blue-500/40 transition-colors ${activeTab === 'Sales' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'}`}
            >
              Upload {activeTab} Invoice
            </button>
          </div>
        </div>

        <InsightsPanel insights={latestInsights} />

        {/* ✅ Pass Filtered Invoices */}
        <InvoiceTable invoices={filteredInvoices} />

        <UploadInvoiceModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onAddInvoice={handleAddInvoice}
          // ✅ Pass the active type so the modal knows what we are uploading
          defaultType={activeTab} 
        />

        <Toast
          message={toastMessage}
          show={showToast}
          onClose={() => setShowToast(false)}
        />
      </main>
    </div>
  );
}