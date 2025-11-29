"use client";

import { useState, useEffect } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { Invoice } from "../../types/invoice";

// Initial Data (Hybrid approach: provides history + live slot)
const BASELINE_DATA = [
  { name: 'Jan', liability: 4000, itc: 2400 }, { name: 'Feb', liability: 3000, itc: 1398 }, 
  { name: 'Mar', liability: 9800, itc: 9000 }, { name: 'Apr', liability: 3908, itc: 2800 }, 
  { name: 'May', liability: 4800, itc: 3800 }, { name: 'Jun', liability: 3800, itc: 4300 }, 
  { name: 'Jul', liability: 4300, itc: 2300 }, { name: 'Aug', liability: 5300, itc: 4100 }, 
  { name: 'Sep', liability: 4500, itc: 3200 }, { name: 'Oct', liability: 6000, itc: 4500 },
  { name: 'Nov', liability: 0, itc: 0 }, 
  { name: 'Dec', liability: 0, itc: 0 }, 
];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

// ✅ PREDICTIVE AGENT LOGIC
const getDeficitRecommendation = (netPayable: number) => {
    if (netPayable <= 0) {
        return {
            title: "Balance Favorable",
            message: "Your total ITC fully covers all tax liability. No urgent action is required.",
            color: "green"
        };
    }
    
    const requiredITC = Math.round(netPayable);
    
    let tip = `Finalize existing maintenance or rent payments to claim the required ₹${requiredITC.toLocaleString()} credit.`;

    if (requiredITC >= 25000) {
        tip = `HIGH PRIORITY: Consider purchasing pending hardware (e.g., new laptop) to claim the required ₹${requiredITC.toLocaleString()} in eligible ITC.`;
    } else if (requiredITC >= 10000) {
        tip = `ACTION: Finalize pending service agreements or high-value utility payments to offset ₹${requiredITC.toLocaleString()} in liability.`;
    }
    
    return {
        title: "Tax-Saving Action Required",
        message: tip,
        color: "red"
    };
};

export default function ReportsContent() {
  const [chartData, setChartData] = useState(BASELINE_DATA);
  const [pieData, setPieData] = useState<any[]>([]);
  
  // Real Data State
  const [totalSalesVal, setTotalSalesVal] = useState(0);
  const [totalLiability, setTotalLiability] = useState(0);
  const [totalITC, setTotalITC] = useState(0);

  // Primary Data Fetch & Calculation Loop
  useEffect(() => {
    async function calculateLiveMetrics() {
      try {
        const res = await fetch('/api/flask/invoices');
        const data = await res.json();
        
        if (Array.isArray(data.invoices)) {
          let calcITC = 0;
          let calcLiability = 0;
          let calcSalesTotal = 0;

          const categories: Record<string, number> = { "General": 0 };
          
          // 1. Process Invoices
          const processedInvoices = data.invoices.map((inv: any) => ({
             ...inv,
             type: inv.type || "Sales" // Default to Sales if missing
          }));

          processedInvoices.forEach((inv: any) => {
            const gstVal = parseFloat(inv.gstAmount?.replace(/[₹,]/g, '') || "0");
            const totalVal = parseFloat(inv.totalAmount?.replace(/[₹,]/g, '') || "0");

            if (inv.type === "Purchase") {
                // ✅ ITC Logic (Purchase Only)
                calcITC += gstVal;

                // Pie Chart Logic (Expense Categorization)
                const sup = (inv.supplier || "").toLowerCase();
                if (sup.includes('tech') || sup.includes('dell') || sup.includes('apple')) 
                    categories["Electronics"] = (categories["Electronics"] || 0) + totalVal;
                else if (sup.includes('uber') || sup.includes('ola')) 
                    categories["Travel"] = (categories["Travel"] || 0) + totalVal;
                else if (sup.includes('food') || sup.includes('restaurant')) 
                    categories["Food"] = (categories["Food"] || 0) + totalVal;
                else 
                    categories["Services"] = (categories["Services"] || 0) + totalVal;

            } else {
                // ✅ Liability Logic (Sales Only)
                calcLiability += gstVal;
                calcSalesTotal += totalVal;
            }
          });

          // 2. Update Charts (Injecting real totals into 'Nov' slot for demo)
          const liveChartData = JSON.parse(JSON.stringify(BASELINE_DATA));
          // Assuming current month is Nov for this view
          if (liveChartData[10]) {
              liveChartData[10].liability = calcLiability;
              liveChartData[10].itc = calcITC;
          }

          // 3. Update Pie Data
          const newPie = Object.keys(categories)
            .filter(k => categories[k] > 0 && k !== "General")
            .map(k => ({ name: k, value: categories[k] }));

          // 4. Update State
          setTotalITC(calcITC);
          setTotalLiability(calcLiability);
          setTotalSalesVal(calcSalesTotal);
          setChartData(liveChartData);
          setPieData(newPie);
        }
      } catch (e) { console.error(e); }
    }
    calculateLiveMetrics();
  }, []);

  const netPayable = Math.max(0, totalLiability - totalITC);
  const recommendation = getDeficitRecommendation(netPayable);

  return (
    <>
      <header className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Tax Liability Report</h1>
          <p className="text-slate-500 text-sm">Input Tax Credit vs. Output Liability</p>
        </div>
        
        {/* Sales Value Display (Read-Only calculated from DB) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="text-right">
              <p className="text-xs font-bold text-slate-500 uppercase">Total Sales Value</p>
              <p className="text-[10px] text-slate-400">Calculated from Invoices</p>
          </div>
          <div className="relative">
            <span className="text-lg font-bold text-slate-700">
               ₹{totalSalesVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      </header>

      {/* PREDICTIVE RECOMMENDATION CARD */}
      <div className={`mb-8 p-6 rounded-xl border transition-all ${recommendation.color === 'green' ? 'bg-emerald-50 border-emerald-300' : 'bg-red-50 border-red-300'}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
              <span className="text-xl">{recommendation.color === 'green' ? '🎉' : '💡'}</span>
              {recommendation.title}
          </h3>
          <p className="text-base text-slate-700">{recommendation.message}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Liability Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-red-500"></div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tax Liability (Output)</p>
          <h3 className="text-3xl font-bold text-red-600 mt-2">₹{totalLiability.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
          <p className="text-xs text-slate-400 mt-1">From Sales Invoices</p>
        </div>
        
        {/* ITC Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-green-500"></div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">ITC Available (Input)</p>
          <h3 className="text-3xl font-bold text-green-600 mt-2">₹{totalITC.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
          <p className="text-xs text-slate-400 mt-1">From Purchase Invoices</p>
        </div>
        
        {/* Net Payable Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-600"></div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Net Tax Payable</p>
          <h3 className="text-3xl font-bold text-blue-700 mt-2">₹{netPayable.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
          <p className="text-xs text-slate-400 mt-1">Cash to be paid</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Bar Chart */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-[400px]">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Tax Trend (Yearly)</h3>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" fontSize={12} axisLine={false} tickLine={false}/>
              <YAxis fontSize={12} axisLine={false} tickLine={false}/>
              <Tooltip cursor={{fill: '#f8fafc'}} />
              <Legend />
              <Bar dataKey="liability" name="Liability (Sales)" fill="#ef4444" radius={[4,4,0,0]} />
              <Bar dataKey="itc" name="ITC (Purchases)" fill="#22c55e" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie Chart */}
        <div className="bg-white p-6 rounded-xl border shadow-sm h-[400px]">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Expense Breakdown (Purchases)</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height="85%">
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                  {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(value) => `₹${value}`} />
                <Legend verticalAlign="bottom"/>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-slate-400">
                <p>Add Purchase invoices to see breakdown</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}