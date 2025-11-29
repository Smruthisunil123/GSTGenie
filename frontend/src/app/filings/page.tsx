"use client";

import { useState, useEffect } from "react";
import Sidebar from "../../components/Sidebar";
import * as XLSX from "xlsx";

// 1. Defined Types
type BackendInvoice = {
  id: string;
  date: string;
  supplier: string;
  gstin: string;
  totalAmount: string;
  gstAmount: string;
  status: string;
  slabs: string[];
  type?: string;
  isInterState?: boolean;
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
  type: "Sales" | "Purchase";
  isInterState: boolean;
  insights: string[];
}

export default function FilingsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  // Renamed tab to 'Data-View' since it now holds both Sales & Purchase
  const [activeMainTab, setActiveMainTab] = useState<"Data-View" | "GSTR-3B">("Data-View");
  
  // Toggle State for the Table (Sales vs Purchase)
  const [viewType, setViewType] = useState<"Sales" | "Purchase">("Sales");

  // Manual Entry Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    date: new Date().toISOString().split('T')[0],
    supplier: "",
    gstin: "",
    taxableValue: "",
    rate: "18%",
    isInterState: false,
    type: "Sales" as "Sales" | "Purchase" // Default type
  });

  // GSTR-3B Form State
  const [gstr3b, setGstr3b] = useState({
    outwardTaxable: 0,
    outwardTax: 0,
    itcTaxable: 0,
    itcTax: 0,
  });

  // ------------------------------------------------------------------
  // 1. Fetch Data
  // ------------------------------------------------------------------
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
            type: (inv.type as "Sales" | "Purchase") || "Sales",
            isInterState: inv.isInterState || false,
            insights: [],
          }));
          setInvoices(formatted);
        }
      } catch (err) {
        console.error("Filings fetch error:", err);
      }
    }
    fetchData();
  }, []);

  // ------------------------------------------------------------------
  // 2. Reactive Calculation (Auto-Calculates 3B when invoices change)
  // ------------------------------------------------------------------
  useEffect(() => {
    if (invoices.length === 0) return;

    const calculateTax = (invoiceList: Invoice[]) => {
      return invoiceList.reduce((acc, curr) => {
        const tax = parseFloat(curr.gstAmount.replace(/[₹,]/g, "") || "0");
        const total = parseFloat(curr.totalAmount.replace(/[₹,]/g, "") || "0");
        return { 
          tax: acc.tax + tax, 
          taxable: acc.taxable + (total - tax) 
        };
      }, { tax: 0, taxable: 0 });
    };

    const salesTotal = calculateTax(invoices.filter(inv => inv.type === "Sales"));
    const purchaseTotal = calculateTax(invoices.filter(inv => inv.type === "Purchase"));

    setGstr3b({
      outwardTaxable: salesTotal.taxable,
      outwardTax: salesTotal.tax,
      itcTaxable: purchaseTotal.taxable,
      itcTax: purchaseTotal.tax
    });

  }, [invoices]);

  // ------------------------------------------------------------------
  // 3. Manual Entry Handler
  // ------------------------------------------------------------------
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const taxable = parseFloat(manualForm.taxableValue) || 0;
    const rateVal = parseFloat(manualForm.rate.replace("%", "")) || 0;
    const taxAmt = (taxable * rateVal) / 100;
    const totalAmt = taxable + taxAmt;

    const newInv: Invoice = {
      id: `MAN-${Math.floor(Math.random() * 10000)}`,
      date: manualForm.date,
      supplier: manualForm.supplier,
      gstin: manualForm.gstin,
      totalAmount: totalAmt.toFixed(2),
      gstAmount: taxAmt.toFixed(2),
      status: "Manual",
      slabs: [manualForm.rate],
      type: manualForm.type,
      isInterState: manualForm.isInterState,
      insights: []
    };

    setInvoices(prev => [newInv, ...prev]);
    setIsModalOpen(false);
    
    // Reset Form
    setManualForm({
      date: new Date().toISOString().split('T')[0],
      supplier: "",
      gstin: "",
      taxableValue: "",
      rate: "18%",
      isInterState: false,
      type: "Sales"
    });
  };

  // ------------------------------------------------------------------
  // 4. Filtering Logic for Table
  // ------------------------------------------------------------------
  const tabs = ["All", "5%", "12%", "18%", "28%"];
  const [activeSlabTab, setActiveSlabTab] = useState("All");
  
  // Filter by View Type (Sales vs Purchase) AND Slab Tab
  const currentViewInvoices = invoices.filter(inv => inv.type === viewType);
  
  const filteredInvoices = currentViewInvoices.filter((inv) => {
    if (activeSlabTab === "All") return true;
    return inv.slabs?.some((slab) => slab.includes(activeSlabTab));
  });

  // ------------------------------------------------------------------
  // 5. Handlers
  // ------------------------------------------------------------------
  const handle3bChange = (field: string, value: string) => {
    setGstr3b(prev => ({ ...prev, [field]: parseFloat(value) || 0 }));
  };
  const netTaxPayable = (gstr3b.outwardTax - gstr3b.itcTax).toFixed(2);

  const handleDownloadExcel = () => {
    const workbook = XLSX.utils.book_new();
    tabs.forEach((tabName) => {
      // Export only the currently viewed type (Sales or Purchase)
      const sheetData = currentViewInvoices.filter((inv) => {
        if (tabName === "All") return true;
        return inv.slabs?.some((slab) => slab.includes(tabName));
      });

      if (sheetData.length === 0) return;

      const excelRows = sheetData.map(inv => {
        const total = parseFloat(inv.totalAmount.replace(/[₹,]/g, ""));
        const tax = parseFloat(inv.gstAmount.replace(/[₹,]/g, ""));
        return {
          "Invoice ID": inv.id, "Date": inv.date, "Party": inv.supplier,
          "GSTIN": inv.gstin, "Tax Slabs": inv.slabs?.join(", "),
          "Type": inv.isInterState ? "Inter-State" : "Intra-State",
          "Taxable Value": total - tax, "Tax Amount": tax, "Total Amount": total
        };
      });
      const worksheet = XLSX.utils.json_to_sheet(excelRows);
      XLSX.utils.book_append_sheet(workbook, worksheet, `${viewType}_${tabName}`);
    });
    XLSX.writeFile(workbook, `${viewType}_Data.xlsx`);
  };

  const handleDownload3BSummary = () => {
    // ... (Keep your existing summary logic here)
    alert("Downloading Summary..."); 
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />

      <main className="flex-1 py-8 px-8 space-y-6 relative">
        
        {/* Header Area */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">GST Filing Center</h1>
            <p className="text-sm text-slate-500 mt-1">Manage Sales (GSTR-1) and Input Tax Credit (GSTR-3B)</p>
          </div>
          
          {/* Main Tabs Toggle */}
          <div className="bg-white p-1 rounded-lg border border-slate-200 flex shadow-sm">
            <button 
              onClick={() => setActiveMainTab("Data-View")}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${activeMainTab === "Data-View" ? "bg-white text-blue-700 shadow-sm border border-slate-200" : "text-slate-500 hover:bg-slate-50"}`}
            >
              Invoices Data
            </button>
            <button 
              onClick={() => setActiveMainTab("GSTR-3B")}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${activeMainTab === "GSTR-3B" ? "bg-white text-blue-700 shadow-sm border border-slate-200" : "text-slate-500 hover:bg-slate-50"}`}
            >
              GSTR-3B (Returns)
            </button>
          </div>
        </div>

        {/* ================= DATA VIEW (Combined Sales & Purchase) ================= */}
        {activeMainTab === "Data-View" && (
          <div className="bg-white border border-slate-300 rounded-lg shadow-sm overflow-hidden flex flex-col h-[600px] animate-in fade-in">
            
            {/* Toolbar: Toggle View + Tabs + Add Button */}
            <div className="flex justify-between items-center bg-slate-100 border-b border-slate-300 pr-4">
              <div className="flex items-center">
                
                {/* 1. SALES vs PURCHASE TOGGLE */}
                <div className="flex mx-4 bg-slate-200 rounded p-1">
                    <button onClick={() => setViewType("Sales")} className={`px-4 py-1.5 rounded text-xs font-bold transition ${viewType === 'Sales' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>Sales (GSTR-1)</button>
                    <button onClick={() => setViewType("Purchase")} className={`px-4 py-1.5 rounded text-xs font-bold transition ${viewType === 'Purchase' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>Purchase (ITC)</button>
                </div>
                
                {/* 2. SLAB TABS */}
                <div className="flex border-l border-slate-300">
                    {tabs.map((tab) => (
                    <button key={tab} onClick={() => setActiveSlabTab(tab)} className={`px-4 py-3 text-sm font-medium border-r border-slate-300 ${activeSlabTab === tab ? "bg-white text-green-700 border-b-2 border-b-green-600" : "text-slate-600 hover:bg-slate-200"}`}>{tab === "All" ? "Summary" : `${tab}`}</button>
                    ))}
                </div>
              </div>

              {/* 3. ADD BUTTON */}
              <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700 transition shadow-sm flex items-center gap-2"><span>➕</span> Add Invoice</button>
            </div>
            
            <div className="overflow-auto flex-1">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-semibold sticky top-0 z-10">
                  <tr>
                    <th className="border px-4 py-2">Date</th>
                    <th className="border px-4 py-2">{viewType === "Sales" ? "Customer" : "Supplier"}</th>
                    <th className="border px-4 py-2">GSTIN</th>
                    <th className="border px-4 py-2 text-center">Place of Supply</th>
                    <th className="border px-4 py-2 text-right">Tax Split</th>
                    <th className="border px-4 py-2 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-400">No {viewType} records found.</td></tr>
                  ) : filteredInvoices.map((inv) => {
                     const taxAmt = parseFloat(inv.gstAmount.replace(/[₹,]/g, "") || "0");
                     const isInter = inv.isInterState;
                     return (
                      <tr key={inv.id} className={`hover:bg-blue-50 ${inv.status === 'Manual' ? 'bg-yellow-50' : ''}`}>
                        <td className="border px-4 py-1">{inv.date}</td>
                        <td className="border px-4 py-1 font-medium">{inv.supplier} {inv.status === 'Manual' && <span className="text-[10px] bg-yellow-200 text-yellow-800 px-1 rounded">MAN</span>}</td>
                        <td className="border px-4 py-1 font-mono text-xs">{inv.gstin}</td>
                        <td className="border px-4 py-1 text-center">
                          <span className={`px-2 py-0.5 rounded text-xs ${isInter ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                            {isInter ? 'Inter-State' : 'Intra-State'}
                          </span>
                        </td>
                        <td className="border px-4 py-1 text-right text-xs text-slate-500">
                          {isInter ? (
                            <span>IGST: ₹{taxAmt.toFixed(2)}</span>
                          ) : (
                            <span>CGST: ₹{(taxAmt/2).toFixed(2)} <br/> SGST: ₹{(taxAmt/2).toFixed(2)}</span>
                          )}
                        </td>
                        <td className="border px-4 py-1 text-right font-bold">{inv.totalAmount}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
               <p className="text-sm text-slate-500">Total {viewType} Records: {filteredInvoices.length}</p>
               <button onClick={handleDownloadExcel} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm flex items-center gap-2 shadow-sm">
                 <span>📊</span> Download Excel
               </button>
            </div>
          </div>
        )}

        {/* ================= GSTR-3B VIEW ================= */}
        {activeMainTab === "GSTR-3B" && (
          <div className="space-y-6 animate-in fade-in">
            {/* AI Agent Notice */}
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg flex gap-3 items-start">
              <span className="text-xl">🤖</span>
              <div>
                <h3 className="font-bold text-blue-800">Agentic Auto-Fill Active</h3>
                <p className="text-sm text-blue-600">
                  Analyzed {invoices.length} total invoices. <br/>
                  <strong>Outward Supplies</strong> calculated from {invoices.filter(i=>i.type === 'Sales').length} Sales records. <br/>
                  <strong>Eligible ITC</strong> calculated from {invoices.filter(i=>i.type === 'Purchase').length} Purchase records.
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
                  {/* Row 1: Outward Supplies */}
                  <tr className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">3.1 Tax on Outward Supplies</p>
                      <p className="text-xs text-slate-500">Auto-calculated from Sales</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input type="number" value={gstr3b.outwardTaxable.toFixed(2)} readOnly className="w-32 text-right p-1 border rounded bg-slate-100 text-slate-600 cursor-not-allowed"/>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input type="number" value={gstr3b.outwardTax.toFixed(2)} readOnly className="w-32 text-right p-1 border rounded bg-slate-100 text-slate-600 font-bold cursor-not-allowed"/>
                    </td>
                  </tr>

                  {/* Row 2: ITC */}
                  <tr className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">4. Eligible ITC</p>
                      <p className="text-xs text-green-600">Auto-calculated from Purchases</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input type="number" value={gstr3b.itcTaxable.toFixed(2)} readOnly className="w-32 text-right p-1 border rounded bg-slate-100 text-slate-600"/>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input type="number" value={gstr3b.itcTax.toFixed(2)} readOnly className="w-32 text-right p-1 border rounded bg-slate-100 text-green-600 font-bold"/>
                    </td>
                  </tr>

                  {/* Row 3: Net Payable */}
                  <tr className="bg-slate-50 border-t border-slate-200">
                    <td className="px-6 py-4 font-bold text-slate-800">Net Tax Payable (Cash Ledger)</td>
                    <td className="px-6 py-4 text-right text-slate-400">-</td>
                    <td className={`px-6 py-4 text-right font-bold text-lg ${parseFloat(netTaxPayable) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      ₹{parseFloat(netTaxPayable).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-4 pt-4 border-t border-slate-200">
              <button onClick={handleDownload3BSummary} className="px-6 py-2 border border-slate-300 rounded-lg text-slate-700 bg-white hover:bg-slate-50 font-medium">Download Summary</button>
              <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-lg shadow-blue-500/30 flex items-center gap-2"><span>🚀</span> File GSTR-3B Now</button>
            </div>
          </div>
        )}

        {/* ================= MODAL FOR MANUAL ENTRY ================= */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
            <div className="bg-white rounded-lg shadow-xl w-96 p-6 animate-in zoom-in-95 duration-200">
              <h2 className="text-xl font-bold text-slate-800 mb-4">Add Manual Invoice</h2>
              
              <form onSubmit={handleManualSubmit} className="space-y-4">
                
                {/* 1. TYPE SELECTOR (Buttons) */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                    <button type="button" onClick={() => setManualForm({...manualForm, type: "Sales"})} className={`py-2 rounded border text-sm font-semibold ${manualForm.type === 'Sales' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'border-slate-200 text-slate-500'}`}>
                        Sales (Outward)
                    </button>
                    <button type="button" onClick={() => setManualForm({...manualForm, type: "Purchase"})} className={`py-2 rounded border text-sm font-semibold ${manualForm.type === 'Purchase' ? 'bg-green-100 border-green-500 text-green-700' : 'border-slate-200 text-slate-500'}`}>
                        Purchase (ITC)
                    </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
                  <input required type="date" value={manualForm.date} onChange={e => setManualForm({...manualForm, date: e.target.value})} className="w-full border p-2 rounded text-sm"/>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{manualForm.type === "Sales" ? "Customer Name" : "Supplier Name"}</label>
                  <input required type="text" placeholder="Name" value={manualForm.supplier} onChange={e => setManualForm({...manualForm, supplier: e.target.value})} className="w-full border p-2 rounded text-sm"/>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">GSTIN</label>
                  <input required type="text" placeholder="27ABCDE1234F1Z5" value={manualForm.gstin} onChange={e => setManualForm({...manualForm, gstin: e.target.value})} className="w-full border p-2 rounded text-sm font-mono"/>
                </div>
                
                {/* Location Toggle */}
                <div className="flex items-center gap-2 p-2 bg-slate-50 border rounded">
                  <input type="checkbox" id="interState" checked={manualForm.isInterState} onChange={e => setManualForm({...manualForm, isInterState: e.target.checked})} className="w-4 h-4 text-blue-600 rounded"/>
                  <label htmlFor="interState" className="text-sm text-slate-700 cursor-pointer select-none">Inter-State Supply? <span className="text-xs text-slate-400">(Different State)</span></label>
                </div>

                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Taxable Value (₹)</label>
                    <input required type="number" placeholder="0.00" value={manualForm.taxableValue} onChange={e => setManualForm({...manualForm, taxableValue: e.target.value})} className="w-full border p-2 rounded text-sm"/>
                  </div>
                  <div className="w-24">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Rate</label>
                    <select value={manualForm.rate} onChange={e => setManualForm({...manualForm, rate: e.target.value})} className="w-full border p-2 rounded text-sm">
                      {["5%", "12%", "18%", "28%"].map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t mt-4">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded">Cancel</button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 shadow-sm">Save Invoice</button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}