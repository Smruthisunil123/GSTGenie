export const parseInvoiceFields = (text) => {
    const res = {};
    if (!text) return res;

    const parseMoney = (str) => {
        if (!str) return null;
        const clean = str.replace(/[^0-9.]/g, ""); 
        const val = parseFloat(clean);
        return isNaN(val) ? null : val;
    };

    // ✅ Detect Tax Slabs (5, 12, 18, 28)
    const detectSlabs = (fullText) => {
        const slabs = new Set();
        const regex = /\b(5|12|18|28)\s?%/g;
        const matches = fullText.match(regex);
        
        if (matches) {
            matches.forEach(m => {
                slabs.add(m.replace(/\s/, ""));
            });
        }
        return Array.from(slabs); 
    };

    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const full = lines.join(" | ");

    // 1. GSTIN
    const gstinLabelMatch = full.match(/GSTIN\s*[:.\-]?\s*([0-9A-Z\-\s]{15,20})/i);
    if (gstinLabelMatch) {
        res.gstin = gstinLabelMatch[1].replace(/[\-\s]/g, "").substring(0, 15);
    } else {
        const looseMatch = full.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[A-Z\d]{1}[A-Z\d]{1}\b/);
        if (looseMatch) res.gstin = looseMatch[0];
    }

    // 2. Invoice No
    const invMatch = full.match(/(?:Invoice\s*No|Inv\s*No\.?|Bill\s*No)\.?\s*[:|\-]?\s*([A-Z0-9\-/]+)/i);
    if (invMatch) res.invoiceNumber = invMatch[1].replace(/\|/g, "").trim();

    // 3. Date
    const dateMatch = full.match(/\b(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})\b/);
    if (dateMatch) res.date = dateMatch[0];

    // 4. Supplier
    const noiseWords = ["TAX INVOICE", "INVOICE", "ORIGINAL", "COPY", "INSERT", "LOGO", "HERE", "WWW", "HTTP"];
    const cleanLines = lines.filter(line => {
        const upper = line.toUpperCase();
        const isNoise = noiseWords.some(noise => upper.includes(noise));
        const isNumeric = /^[0-9\s\-\.\,]+$/.test(line);
        return !isNoise && !isNumeric && line.length > 3;
    });
    res.supplier = cleanLines.length ? cleanLines[0] : "Unknown Supplier";

    // 5. Amounts
    const moneyRegex = /[₹$€\s]*[*]*([0-9,]+\.[0-9]{2})\b/g;
    let allMoney = [];
    let m;
    while ((m = moneyRegex.exec(full)) !== null) {
        const val = parseMoney(m[1]);
        if (val && val > 0) allMoney.push(val);
    }
    allMoney = [...new Set(allMoney)];
    allMoney.sort((a, b) => b - a);

    if (allMoney.length > 0) {
        res.total = allMoney[0];
        for (let i = 1; i < allMoney.length; i++) {
            const candidate = allMoney[i];
            const diff = res.total - candidate;
            if (diff > 5) {
                res.taxableValue = candidate;
                break;
            }
        }
    }

    res.detectedSlabs = detectSlabs(full);

    return res;
};