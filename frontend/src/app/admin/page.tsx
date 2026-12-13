'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader } from '@/components/ui';

export default function AdminPage() {
  const { activeTenantId, hasPermission } = useAuth();
  const [roles, setRoles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    if (hasPermission('rbac:manage')) {
      apiFetch<any[]>('/rbac/roles').then(setRoles).catch(() => {});
    }
    if (hasPermission('users:manage')) {
      apiFetch<any>('/users').then((r) => setUsers(r.items || [])).catch(() => {});
    }
    if (hasPermission('audit:read')) {
      apiFetch<any[]>('/audit-logs').then(setLogs).catch(() => {});
    }
  }, [activeTenantId]);

  const downloadReport = async (ext: 'csv' | 'xlsx' | 'pdf') => {
    const { accessToken, tenantId } = getStoredTokens();
    const res = await fetch(`${getApiBaseUrl()}/reports/export/${ext}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'x-tenant-id': tenantId || activeTenantId,
      },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `articles-report.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex items-center justify-between">
          <h1 className="text-base font-bold">Reports & Analytics Export</h1>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => void downloadReport('csv')}>
              Export CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => void downloadReport('xlsx')}>
              Export Excel
            </Button>
            <Button size="sm" variant="outline" onClick={() => void downloadReport('pdf')}>
              Export PDF
            </Button>
          </div>
        </CardHeader>
      </Card>

      {roles.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Dynamic Roles & Permissions Matrix</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {roles.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold">
                    {r.name} ({r.nameFa})
                  </span>
                  <Badge tone="info">{r.code}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.rolePermissions.map((rp: any) => (
                    <Badge key={rp.permission.id} tone="neutral">
                      {rp.permission.code}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {users.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Users Management</h2>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 text-start">Email</th>
                  <th className="py-2 text-start">Name</th>
                  <th className="py-2 text-start">Roles</th>
                  <th className="py-2 text-start">Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 font-mono">{u.email}</td>
                    <td className="py-2">
                      {u.firstName} {u.lastName}
                    </td>
                    <td className="py-2">{u.userRoles.map((ur: any) => ur.role.code).join(', ')}</td>
                    <td className="py-2">
                      <Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {logs.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Audit Logs</h2>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            {logs.slice(0, 20).map((l) => (
              <div key={l.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                <span>
                  <strong>{l.action}</strong> ({l.entityType}) — {l.user?.email || 'System'}
                </span>
                <span className="font-mono text-slate-400">{l.createdAt}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
