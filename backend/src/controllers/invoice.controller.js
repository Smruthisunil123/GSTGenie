import { invoicesDB } from "../utils/store.js";

const toFrontendShape = (inv) => {
  const rawTotal = inv.totalAmount || 0;
  const rawGst = inv.gstAmount || 0;

  return {
    id: inv.id.toString(),
    date: inv.date || new Date().toLocaleDateString("en-IN"),
    supplier: inv.supplier || "Unknown Supplier",
    gstin: inv.gstin || "-", 
    
    slabs: inv.slabs || [],

    gstAmount: `₹${parseFloat(rawGst).toFixed(2)}`,
    totalAmount: `₹${parseFloat(rawTotal).toFixed(2)}`,
    status: inv.status || "Processed",
    tdsAmount: null,
    tcsAmount: null,
    insights: inv.insights || [],
  };
};

export const getAllInvoices = (req, res) => {
  const formattedInvoices = invoicesDB.map((inv) => toFrontendShape(inv));
  return res.status(200).json({ invoices: formattedInvoices });
};

export const getInvoiceById = (req, res) => {
  const id = Number(req.params.id);
  const invoice = invoicesDB.find((inv) => inv.id === id);
  if (!invoice) return res.status(404).json({ message: "Invoice not found" });
  return res.status(200).json({ invoice: toFrontendShape(invoice) });
};

export const uploadInvoice = async (req, res) => {
    return res.status(200).json({ message: "Use /api/agent/vision-upload" });
};