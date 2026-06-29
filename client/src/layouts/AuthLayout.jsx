import { Outlet } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-white">
            Support<span className="text-accent">Desk</span> Pro
          </h1>
          <p className="mt-1 text-sm text-slate-400">Customer Ticket Management System</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-card p-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}