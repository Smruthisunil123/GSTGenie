"use client"; // <-- THIS MUST BE THE VERY FIRST LINE
// In src/app/reports/page.tsx
// This file is the structural root
import dynamic from 'next/dynamic';
import Sidebar from "../../components/Sidebar";

const ReportsContent = dynamic(() => import('./ReportsContent'), { ssr: false });

export default function ReportsPage() {
    return (
        // ✅ FIX: Outer container defines the fixed sidebar + flexible content structure
        <div className="flex min-h-screen bg-slate-50">
            {/* Sidebar is a fixed component */}
            <Sidebar /> 

            {/* Main content wrapper */}
            <main className="flex-1 overflow-y-auto">
                <div className="p-8"> {/* Internal padding for content */}
                    {/* The dynamically loaded content is placed here */}
                    <ReportsContent /> 
                </div>
            </main>
        </div>
    );
}