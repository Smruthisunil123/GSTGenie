"use client";

import { useState, FormEvent } from "react";
import { Invoice, Insight } from "../types/invoice";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onAddInvoice: (invoice: Invoice) => void;
};

interface OCRData {
  total?: string;
  taxableValue?: string;
  supplier?: string;
  gstin?: string;
  date?: string;
  detectedSlabs?: string[]; // ✅
}

interface AgentWorkflow {
  status?: string;
  insights?: Insight[];
}

export default function UploadInvoiceModal({
  isOpen,
  onClose,
  onAddInvoice,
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

      const res = await fetch("/api/flask/agent/vision-upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");

      const json = await res.json();
      const aiData = (json.data?.parsed || {}) as OCRData;
      const workflow = (json.data?.workflow || {}) as AgentWorkflow;

      const totalNum = parseFloat(aiData.total || "0");
      const taxableNum = parseFloat(aiData.taxableValue || "0");
      const gstNum = totalNum > taxableNum ? totalNum - taxableNum : 0;

      onAddInvoice({
        id: `INV-${Date.now()}`,
        date: aiData.date || new Date().toLocaleDateString("en-IN"),
        supplier: aiData.supplier || "Unknown Supplier",
        gstin: aiData.gstin || "-",
        
        gstAmount: `₹${gstNum.toFixed(2)}`,
        totalAmount: `₹${totalNum.toFixed(2)}`,
        
        status: (workflow.status as any) || "Processed",
        insights: workflow.insights || [],
        slabs: aiData.detectedSlabs || [], // ✅ Pass slabs to frontend
      });

      setLoading(false);
      setFile(null);
      onClose();
    } catch (err) {
      console.error(err);
      setLoading(false);
      alert("Backend Error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold mb-4">Upload Invoice</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="file"
            accept=".pdf,image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-blue-50 file:text-blue-700"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || loading}
              className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-50"
            >
              {loading ? "Agentic Analysis..." : "Upload"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}