export const runAgentWorkflow = (ocrData) => {
  const logs = []; 
  const insights = [];
  let riskScore = 0;
  let status = "Processing";

  logs.push("🤖 Agent: Initiating Full Compliance Scan...");

  const total = parseFloat(ocrData.total || 0);
  const taxable = parseFloat(ocrData.taxableValue || 0);
  const gstAmount = total > taxable ? total - taxable : 0;
  const supplier = ocrData.supplier || "Unknown Supplier";
  const gstin = ocrData.gstin;
  const slabs = ocrData.detectedSlabs || []; 

  // 1. GSTIN Check
  if (!gstin || gstin.length < 15) {
    riskScore += 50;
    logs.push("❌ Agent: GSTIN missing.");
    insights.push({
      type: "risk",
      title: "Missing GSTIN",
      description: "Supplier GSTIN is missing. ITC blocked.",
      priority: "high"
    });
  } else {
    logs.push(`✅ Agent: Valid GSTIN (${gstin}).`);
  }

  // 2. Math Check
  if (total > 0 && taxable > 0) {
    const calculatedRate = (gstAmount / taxable) * 100;
    const isStandard = [5, 12, 18, 28].some(rate => Math.abs(rate - calculatedRate) < 1.5);

    if (!isStandard && calculatedRate > 1) {
      riskScore += 30;
      insights.push({
        type: "action",
        title: "Verify Tax Rate",
        description: `Calculated tax is ${calculatedRate.toFixed(1)}%, which is non-standard.`,
        priority: "medium"
      });
    }
  }

  // 3. SLAB ANALYSIS
  if (slabs.length > 0) {
    logs.push(`📊 Agent: Found slabs: ${slabs.join(", ")}`);
    insights.push({
      type: "summary",
      title: "Tax Slabs Detected",
      description: `Invoice contains items at: ${slabs.join(", ")}.`,
      priority: "low"
    });

    if (slabs.length > 1) {
       insights.push({
        type: "action",
        title: "Multiple Tax Rates",
        description: "Mixed rates found. Ensure line-wise entry in GSTR-1.",
        priority: "medium"
      });
    }
  }

  // 4. Opportunity
  if (gstAmount > 0) {
    insights.push({
      type: "summary",
      title: "Potential ITC Available",
      description: `Detected ₹${gstAmount.toFixed(2)} in tax.`,
      priority: "medium"
    });
  }

  // Decision
  if (riskScore >= 50) status = "Action Required";
  else if (riskScore > 0) status = "Review Needed";
  else status = "Auto-Approved";

  return { status, riskScore, logs, insights };
};