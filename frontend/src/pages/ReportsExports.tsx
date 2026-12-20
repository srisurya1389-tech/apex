import { Download, FileSpreadsheet, FileText, Printer, Save, Trash2 } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState, LoadingSkeleton, SectionHeader } from '../components/ui';
import { useToast } from '../components/Toast';
import type { DataSourceMode, DegradationAnalysis, SavedReport } from '../types';

interface ReportsOutletContext {
  reports: SavedReport[];
  reportsLoading: boolean;
  refetchReports: () => Promise<void>;
  deleteReport: (id: number) => Promise<void>;
  saveReport: (payload: {
    title: string;
    kind: string;
    source: DataSourceMode;
    driver: string;
    event: string;
    season: number;
    payload: Record<string, unknown>;
  }) => Promise<void>;
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  compound: string;
  stint: string | number;
  excludeOutliers: boolean;
  degradation: DegradationAnalysis | null;
}

const PDF_SECTION_OPTIONS = [
  { id: 'stints', label: 'Stint Breakdown Table' },
  { id: 'charts', label: 'Embedded Vector Charts' },
  { id: 'degradation', label: 'Tyre Degradation Fits (Linear & Multivariate)' },
  { id: 'strategy', label: 'Strategy Comparison (SIMULATION)' },
  { id: 'math', label: 'Mathematics Engine Summary' },
  { id: 'assumptions', label: 'Model Assumptions & Source Labels' },
];

export function ReportsExports() {
  const {
    reports,
    reportsLoading,
    refetchReports,
    deleteReport,
    saveReport,
    sourceMode,
    season,
    event,
    session,
    driver,
    compound,
    stint,
    excludeOutliers = true,
    degradation,
  } = useOutletContext<ReportsOutletContext>();
  const { notify } = useToast();
  const [expandingId, setExpandingId] = useState<number | null>(null);
  const [generatingFmt, setGeneratingFmt] = useState<'pdf' | 'csv' | null>(null);
  const [selectedSections, setSelectedSections] = useState<string[]>(
    PDF_SECTION_OPTIONS.map((s) => s.id),
  );

  const csvQuery = new URLSearchParams({
    source: sourceMode,
    season: String(season),
    event,
    session,
    driver,
    exclude_outliers: String(excludeOutliers),
    include_degradation: 'true',
  });
  if (compound && compound !== 'ALL') csvQuery.set('compound', compound);
  if (stint !== undefined && stint !== 'ALL') csvQuery.set('stint', String(stint));

  const toggleSection = (id: string) => {
    setSelectedSections((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id],
    );
  };

  const handleGenerateReport = async (format: 'pdf' | 'csv') => {
    setGeneratingFmt(format);
    try {
      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          source: sourceMode,
          season,
          event,
          session,
          driver,
          compound: compound !== 'ALL' ? compound : null,
          stint: stint !== 'ALL' ? Number(stint) : null,
          exclude_outliers: excludeOutliers,
          include_sections: selectedSections,
          save_history: true,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Failed to generate ${format.toUpperCase()} report`);
      }

      const blob = await res.blob();
      const disp = res.headers.get('Content-Disposition') || '';
      const match = disp.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] || `apex_tyre_lab_${season}_${event.toLowerCase().replace(/\s+/g, '_')}_${driver}.${format}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      await refetchReports();
      notify(`${format.toUpperCase()} report generated and downloaded.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Report generation failed', 'error');
    } finally {
      setGeneratingFmt(null);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!degradation) return;
    try {
      await saveReport({
        title: `${driver} Session Summary (${season} ${event})`,
        kind: 'degradation',
        source: degradation.source === 'simulated' ? 'simulated' : 'fastf1',
        driver,
        event,
        season,
        payload: {
          n_laps: degradation.n_laps,
          n_used: degradation.n_used,
          n_outliers: degradation.n_outliers,
          exclude_outliers: degradation.exclude_outliers,
          per_compound_linear: degradation.per_compound_linear,
          advanced_r2: degradation.advanced.r2,
        },
      });
      notify('Session snapshot saved to SQLite.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteReport(id);
      notify('Report deleted.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleDownload = (report: SavedReport) => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.title.replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Report JSON downloaded', 'success');
  };

  const handleExportAllJson = () => {
    const blob = new Blob([JSON.stringify(reports, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'apex_tyre_lab_reports.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('All saved reports exported as JSON.', 'success');
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  };

  if (reportsLoading) {
    return <LoadingSkeleton variant="table" rows={5} />;
  }

  return (
    <div className="space-y-4">
      <SectionHeader
        eyebrow="PIT WALL · REPRODUCIBLE ARCHIVES & PDF EXPORTS"
        title="Reports & Exports"
        badge={<FileText className="h-4 w-4 text-[#ff1e2d]" />}
        subtitle="Generate styled ReportLab engineering PDFs, combined laps & degradation CSVs, or manage persistent snapshots"
        actions={
          <>
            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={!degradation}
              className="no-print pitwall-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Snapshot</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateReport('csv')}
              disabled={generatingFmt !== null}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{generatingFmt === 'csv' ? 'Generating CSV...' : 'Generate CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateReport('pdf')}
              disabled={generatingFmt !== null}
              className="no-print pitwall-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{generatingFmt === 'pdf' ? 'Building PDF...' : 'Generate PDF Report'}</span>
            </button>
          </>
        }
      >
        {/* Active Context Summary & PDF Section Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1 border-t border-white/[0.06]">
          <div className="pitwall-subcard rounded-lg p-3.5 space-y-2">
            <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-slate-400">
              Active Report Scope
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-slate-400">Session: </span>
                <span className="text-white font-medium">{season} {event} ({session})</span>
              </div>
              <div>
                <span className="text-slate-400">Driver: </span>
                <span className="text-white font-mono">{driver}</span>
              </div>
              <div>
                <span className="text-slate-400">Filters: </span>
                <span className="text-white">{compound} / {stint === 'ALL' ? 'All Stints' : `Stint ${stint}`}</span>
              </div>
              <div>
                <span className="text-slate-400">Outliers: </span>
                <span className="text-white">{excludeOutliers ? 'Excluded' : 'Included'}</span>
              </div>
              <div>
                <span className="text-slate-400">Source: </span>
                <span className={degradation?.source === 'fastf1' ? 'text-emerald-400 font-mono font-semibold' : 'text-amber-300 font-mono font-semibold'}>
                  {(degradation?.source || sourceMode).toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          <div className="pitwall-subcard rounded-lg p-3.5 space-y-2">
            <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-slate-400">
              PDF Report Sections (ReportLab)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {PDF_SECTION_OPTIONS.map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSections.includes(opt.id)}
                    onChange={() => toggleSection(opt.id)}
                    className="accent-[#ff1e2d]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </SectionHeader>

      {/* Saved Reports List */}
      <div className="telemetry-panel rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-sm font-semibold text-white">Saved Analysis History</h2>
          <span className="text-xs font-mono text-slate-400">{reports.length} saved item(s)</span>
        </div>

        {reports.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No Reports Saved"
            description="Generate a PDF/CSV report or click 'Save Snapshot' to archive session analyses here."
          />
        ) : (
          <div className="space-y-2">
            {reports.map((report) => (
              <ReportRow
                key={report.id}
                report={report}
                isExpanded={expandingId === report.id}
                onToggle={() => setExpandingId(expandingId === report.id ? null : report.id)}
                onDownload={handleDownload}
                onDelete={handleDelete}
                formatDate={formatDate}
              />
            ))}
          </div>
        )}
      </div>

      {/* Quick Export Cards */}
      <div className="no-print telemetry-panel rounded-xl p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold text-white mb-3">Direct Export Shortcuts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ExportCard
            icon={<Download className="h-5 w-5 text-emerald-400" />}
            title="JSON Archive"
            description="Complete saved reports archive with metadata, payload, and timestamps"
            action={
              <button
                type="button"
                onClick={handleExportAllJson}
                className="pitwall-btn-primary px-3 py-1.5 text-xs"
              >
                Export All JSON
              </button>
            }
          />
          <ExportCard
            icon={<FileSpreadsheet className="h-5 w-5 text-cyan-400" />}
            title="Direct CSV (GET)"
            description="Filtered laps, outlier flags, and per-compound / multivariate degradation fits"
            action={
              <a
                href={`/api/reports/export.csv?${csvQuery.toString()}`}
                download
                className="pitwall-btn-ghost inline-block px-3 py-1.5 text-xs font-medium"
              >
                Download CSV
              </a>
            }
          />
          <ExportCard
            icon={<Printer className="h-5 w-5 text-amber-400" />}
            title="Browser Print View"
            description="Print or save the active browser screen view directly"
            action={
              <button
                type="button"
                onClick={() => window.print()}
                className="pitwall-btn-ghost px-3 py-1.5 text-xs font-medium"
              >
                Print View
              </button>
            }
          />
        </div>
      </div>
    </div>
  );
}

function ReportRow({
  report,
  isExpanded,
  onToggle,
  onDownload,
  onDelete,
  formatDate,
}: {
  report: SavedReport;
  isExpanded: boolean;
  onToggle: () => void;
  onDownload: (report: SavedReport) => void;
  onDelete: (id: number) => void;
  formatDate: (iso: string) => string;
}) {
  const kindColors: Record<string, string> = {
    degradation: '#ff1e2d',
    strategy: '#22d3ee',
    pca: '#10b981',
    telemetry: '#f59e0b',
  };

  return (
    <div className="pitwall-subcard rounded-lg overflow-hidden">
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: kindColors[report.kind] || '#94a3b8' }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-medium text-white truncate">
              <span className="truncate">{report.title}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300">{report.kind}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300">{report.source}</span>
            </div>
            <div className="text-xs text-slate-400 truncate">
              {report.driver} · {report.event} · {report.season}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono text-slate-400">{formatDate(report.created_at)}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(report);
            }}
            className="p-1.5 rounded hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
            aria-label="Download report"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(report.id);
            }}
            className="p-1.5 rounded hover:bg-white/5 text-slate-400 hover:text-rose-400 transition-colors"
            aria-label="Delete report"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-white/[0.06] bg-[#0c0e14] p-4">
          <pre className="font-mono text-[11px] text-slate-300 overflow-auto max-h-64">
            {JSON.stringify(report.payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function ExportCard({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="pitwall-subcard rounded-lg p-4">
      <div className="mb-2">{icon}</div>
      <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-xs text-slate-400 mb-3">{description}</p>
      <div>{action}</div>
    </div>
  );
}
