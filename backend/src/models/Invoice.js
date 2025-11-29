// Placeholder model for future MongoDB integration (Mongoose example)
// For MVP we use in-memory store. Add this when switching to DB.

export const InvoiceSchema = {
  // ✅ ADDED SECTION: Segregate Sales vs Purchase
  type: {
    type: String,
    enum: ['Sales', 'Purchase'], // Only allow these two values
    default: 'Sales'             // Default to Sales if nothing is sent
  },

  // Existing Fields
  invoiceNumber: { type: String },
  date: { type: String },
  supplier: { type: String },
  supplierGSTIN: { type: String },
  taxableValue: { type: Number },
  gstRate: { type: Number },
  cgst: { type: Number },
  sgst: { type: Number },
  total: { type: Number },
  filePath: { type: String },
  createdAt: { type: Date, default: Date.now }
};