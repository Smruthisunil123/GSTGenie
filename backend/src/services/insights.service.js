// Generate simple rule-based insights for the invoice
import { GoogleGenerativeAI } from "@google/generative-ai";
import "dotenv/config"; // Ensure API key is loaded

export const generateRuleInsights = (invoice) => {
    const insights = [];
  
    const gst = invoice.gst || {};
    const tds = invoice.tds || {};
    const tcs = invoice.tcs || {};
    const pt = invoice.pt || {};
  
    if (gst.cgst + gst.sgst > 800) {
      insights.push({
        type: "info",
        message: "High GST detected — consider checking ITC eligibility."
      });
    }
  
    if (tds && tds.tds > 0) {
      insights.push({
        type: "warning",
        message: `TDS of ₹${tds.tds} applicable on this invoice.`
      });
    }
  
    if (tcs && tcs.tcs > 0 && tcs.applicable) {
      insights.push({
        type: "info",
        message: `TCS of ₹${tcs.tcs} collected; ensure reporting in 27EQ.`
      });
    }
  
    insights.push({
      type: "deadline",
      message: "GSTR-1 due in 5 days — review outward supplies."
    });
  
    return insights;
  };
  
  // ===== GEMINI AI INSIGHTS (new) =====
  // backend/src/services/insights.service.js

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export const generateGeminiInsights = async (invoice) => {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
  
  // Destructure for better prompt clarity
  const { supplier, gstin, date, totalAmount, gstAmount, category } = invoice;

  const prompt = `
You are the **GST Genie AI Auditor**, specializing in tax compliance for small Indian retail businesses (like a clothing boutique). 
Your analysis must be precise and actionable.

**CONTEXT & REASONING GOALS:**
1.  **Compliance Check:** Evaluate the supplier's GSTIN and the tax treatment (is it a blocked credit under Section 17(5)?).
2.  **Financial Check:** Is the tax amount claimable? (Total GST: ${gstAmount}).
3.  **Action Plan:** Provide a clear, immediate step for the business owner.

**INVOICE DATA:**
- Supplier: ${supplier}
- GSTIN: ${gstin || 'MISSING'}.
- Total Amount: ${totalAmount}.
- Categorized as: ${category}.

**INSTRUCTION:**
Respond STRICTLY with a single, unformatted JSON array. For the 'risk' and 'action' categories, use specific tax language (e.g., mention Section 17(5)).

[
  { "type": "summary", "message": "Quickly summarize the invoice and its purpose." },
  { "type": "risk", "message": "Identify any potential compliance risk (e.g., blocked credit, missing GSTIN)." },
  { "type": "action", "message": "Suggest the next immediate step (e.g., 'File ITC', 'Contact Vendor')." },
  { "type": "due-date", "message": "Provide a reminder related to this invoice's timeline." }
]
`;

  try {
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log("🤖 Raw AI Response:", responseText); // Debugging log

    // FIX: Clean markdown (```json ... ```) before parsing
    const cleanJson = responseText.replace(/```json|```/g, "").trim();
    const aiInsights = JSON.parse(cleanJson);
    return aiInsights;
  } catch (error) {
    console.error("AI Error:", error);
    // Ensure failure doesn't crash the app
    return [];
  }
};
  
  // backend/src/services/insights.service.js

// ... (Ensure your existing imports and genAI initialization are at the top) ...

// ✅ NEW: Function to generate the TAX-SAVING RECOMMENDATION
// backend/src/services/insights.service.js

// NOTE: This function requires the Blended Sales Rate (e.g., 0.12 or 0.18) 
// to be passed from the Reports Page when it calls this service.

export const generatePredictiveRecommendation = async (deficitAmount, expenseBreakdown, avgBusinessRate) => {
    
  const expenseString = JSON.stringify(expenseBreakdown);

  // Calculate the required PRE-TAX purchase amount to generate the necessary ITC
  // Assuming 18% ITC is most common for big purchases (Laptops, Services)
  const REQUIRED_PURCHASE_VALUE = deficitAmount / 0.18; 
  const TAX_RATE_PERCENT = (avgBusinessRate * 100).toFixed(0); // For context

  const prompt = `
Act as the **Chief Financial Planning Officer (CFPO)** for a small Indian retail business. Your current task is to help the user eliminate their immediate tax debt through strategic spending.

**1. [GOAL]:** Eliminate the Tax Liability Deficit of **₹${deficitAmount.toLocaleString()}**.

**2. [REASONING]:** The user needs to make a purchase of approximately **₹${REQUIRED_PURCHASE_VALUE.toLocaleString(undefined, {maximumFractionDigits: 0})}** (pre-tax value) to generate the required credit.

**3. [CONTEXTUAL REVIEW]:**
  - The business's current **Expense Distribution** is: ${expenseString}.
  - The business's **Average Sales Tax Rate** is ${TAX_RATE_PERCENT}%.

**4. [ACTION_SCENARIO]:** Based on the required purchase value and the user's current spending habits (prioritizing high-value, eligible capital goods or necessary services):
  - Identify 1-2 specific, claimable purchase types (e.g., software, hardware, commercial property rent).
  - Provide a strong rationale for why this purchase is the best solution for the deficit.

**OUTPUT INSTRUCTION:**
Respond ONLY with a single, unformatted JSON object.

{
"title": "STRATEGIC TAX REDUCTION PLAN",
"message": "[Detailed, persuasive advice based on the reasoning above]",
"priority": "high"
}
`;

  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" }); 

  try {
      const result = await model.generateContent(prompt);
      const cleanJson = result.response.text().replace(/```json|```/g, "").trim();
      return JSON.parse(cleanJson);
  } catch (error) {
      console.error("Predictive Agent Failed:", error);
      return { title: "Error", message: "Recommendation service is unavailable.", priority: "low" };
  }
};