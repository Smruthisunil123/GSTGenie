export type InsightType = "summary" | "risk" | "action" | "deadline";

export interface Insight {
  type: InsightType;
  title: string;
  description: string;
  priority?: "low" | "medium" | "high";
}

export interface Invoice {
  // ... existing fields ...
  type?: "Sales" | "Purchase"; // ✅ New Field
}

export interface Invoice {
  id: string;
  date: string;
  supplier: string;
  gstin?: string;
  gstAmount: string;
  totalAmount: string;
  
  // ✅ Slabs array
  slabs?: string[]; 

  status: "Processed" | "Pending" | "Error" | "Auto-Approved" | "Action Required" | "Review Needed";
  
  tdsAmount?: string | null;
  tcsAmount?: string | null;
  
  insights: Insight[];
}