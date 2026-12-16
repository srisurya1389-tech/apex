export function KpiSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#1c202c]" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-24 rounded bg-[#1c202c]" />
              <div className="h-6 w-28 rounded bg-[#232838]" />
            </div>
          </div>
          <div className="mt-3 h-5 w-full rounded bg-[#171a24]" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ heightClass = 'h-[260px]' }: { heightClass?: string }) {
  return (
    <div className={`w-full ${heightClass} rounded-lg bg-[#0d0f15] border border-[#1c202c] animate-pulse flex items-end gap-2 p-4`}>
      {Array.from({ length: 16 }).map((_, i) => (
        <div
          key={i}
          className="flex-1 rounded-t bg-[#1a1e2b]"
          style={{ height: `${30 + ((i * 19) % 60)}%` }}
        />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 w-full rounded bg-[#171a24]" />
      ))}
    </div>
  );
}
