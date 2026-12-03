import React, { useEffect, useState } from "react";
import { fetchDashboard } from "../api/dashboard";

export default function AdminDashboardView({ token }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        setLoading(true);
        fetchDashboard(token)
            .then(res => {
                if (res.data) {
                    setData(res.data);
                } else {
                    throw new Error("Invalid response format");
                }
            })
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [token]);

    if (loading) {
        return (
            <div className="flex justify-center items-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <span className="ml-2">Loading dashboard...</span>
            </div>
        );
    }
    
    if (error) {
        return (
            <div className="p-4 bg-red-50 text-red-500 rounded-md border border-red-200">
                <h3 className="font-bold">Error Loading Dashboard</h3>
                <p>{error}</p>
            </div>
        );
    }
    
    if (!data) return null;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6 text-gray-800">Admin Dashboard</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                <StatCard title="Total Users" value={data.total_users} />
                <StatCard title="Total Notes" value={data.total_notes} />
                <StatCard title="Processed Notes" value={data.processed_notes} />
                <StatCard title="Pending Notes" value={data.pending_notes} />
                <StatCard title="Total Jobs" value={data.total_jobs} />
            </div>
        </div>
    );
}

function StatCard({ title, value }) {
    return (
        <div className="bg-white p-6 rounded-lg shadow border border-gray-100 flex flex-col items-center text-center hover:shadow-md transition-shadow">
            <h2 className="text-gray-500 text-sm font-semibold mb-2 uppercase tracking-wide">{title}</h2>
            <p className="text-3xl font-bold text-blue-600">{value}</p>
        </div>
    );
}
