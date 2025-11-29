import { invoicesDB } from "../utils/store.js";

// Helper to format data for the UI
const toFrontendShape = (inv) => {
  const rawTotal = inv.totalAmount || 0;
  const rawGst = inv.gstAmount || 0;

  return {
    id: inv.id.toString(),
    date: inv.date || new Date().toLocaleDateString("en-IN"),
    supplier: inv.supplier || "Unknown Supplier",
    gstin: inv.gstin || "-", 
    
    slabs: inv.slabs || [],
    
    // ✅ Ensure the type is sent to frontend (Vital for your Tabs)
    type: inv.type || "Sales", 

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

// ✅ UPDATED UPLOAD LOGIC
export const uploadInvoice = async (req, res) => {
  try {
    // 1. Get the file (already handled by multer middleware)
    const file = req.file;
    
    // 2. ✅ Get the 'type' from the text data sent with the file
    const { type } = req.body; 

    if (!file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    // 3. ✅ Create the Invoice Object 
    // (Adapted for in-memory 'invoicesDB' used in this file)
    const newInvoice = {
      id: Date.now(), // Generate simple ID
      fileName: file.filename,
      filePath: file.path,
      
      // Placeholder data (simulating OCR extraction)
      date: new Date().toISOString(),
      supplier: "Processing...", 
      totalAmount: 0,
      gstAmount: 0,
      
      type: type || 'Sales', // <--- SAVE IT HERE (Sales or Purchase)
      status: 'Processed',
      insights: []
    };

    // Save to the store (Pushing to array instead of .save() for MVP)
    invoicesDB.push(newInvoice);

    res.status(201).json({
      success: true,
      message: "Invoice uploaded successfully",
      invoice: toFrontendShape(newInvoice)
    });

  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};