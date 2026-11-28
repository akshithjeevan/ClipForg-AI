'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, Search } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { ProjectCard } from '../../../components/dashboard/ProjectCard';
import { apiFetch } from '../../../lib/api';
import { IProject } from '@clipforge/shared-types';

export default function MyProjectsPage() {
  const [projects, setProjects] = useState<IProject[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadProjects() {
      setLoading(true);
      const res = await apiFetch('/api/projects');
      if (res.success && res.data) {
        setProjects(res.data);
      }
      setLoading(false);
    }

    loadProjects();
  }, []);

  const filteredProjects = projects.filter((p) =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <DashboardHeader
        title="My Projects"
        subtitle="Manage all your video imports, AI generation pipelines, and exported short clips."
      />

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search projects by title..."
          className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-white placeholder-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-16 text-center">
          <div className="rounded-2xl bg-primary/10 p-4 text-primary mb-3">
            <PlusCircle className="h-8 w-8" />
          </div>
          <h3 className="text-base font-bold text-white">No projects found</h3>
          <p className="mt-1 text-xs text-muted max-w-sm mb-6">
            {searchTerm ? 'No projects match your search query.' : 'Create your first project to start turning long videos into viral clips.'}
          </p>
          <Link
            href="/dashboard/create"
            className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary-hover transition"
          >
            Create New Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredProjects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onDeleted={(deletedId) => setProjects((prev) => prev.filter((item) => item.id !== deletedId))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

