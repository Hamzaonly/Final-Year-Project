import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Users, History, Shield } from 'lucide-react';

const links = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/interviews', label: 'Interviews', icon: History, end: false },
];

export default function AdminLayout() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-400">
            <Shield className="h-3.5 w-3.5" />
            Admin console
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">Platform supervision</h1>
          <p className="mt-1 max-w-2xl text-sm text-white/50">
            Review registered candidates, practice volume, and interview outcomes across Aura.
          </p>
        </div>
        <Link to="/dashboard" className="text-sm font-semibold text-teal-400 hover:text-teal-300">
          ← Back to candidate dashboard
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#151b24] p-2 shadow-sm shadow-black/40">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
                isActive
                  ? 'bg-teal-400 text-slate-950 shadow-sm'
                  : 'text-white/60 hover:bg-white/5 hover:text-teal-400'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </div>

      <Outlet />
    </div>
  );
}
