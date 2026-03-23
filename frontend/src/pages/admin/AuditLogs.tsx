import { useState } from 'react';
import { FileText, Download, ShieldAlert } from 'lucide-react';
import { PhiToggle } from '../../components/security/PhiToggle';

export const AuditLogs = () => {
  const [isRedacted, setIsRedacted] = useState(true);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide flex items-center gap-3">
            Immutable Audit Ledger
            <ShieldAlert className="h-5 w-5 text-base-500" />
          </h1>
          <p className="text-warm-gray mt-1 font-medium">Cryptographic ledger of system-wide activity and security events</p>
        </div>
        <div className="flex items-center gap-4">
          <PhiToggle isRedacted={isRedacted} onToggle={setIsRedacted} />
          <button className="flex items-center gap-2 bg-base-900 border border-base-800 text-ivory px-4 py-2 font-bold tracking-widest text-sm hover:text-gold-400 hover:border-gold-500/50 transition-colors">
            <Download className="h-4 w-4" />
            EXPORT CSV
          </button>
        </div>
      </div>

      <div className="bg-base-900 border border-base-800 overflow-x-auto">
        <table className="w-full text-left border-collapse font-mono text-sm">
          <thead>
            <tr className="border-b border-base-800 bg-base-950/50">
              <th className="px-6 py-4 font-bold text-base-500 uppercase">Timestamp</th>
              <th className="px-6 py-4 font-bold text-base-500 uppercase">TxHash</th>
              <th className="px-6 py-4 font-bold text-base-500 uppercase">Event Type</th>
              <th className="px-6 py-4 font-bold text-base-500 uppercase">User ID</th>
              <th className="px-6 py-4 font-bold text-base-500 uppercase">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-800">
            {/* Sample logs */}
            {[
              { time: '2026-03-23 08:14:02', hash: '0x8f4...2a1', type: 'AUTH_LOGIN', user: 'USR-2941', detail: 'Successful login via Firebase', phi: false },
              { time: '2026-03-23 08:12:45', hash: '0xa31...9b2', type: 'NOTE_EDIT', user: 'USR-1102', detail: 'Clinician edited note body for patient: John Doe. Added Lisinopril.', phi: true },
              { time: '2026-03-23 08:05:11', hash: '0xc10...4e0', type: 'DATA_EXTRACT', user: 'SYSTEM', detail: 'Extracted 4 entities from Note NT-8821. Confidence: 94%.', phi: false },
              { time: '2026-03-23 07:44:22', hash: '0x2d1...5f9', type: 'SEC_WARN', user: 'SYSTEM', detail: 'Abnormal access pattern: USR-4192 accessed 50 charts in 2 mins.', phi: false }
            ].map((log, i) => (
              <tr key={i} className="hover:bg-base-800/50 transition-colors text-base-400">
                <td className="px-6 py-4 whitespace-nowrap">{log.time}</td>
                <td className="px-6 py-4 whitespace-nowrap text-base-600 text-[10px]">{log.hash}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 py-0.5 border text-xs bg-base-950 ${
                    log.type.startsWith('AUTH') ? 'border-clinical-teal text-clinical-teal' :
                    log.type.startsWith('SEC') ? 'border-clinical-rose text-clinical-rose' :
                    'border-base-700'
                  }`}>
                    {log.type}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">{log.user}</td>
                <td className={`px-6 py-4 break-words ${isRedacted && log.phi ? 'text-base-600' : 'text-base-300'}`}>
                  {isRedacted && log.phi ? log.detail.replace(/John Doe/g, '████████').replace(/Lisinopril/g, '█████████') : log.detail}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
