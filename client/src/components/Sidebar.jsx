import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LINK_BASE = 'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium';
const LINK_INACTIVE = 'text-slate-400 hover:bg-slate-800 hover:text-primary';
const LINK_ACTIVE = 'bg-accent/10 text-accent';

export default function Sidebar({ open, onClose }) {
  const { isAdmin } = useAuth();

  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/tickets', label: 'Tickets' },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard' }] : []),
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-60 shrink-0 border-r border-slate-800 bg-card lg:static ${
          open ? 'block' : 'hidden'
        } lg:block`}
      >
        <div className="flex h-16 items-center border-b border-slate-800 px-6">
          <span className="text-lg font-bold text-white">
            Support<span className="text-accent">Desk</span>
          </span>
        </div>
        <nav className="flex flex-col gap-1 p-4">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onClose}
              className={({ isActive }) => `${LINK_BASE} ${isActive ? LINK_ACTIVE : LINK_INACTIVE}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}