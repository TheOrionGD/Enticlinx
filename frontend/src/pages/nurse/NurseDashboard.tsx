import React from 'react';
import { useAuthStore } from '../../store/authStore';

export const CserDashboard: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">CSER Dashboard</h1>
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-lg">Welcome, <span className="font-semibold">{user?.name}</span>!</p>
        <p className="mt-4 text-gray-600">
          This is the CSER module. Here you can review AI extractions, validate ICD codes, and manage assigned cases.
        </p>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-500 transition-colors">
            <h3 className="font-semibold text-lg mb-2">AI Extraction Review</h3>
            <p className="text-sm text-gray-500">Review and validate entities extracted from clinical notes.</p>
          </div>
          <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-500 transition-colors">
            <h3 className="font-semibold text-lg mb-2">ICD Validation</h3>
            <p className="text-sm text-gray-500">Verify and override AI-suggested ICD mappings.</p>
          </div>
          <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-500 transition-colors">
            <h3 className="font-semibold text-lg mb-2">Case Management</h3>
            <p className="text-sm text-gray-500">View and submit cases for final audit.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
