import { extractWithVision } from "../services/vision_ocr.service.js";
import { runAgentWorkflow } from "../services/workflow.service.js";
import { invoicesDB } from "../utils/store.js";
import ReminderService from "../reminder/reminder.service.js";

export const visionUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const filePath = req.file.path;
    console.log("🚀 Agent: Processing file...", filePath);

    // 1️⃣ OCR
    const { parsed } = await extractWithVision(filePath);

    // 2️⃣ Agent decision
    const agentResult = runAgentWorkflow(parsed);

    // ✅ CREATE REMINDER (THIS IS THE KEY PART)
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

    // 3️⃣ GST calculation
    const gstAmount =
      parsed.total && parsed.taxableValue
        ? (parsed.total - parsed.taxableValue).toFixed(2)
        : 0;

    // 4️⃣ Save invoice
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
    };

    invoicesDB.unshift(newInvoice);

    console.log("✅ Agent Decision:", agentResult.status);

    return res.status(200).json({
      message: "Agentic Workflow Completed",
      data: { parsed, workflow: agentResult },
    });
  } catch (err) {
    console.error("visionUpload error:", err);
    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};
