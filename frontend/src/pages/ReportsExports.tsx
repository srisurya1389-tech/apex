import { Download, FileSpreadsheet, FileText, Printer, Save, Trash2 } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState, LoadingSkeleton } from '../components/ui';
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
      {/* Engineering Report Generator */}
      <div className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5 space-y-4">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              PIT WALL · REPRODUCIBLE ARCHIVES &amp; PDF EXPORTS
            </div>
            <h1 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#e10600]" />
              <span>Reports &amp; Exports</span>
            </h1>
            <p className="text-xs text-[#8b909c]">
              Generate styled ReportLab engineering PDFs, combined laps &amp; degradation CSVs, or manage SQLite snapshots
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={!degradation}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Snapshot</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateReport('csv')}
              disabled={generatingFmt !== null}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{generatingFmt === 'csv' ? 'Generating CSV...' : 'Generate CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateReport('pdf')}
              disabled={generatingFmt !== null}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c50500] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{generatingFmt === 'pdf' ? 'Building PDF...' : 'Generate PDF Report'}</span>
            </button>
          </div>
        </div>

        {/* Active Context Summary & PDF Section Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3.5 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8b909c]">
              Active Report Scope
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-[#8b909c]">Session: </span>
                <span className="text-white font-medium">{season} {event} ({session})</span>
              </div>
              <div>
                <span className="text-[#8b909c]">Driver: </span>
                <span className="text-white font-mono">{driver}</span>
              </div>
              <div>
                <span className="text-[#8b909c]">Filters: </span>
                <span className="text-white">{compound} / {stint === 'ALL' ? 'All Stints' : `Stint ${stint}`}</span>
              </div>
              <div>
                <span className="text-[#8b909c]">Outliers: </span>
                <span className="text-white">{excludeOutliers ? 'Excluded' : 'Included'}</span>
              </div>
              <div>
                <span className="text-[#8b909c]">Source: </span>
                <span className={degradation?.source === 'fastf1' ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                  {(degradation?.source || sourceMode).toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3.5 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8b909c]">
              PDF Report Sections (ReportLab)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {PDF_SECTION_OPTIONS.map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSections.includes(opt.id)}
                    onChange={() => toggleSection(opt.id)}
                    className="accent-[#e10600]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Saved Reports List */}
      <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-white">Saved Analysis History (SQLite)</h2>
          <span className="text-xs text-[#8b909c]">{reports.length} saved item(s)</span>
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
      <div className="no-print rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-white mb-3">Direct Export Shortcuts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ExportCard
            icon={<Download className="h-5 w-5 text-emerald-400" />}
            title="JSON Archive"
            description="Complete saved reports archive with metadata, payload, and timestamps"
            action={
              <button
                type="button"
                onClick={handleExportAllJson}
                className="rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c50500]"
              >
                Export All JSON
              </button>
            }
          />
          <ExportCard
            icon={<FileSpreadsheet className="h-5 w-5 text-sky-400" />}
            title="Direct CSV (GET)"
            description="Filtered laps, outlier flags, and per-compound / multivariate degradation fits"
            action={
              <a
                href={`/api/reports/export.csv?${csvQuery.toString()}`}
                download
                className="inline-block rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white"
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
                className="rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white"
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
    degradation: '#e10600',
    strategy: '#8b5cf6',
    pca: '#06b6d4',
    telemetry: '#f59e0b',
  };

  return (
    <div className="rounded-lg border border-[#1f2330] bg-[#11131a] overflow-hidden">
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
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#151822] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: kindColors[report.kind] || '#8b909c' }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-medium text-white truncate">
              <span className="truncate">{report.title}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#8b909c]">{report.kind}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#8b909c]">{report.source}</span>
            </div>
            <div className="text-xs text-[#8b909c] truncate">
              {report.driver} · {report.event} · {report.season}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-[#8b909c]">{formatDate(report.created_at)}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(report);
            }}
            className="p-1.5 rounded hover:bg-white/5 text-[#8b909c] hover:text-white"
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
            className="p-1.5 rounded hover:bg-white/5 text-[#8b909c] hover:text-red-400"
            aria-label="Delete report"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-[#1f2330] bg-[#0d0f15] p-4">
          <pre className="font-mono text-[11px] text-gray-300 overflow-auto max-h-64">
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
    <div className="rounded-lg border border-[#1f2330] bg-[#11131a] p-4">
      <div className="mb-2">{icon}</div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-xs text-[#8b909c] mb-3">{description}</p>
      <div>{action}</div>
    </div>
  );
}
