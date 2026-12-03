import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notesApi } from '../../api/notesApi';
import { useToastStore } from '../../store/toastStore';
import { 
  User, 
  Hash, 
  Activity, 
  Thermometer, 
  ClipboardCheck,
  ArrowLeft
} from 'lucide-react';

export const PatientInfoForm: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToastStore();
  const [loading, setLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    patient_name: '',
    age: '',
    symptoms: '',
    vitals_bp: '',
    vitals_hr: '',
    vitals_temp: '',
    clinical_context: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Create a "metadata" note or just store the patient info
      const noteData = {
        title: `Initial Intake: ${formData.patient_name}`,
        content: `Patient Symptoms: ${formData.symptoms}\nClinical Context: ${formData.clinical_context}`,
        patient_name: formData.patient_name,
        patient_metadata: {
          age: formData.age,
          vitals: {
            bp: formData.vitals_bp,
            hr: formData.vitals_hr,
            temp: formData.vitals_temp
          },
          symptoms: formData.symptoms.split(',').map(s => s.trim())
        }
      };
      
      const response = await notesApi.createNote(noteData);
      addToast({ title: 'Success', message: 'Patient information saved and intake note created.', type: 'success' });
      navigate(`/notes/${response.id}`);
    } catch (error) {
      console.error('Failed to save patient info', error);
      addToast({ title: 'Error', message: 'Failed to save patient information. Please try again.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10">
      <div className="max-w-3xl mx-auto">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center text-slate-500 hover:text-slate-800 mb-8 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back
        </button>

        <header className="mb-10 text-center">
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Patient Basic Info Form</h1>
          <p className="text-lg text-slate-600 mt-2">Initial data ingestion for the clinical pipeline</p>
        </header>

        <form onSubmit={handleSubmit} className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="p-8 space-y-8">
            {/* Basic Identity */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center">
                <User className="w-6 h-6 mr-2 text-primary-600" />
                Identity & Demographics
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Patient Full Name</label>
                  <input
                    type="text"
                    name="patient_name"
                    required
                    value={formData.patient_name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Age</label>
                  <div className="relative">
                    <input
                      type="number"
                      name="age"
                      required
                      value={formData.age}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      placeholder="45"
                    />
                    <Hash className="w-5 h-5 absolute left-3 top-3.5 text-slate-400" />
                  </div>
                </div>
              </div>
            </section>

            <hr className="border-slate-100" />

            {/* Vitals */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center">
                <Activity className="w-6 h-6 mr-2 text-red-500" />
                Clinical Vitals
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Blood Pressure</label>
                  <input
                    type="text"
                    name="vitals_bp"
                    value={formData.vitals_bp}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                    placeholder="120/80"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Heart Rate (BPM)</label>
                  <input
                    type="number"
                    name="vitals_hr"
                    value={formData.vitals_hr}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                    placeholder="72"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Temp (°C)</label>
                  <div className="relative">
                    <input
                      type="text"
                      name="vitals_temp"
                      value={formData.vitals_temp}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="36.6"
                    />
                    <Thermometer className="w-5 h-5 absolute left-3 top-3.5 text-slate-400" />
                  </div>
                </div>
              </div>
            </section>

            <hr className="border-slate-100" />

            {/* Clinical Details */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center">
                <ClipboardCheck className="w-6 h-6 mr-2 text-indigo-600" />
                Clinical Presentation
              </h2>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Presenting Symptoms (Comma separated)</label>
                  <textarea
                    name="symptoms"
                    rows={2}
                    value={formData.symptoms}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    placeholder="Chest pain, Shortness of breath, Dizziness"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Additional Clinical Context</label>
                  <textarea
                    name="clinical_context"
                    rows={4}
                    value={formData.clinical_context}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    placeholder="Patient reports symptoms started 2 hours ago after exercise..."
                  />
                </div>
              </div>
            </section>
          </div>

          <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className={`px-10 py-4 bg-primary-600 text-white rounded-2xl font-bold shadow-lg hover:bg-primary-700 transition-all transform hover:scale-105 active:scale-95 flex items-center ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </>
              ) : (
                'Start AI Pipeline'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
