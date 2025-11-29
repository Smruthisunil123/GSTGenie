import { extractWithVision } from "../services/vision_ocr.service.js";
import { runAgentWorkflow } from "../services/workflow.service.js";
import { invoicesDB } from "../utils/store.js";
import ReminderService from "../reminder/reminder.service.js";

export const visionUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // ✅ 1. Capture the 'type' (Sales/Purchase) sent from the Frontend Modal
    const { type } = req.body;

    const filePath = req.file.path;
    console.log("🚀 Agent: Processing file...", filePath);

    // 2. OCR Extraction
    const { parsed } = await extractWithVision(filePath);

    // 3. Agent Decision Workflow
    const agentResult = runAgentWorkflow(parsed);

    // ✅ CREATE REMINDER (Logic retained)
    if (agentResult.status === "Action Required") {
      const reminderTime = new Date(Date.now() + 60 * 1000); // 1 minute later

      const reminder = ReminderService.createReminder({
        title: `GST action required for invoice from ${
          parsed.supplier || "Unknown Supplier"
        }`,
        time: reminderTime,
        priority: "high",
      });

      console.log("✅ Reminder created:", reminder);
    }

    // 4. GST Calculation (Fallback if specific tax amount not returned)
    const gstAmount =
      parsed.total && parsed.taxableValue
        ? (parsed.total - parsed.taxableValue).toFixed(2)
        : 0;

    // 5. Construct & Save Invoice
    const newInvoice = {
      id: Date.now(),
      filePath,
      date: parsed.date || new Date().toLocaleDateString("en-IN"),
      supplier: parsed.supplier || "Unknown Supplier",
      gstin: parsed.gstin || "-",
      totalAmount: parsed.total || 0,
      gstAmount,
      slabs: parsed.detectedSlabs || [],
      status: agentResult.status,
      insights: agentResult.insights,
      agentLogs: agentResult.logs,

      // ✅ CRITICAL FIX: Save the Type here!
      // If frontend didn't send it, default to "Sales"
      type: type || "Sales", 
    };

    invoicesDB.unshift(newInvoice);

    console.log(`✅ Invoice Saved as [${newInvoice.type}]:`, newInvoice.id);

    return res.status(200).json({
      message: "Agentic Workflow Completed",
      data: { parsed, workflow: agentResult },
      invoice: newInvoice, // Returning this helps frontend update UI immediately
    });
  } catch (err) {
    console.error("visionUpload error:", err);
    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};