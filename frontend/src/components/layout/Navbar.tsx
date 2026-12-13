import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck, Ticket, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Navbar(): React.ReactElement {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#1B2131] text-[#FF5A3C] border border-[#FF5A3C]/40'
        : 'text-[#F6F4EE]/75 hover:text-[#F6F4EE] hover:bg-[#1B2131]/60'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0D14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#F6F4EE]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5A3C] text-[#0B0D14] shadow-lg shadow-[#FF5A3C]/25">
            <Ticket className="h-5 w-5" />
          </span>
          <span>TicketLedger</span>
        </Link>

        <nav className="flex items-center gap-2">
          <NavLink to="/" className={navLinkClass} end>
            Stage
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/events" className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#F5B942]" />
                    Admin
                  </span>
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-[#141824] px-3 py-1.5 text-xs sm:flex">
                <UserIcon className="h-3.5 w-3.5 text-[#2EE59D]" />
                <span className="font-medium text-[#F6F4EE]">{user.name}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular uppercase text-[10px] text-[#F5B942]">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#141824] px-3 py-1.5 text-sm font-medium text-[#F6F4EE] transition hover:border-[#FF5A3C]/60 hover:text-[#FF5A3C]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-lg bg-[#FF5A3C] px-4 py-1.5 text-sm font-semibold text-[#0B0D14] transition hover:bg-[#ff7157]"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
