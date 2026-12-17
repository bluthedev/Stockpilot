"use client";

import { FileText } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/components/providers/store-provider";
import { SettingsNav } from "@/components/settings/settings-nav";

export default function AuditLogsPage() {
  const { state } = useStore();

  return (
    <AppShell title="Audit Logs" subtitle="Immutable trail of sales, voids, stock adjustments, and business changes">
      <SettingsNav />
      {state.auditLogs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No audit events yet"
          description="Important stock and financial actions will appear here automatically."
        />
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {state.auditLogs.map((log) => (
              <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="brand" className="font-mono">
                      {log.action}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {new Date(log.created_at).toLocaleString("en-NG")}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">
                    {JSON.stringify(log.metadata)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </AppShell>
  );
}
