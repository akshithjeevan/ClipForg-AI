'use client';

import React, { useEffect, useState } from 'react';
import { Shield, Users, Video, Scissors, CheckCircle, RefreshCw } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { StatsCard } from '../../../components/dashboard/StatsCard';
import { apiFetch } from '../../../lib/api';
import { useAuthStore } from '../../../stores/useAuthStore';

export default function AdminPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creditInput, setCreditInput] = useState<{ [key: string]: number }>({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoading(true);
    const [statsRes, usersRes] = await Promise.all([
      apiFetch('/api/admin/stats'),
      apiFetch('/api/admin/users'),
    ]);

    if (statsRes.success) setStats(statsRes.data);
    if (usersRes.success) setUsers(usersRes.data.users);
    setLoading(false);
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  const handleUpdateCredits = async (userId: string) => {
    const amount = creditInput[userId];
    if (typeof amount !== 'number') return;

    const res = await apiFetch(`/api/admin/users/${userId}/credits`, {
      method: 'PATCH',
      body: JSON.stringify({ credits: amount }),
    });

    if (res.success) {
      setActionMessage(`Updated credits for user successfully.`);
      setTimeout(() => setActionMessage(null), 3000);
      loadAdminData();
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-12 text-center text-rose-400">
        <Shield className="h-10 w-10 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Access Restricted</h2>
        <p className="text-xs mt-1">You must possess administrator privileges to access this console.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <DashboardHeader
        title="ClipForge Administration Console"
        subtitle="Platform metrics, customer accounts, and credit allocation."
        action={
          <button
            onClick={loadAdminData}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted hover:text-white transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {actionMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-400">
          {actionMessage}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatsCard
          title="Total Registered Users"
          value={stats?.overview?.totalUsers || 0}
          icon={Users}
        />
        <StatsCard
          title="Total Projects"
          value={stats?.overview?.totalProjects || 0}
          icon={Video}
        />
        <StatsCard
          title="Total Clips Generated"
          value={stats?.overview?.totalClips || 0}
          icon={Scissors}
        />
        <StatsCard
          title="System Health"
          value="Healthy"
          icon={Shield}
          change="All Systems Go"
        />
      </div>

      {/* User Management Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="p-5 border-b border-border">
          <h3 className="text-base font-bold text-white">Registered Users & Credit Management</h3>
          <p className="text-xs text-muted">Adjust subscriber credits and view roles</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-background-secondary text-muted uppercase text-[10px] border-b border-border">
              <tr>
                <th className="px-5 py-3 font-semibold">User</th>
                <th className="px-5 py-3 font-semibold">Plan</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Current Credits</th>
                <th className="px-5 py-3 font-semibold">Adjust Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-card-hover transition">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-white">{u.name}</p>
                    <p className="text-muted text-[11px]">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 capitalize text-white">{u.subscriptionPlan}</td>
                  <td className="px-5 py-3.5 capitalize text-muted">{u.role}</td>
                  <td className="px-5 py-3.5 font-mono text-primary font-bold">{u.credits} mins</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        placeholder="Mins"
                        defaultValue={u.credits}
                        onChange={(e) =>
                          setCreditInput({ ...creditInput, [u._id]: parseInt(e.target.value, 10) })
                        }
                        className="w-20 rounded-lg border border-border bg-background-secondary px-2.5 py-1 text-xs text-white"
                      />
                      <button
                        onClick={() => handleUpdateCredits(u._id)}
                        className="rounded-lg bg-primary/20 border border-primary/30 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition"
                      >
                        Set
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

