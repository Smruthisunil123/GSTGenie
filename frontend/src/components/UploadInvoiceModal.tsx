"use client";

import { useState, FormEvent } from "react";
import { Invoice, Insight } from "../types/invoice";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onAddInvoice: (invoice: Invoice) => void;
  defaultType: "Sales" | "Purchase"; // ✅ 1. Accept the type here
};

interface OCRData {
  total?: string;
  taxableValue?: string;
  supplier?: string;
  gstin?: string;
  date?: string;
  detectedSlabs?: string[];
}

interface AgentWorkflow {
  status?: string;
  insights?: Insight[];
}

export default function UploadInvoiceModal({
  isOpen,
  onClose,
  onAddInvoice,
  defaultType, // ✅ Receive it
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("file", file);
      
      // ✅ 2. Send the type to the backend
      formData.append("type", defaultType); 

      const res = await fetch("/api/flask/agent/vision-upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");

      const json = await res.json();
      
      // Handle response structure safely
      const aiData = (json.data?.parsed || {}) as OCRData;
      const workflow = (json.data?.workflow || {}) as AgentWorkflow;

      // Frontend calculation fallback (if AI doesn't send explicit numbers)
      const totalNum = parseFloat(aiData.total || "0");
      const taxableNum = parseFloat(aiData.taxableValue || "0");
      const gstNum = totalNum > taxableNum ? totalNum - taxableNum : 0;

      // ✅ 3. Construct Invoice with the correct Type
      onAddInvoice({
        id: `INV-${Date.now()}`,
        date: aiData.date || new Date().toLocaleDateString("en-IN"),
        supplier: aiData.supplier || "Unknown Supplier",
        gstin: aiData.gstin || "-",
        
        gstAmount: `₹${gstNum.toFixed(2)}`,
        totalAmount: `₹${totalNum.toFixed(2)}`,
        
        status: (workflow.status as any) || "Processed",
        insights: workflow.insights || [],
        slabs: aiData.detectedSlabs || [],
        
        type: defaultType, // ✅ Critical: Ensure it goes to the right tab
        isInterState: false // Default to false, or allow AI/User to set
      });

      setLoading(false);
      setFile(null);
      onClose();
    } catch (err) {
      console.error(err);
      setLoading(false);
      alert("Backend Error or AI Parsing Failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl animate-in zoom-in-95">
        
        {/* Dynamic Title based on Type */}
        <h2 className="text-lg font-semibold mb-1 text-slate-800">
          Upload {defaultType} Invoice
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Uploading to: <span className="font-bold text-blue-600">{defaultType} Register</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 hover:bg-slate-50 transition-colors">
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || loading}
              className={`px-4 py-2 text-sm text-white rounded shadow-sm disabled:opacity-50 flex items-center gap-2 ${
                defaultType === 'Sales' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'
              }`}
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  Processing...
                </>
              ) : (
                "Start AI Analysis"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}