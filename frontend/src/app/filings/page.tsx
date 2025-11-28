"use client";

import { useState, useEffect } from "react";
import Sidebar from "../../components/Sidebar";
import * as XLSX from "xlsx";

// Updated types to include 'type' (Sales/Purchase)
type BackendInvoice = {
  id: string;
  date: string;
  supplier: string;
  gstin: string;
  totalAmount: string;
  gstAmount: string;
  status: string;
  slabs: string[];
  type?: string; // Added field
};

export interface Invoice {
  id: string;
  date: string;
  supplier: string;
  gstin: string;
  totalAmount: string;
  gstAmount: string;
  status: string;
  slabs: string[];
  type: "Sales" | "Purchase"; // Added field
  insights: string[];
}

export default function FilingsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [activeMainTab, setActiveMainTab] = useState<"GSTR-1" | "GSTR-3B">("GSTR-1");

  // GSTR-3B Form State
  const [gstr3b, setGstr3b] = useState({
    outwardTaxable: 0,
    outwardTax: 0,
    itcTaxable: 0,
    itcTax: 0,
  });

  // 1. Fetch Data & Calculate Logic
  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/flask/invoices");
        const data = await res.json();

        if (Array.isArray(data.invoices)) {
          const formatted: Invoice[] = data.invoices.map((inv: BackendInvoice): Invoice => ({
            id: inv.id,
            date: inv.date || "N/A",
            supplier: inv.supplier || "Unknown",
            gstin: inv.gstin || "-",
            totalAmount: inv.totalAmount,
            gstAmount: inv.gstAmount,
            status: (inv.status as any) || "Processed",
            slabs: inv.slabs || [],
            type: (inv.type as "Sales" | "Purchase") || "Sales", // Default to Sales if missing
            insights: [],
          }));
          setInvoices(formatted);

          // --- Updated Agentic Calc for 3B ---
          
          // Calculate Sales Tax (Outward)
          const salesTotal = formatted
            .filter(inv => inv.type === "Sales")
            .reduce((acc, curr) => {
              const tax = parseFloat(curr.gstAmount.replace(/[₹,]/g, "") || "0");
              const total = parseFloat(curr.totalAmount.replace(/[₹,]/g, "") || "0");
              return { 
                tax: acc.tax + tax, 
                taxable: acc.taxable + (total - tax) 
              };
            }, { tax: 0, taxable: 0 });

          // Calculate Purchase Tax (ITC)
          const purchaseTotal = formatted
            .filter(inv => inv.type === "Purchase")
            .reduce((acc, curr) => {
              const tax = parseFloat(curr.gstAmount.replace(/[₹,]/g, "") || "0");
              const total = parseFloat(curr.totalAmount.replace(/[₹,]/g, "") || "0");
              return { 
                tax: acc.tax + tax, 
                taxable: acc.taxable + (total - tax) 
              };
            }, { tax: 0, taxable: 0 });

          // Set State with Auto-filled values for both Outward and ITC
          setGstr3b({
            outwardTaxable: salesTotal.taxable,
            outwardTax: salesTotal.tax,
            itcTaxable: purchaseTotal.taxable, // ✅ NOW AUTO-FILLED!
            itcTax: purchaseTotal.tax      // ✅ NOW AUTO-FILLED!
          });
        }
      } catch (err) {
        console.error("Filings fetch error:", err);
      }
    }
    fetchData();
  }, []);

  // --- GSTR-1 Logic ---
  const tabs = ["All", "5%", "12%", "18%", "28%"];
  const [activeSlabTab, setActiveSlabTab] = useState("All");
  
  // Only show Sales invoices in GSTR-1 table
  const salesInvoices = invoices.filter(inv => inv.type === "Sales");
  
  const filteredInvoices = salesInvoices.filter((inv) => {
    if (activeSlabTab === "All") return true;
    return inv.slabs?.some((slab) => slab.includes(activeSlabTab));
  });

  // --- GSTR-3B Handlers ---
  const handle3bChange = (field: string, value: string) => {
    setGstr3b(prev => ({ ...prev, [field]: parseFloat(value) || 0 }));
  };
  const netTaxPayable = (gstr3b.outwardTax - gstr3b.itcTax).toFixed(2);

  // --- GSTR-1 Excel Download ---
  const handleDownloadExcel = () => {
    const workbook = XLSX.utils.book_new();

    tabs.forEach((tabName) => {
      // Use salesInvoices here to ensure only Sales are downloaded for GSTR-1
      const sheetData = salesInvoices.filter((inv) => {
        if (tabName === "All") return true;
        return inv.slabs?.some((slab) => slab.includes(tabName));
      });

      if (sheetData.length === 0) return;

      const excelRows = sheetData.map(inv => {
        const total = parseFloat(inv.totalAmount.replace(/[₹,]/g, ""));
        const tax = parseFloat(inv.gstAmount.replace(/[₹,]/g, ""));
        return {
          "Invoice ID": inv.id,
          "Date": inv.date,
          "Supplier Name": inv.supplier,
          "GSTIN": inv.gstin,
          "Tax Slabs": inv.slabs?.join(", "),
          "Taxable Value": total - tax,
          "Tax Amount": tax,
          "Total Amount": total
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(excelRows);
      XLSX.utils.book_append_sheet(workbook, worksheet, tabName);
    });

    XLSX.writeFile(workbook, "GSTR1_Filing_Data.xlsx");
  };

  // ✅ NEW: Professional GSTR-3B Summary Excel Download matching real format
  const handleDownload3BSummary = () => {
    // 1. Define the data structure to match the real GSTR-3B format
    const summaryData = [
      {
        "Nature of Supplies": "3.1 Details of Outward Supplies and inward supplies liable to reverse charge",
        "Total Taxable Value": "",
        "Integrated Tax": "", 
        "Central Tax": "",
        "State/UT Tax": "",
        "Cess": ""
      },
      {
        "Nature of Supplies": "(a) Outward taxable supplies (other than zero rated, nil rated and exempted)",
        "Total Taxable Value": gstr3b.outwardTaxable,
        "Integrated Tax": gstr3b.outwardTax,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(b) Outward taxable supplies (zero rated)",
        "Total Taxable Value": 0,
        "Integrated Tax": 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(c) Other outward supplies (Nil rated, exempted)",
        "Total Taxable Value": 0,
        "Integrated Tax": 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(d) Inward supplies (liable to reverse charge)",
        "Total Taxable Value": 0,
        "Integrated Tax": 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(e) Non-GST outward supplies",
        "Total Taxable Value": 0,
        "Integrated Tax": 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {}, // Empty row for spacing
      {
        "Nature of Supplies": "4. Eligible ITC",
        "Total Taxable Value": "",
        "Integrated Tax": "",
        "Central Tax": "",
        "State/UT Tax": "",
        "Cess": ""
      },
      {
        "Nature of Supplies": "(A) ITC Available (whether in full or part)",
        "Total Taxable Value": "",
        "Integrated Tax": gstr3b.itcTax,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(B) ITC Reversed",
        "Total Taxable Value": "",
        "Integrated Tax": 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {
        "Nature of Supplies": "(C) Net ITC Available (A) - (B)",
        "Total Taxable Value": "",
        "Integrated Tax": gstr3b.itcTax,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      },
      {}, // Empty row
      {
        "Nature of Supplies": "6.1 Payment of Tax",
        "Total Taxable Value": "",
        "Integrated Tax": parseFloat(netTaxPayable) > 0 ? parseFloat(netTaxPayable) : 0,
        "Central Tax": 0,
        "State/UT Tax": 0,
        "Cess": 0
      }
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(summaryData);
    
    // Auto-width for columns to make it readable
    const wscols = [
      {wch: 70}, // Nature of Supplies
      {wch: 20}, // Taxable Value
      {wch: 20}, // Integrated Tax
      {wch: 20}, // Central Tax
      {wch: 20}, // State/UT Tax
      {wch: 15}  // Cess
    ];
    worksheet['!cols'] = wscols;

    XLSX.utils.book_append_sheet(workbook, worksheet, "GSTR-3B Summary");
    XLSX.writeFile(workbook, "GSTR3B_Official_Summary.xlsx");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />

      <main className="flex-1 py-8 px-8 space-y-6">
        
        {/* Header Area */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">GST Filing Center</h1>
            <p className="text-sm text-slate-500 mt-1">Manage your GSTR-1 (Sales) and GSTR-3B (Returns)</p>
          </div>
          
          {/* Main Tabs Toggle */}
          <div className="bg-white p-1 rounded-lg border border-slate-200 flex shadow-sm">
            <button 
              onClick={() => setActiveMainTab("GSTR-1")}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${activeMainTab === "GSTR-1" ? "bg-white text-blue-700 shadow-sm border border-slate-200" : "text-slate-500 hover:bg-slate-50"}`}
            >
              GSTR-1<br/><span className="text-[10px] font-normal">(Sales)</span>
            </button>
            <button 
              onClick={() => setActiveMainTab("GSTR-3B")}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${activeMainTab === "GSTR-3B" ? "bg-white text-blue-700 shadow-sm border border-slate-200" : "text-slate-500 hover:bg-slate-50"}`}
            >
              GSTR-3B<br/><span className="text-[10px] font-normal">(Returns)</span>
            </button>
          </div>
        </div>

        {/* ================= GSTR-1 VIEW (Detailed Table Kept Intact) ================= */}
        {activeMainTab === "GSTR-1" && (
          <div className="bg-white border border-slate-300 rounded-lg shadow-sm overflow-hidden flex flex-col h-[600px] animate-in fade-in">
            <div className="flex bg-slate-100 border-b border-slate-300">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveSlabTab(tab)}
                  className={`px-6 py-3 text-sm font-medium border-r border-slate-300 ${
                    activeSlabTab === tab ? "bg-white text-green-700 border-b-2 border-b-green-600" : "text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab === "All" ? "Summary Sheet" : `Sheet: ${tab}`}
                </button>
              ))}
            </div>
            
            <div className="overflow-auto flex-1">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-semibold sticky top-0 z-10">
                  <tr>
                    <th className="border px-4 py-2">Date</th>
                    <th className="border px-4 py-2">Party Name</th>
                    <th className="border px-4 py-2">GSTIN</th>
                    <th className="border px-4 py-2 text-center">Rate</th>
                    <th className="border px-4 py-2 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-blue-50">
                      <td className="border px-4 py-1">{inv.date}</td>
                      <td className="border px-4 py-1 font-medium">{inv.supplier}</td>
                      <td className="border px-4 py-1 font-mono text-xs">{inv.gstin}</td>
                      <td className="border px-4 py-1 text-center">
                        {inv.slabs?.map(s => <span key={s} className="bg-slate-200 px-1 rounded mx-1">{s}</span>)}
                      </td>
                      <td className="border px-4 py-1 text-right font-bold">{inv.totalAmount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
               <p className="text-sm text-slate-500">Total Sales Records: {filteredInvoices.length}</p>
               
               <button 
                 onClick={handleDownloadExcel}
                 className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm flex items-center gap-2 shadow-sm"
               >
                 <span>📊</span> Download Excel
               </button>
            </div>
          </div>
        )}

        {/* ================= GSTR-3B VIEW (Updated Button & Logic) ================= */}
        {activeMainTab === "GSTR-3B" && (
          <div className="space-y-6 animate-in fade-in">
            {/* AI Agent Notice */}
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg flex gap-3 items-start">
              <span className="text-xl">🤖</span>
              <div>
                <h3 className="font-bold text-blue-800">Agentic Auto-Fill Active</h3>
                <p className="text-sm text-blue-600">
                  We have analyzed your {invoices.length} invoices. 
                  <strong> Outward Supplies</strong> are calculated from Sales, and 
                  <strong> ITC</strong> is calculated from Purchase invoices automatically.
                </p>
              </div>
            </div>

            {/* 3B Form Table */}
            <div className="bg-white border border-slate-300 rounded-lg shadow-sm overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-bold">
                  <tr>
                    <th className="px-6 py-3 w-1/2">Details</th>
                    <th className="px-6 py-3 text-right">Taxable Value (₹)</th>
                    <th className="px-6 py-3 text-right">Total Tax (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* Row 1: Outward Supplies (Auto-Filled) */}
                  <tr className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">3.1 Tax on Outward Supplies</p>
                      <p className="text-xs text-slate-500">Auto-calculated from Sales Data</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input 
                        type="number" 
                        value={gstr3b.outwardTaxable}
                        onChange={(e) => handle3bChange('outwardTaxable', e.target.value)}
                        className="w-32 text-right p-1 border rounded bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input 
                        type="number" 
                        value={gstr3b.outwardTax}
                        onChange={(e) => handle3bChange('outwardTax', e.target.value)}
                        className="w-32 text-right p-1 border rounded bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-bold"
                      />
                    </td>
                  </tr>

                  {/* Row 2: ITC (Now Auto-Filled) */}
                  <tr className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">4. Eligible ITC</p>
                      <p className="text-xs text-green-600">Auto-calculated from Purchase Data</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input 
                        type="number" 
                        value={gstr3b.itcTaxable}
                        onChange={(e) => handle3bChange('itcTaxable', e.target.value)}
                        className="w-32 text-right p-1 border rounded focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input 
                        type="number" 
                        value={gstr3b.itcTax}
                        onChange={(e) => handle3bChange('itcTax', e.target.value)}
                        className="w-32 text-right p-1 border rounded focus:ring-2 focus:ring-blue-500 outline-none text-green-600 font-bold"
                      />
                    </td>
                  </tr>

                  {/* Row 3: Net Payable */}
                  <tr className="bg-slate-50 border-t border-slate-200">
                    <td className="px-6 py-4 font-bold text-slate-800">
                      Net Tax Payable (Cash Ledger)
                    </td>
                    <td className="px-6 py-4 text-right text-slate-400">-</td>
                    <td className={`px-6 py-4 text-right font-bold text-lg ${parseFloat(netTaxPayable) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      ₹{parseFloat(netTaxPayable).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-4 pt-4 border-t border-slate-200">
              <button 
                onClick={handleDownload3BSummary}
                className="px-6 py-2 border border-slate-300 rounded-lg text-slate-700 bg-white hover:bg-slate-50 font-medium"
              >
                Download Summary
              </button>
              <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-lg shadow-blue-500/30 flex items-center gap-2">
                <span>🚀</span> File GSTR-3B Now
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}