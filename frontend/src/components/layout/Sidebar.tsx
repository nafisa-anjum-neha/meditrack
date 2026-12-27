import { useMemo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useUnreadCount } from "../../hooks/useNotifications";
import { Logo } from "./Logo";
import { NAV } from "./nav";
import { Badge } from "../ui/badge";
import { cn } from "../../lib/utils";

function isActive(pathname: string, to: string, match: string[] = []): boolean {
  if (pathname === to) return true;
  if (to === "/app/dashboard") return false;
  if (pathname.startsWith(to)) return true;
  return match.some((prefix) => pathname.startsWith(prefix));
}

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { data: unread } = useUnreadCount();
  const items = useMemo(() => (user ? NAV[user.role] : []), [user]);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card/80 backdrop-blur-md transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo to="/app/dashboard" />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="mt-2 flex-1 space-y-1 overflow-y-auto px-3 pb-6">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.to, item.match);
            const showBadge = item.to === "/app/notifications" && (unread?.count ?? 0) > 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  className={cn("size-[18px] shrink-0", active && "text-brand-600 dark:text-brand-400")}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {showBadge && (
                  <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                    {(unread?.count ?? 0) > 99 ? "99+" : unread?.count}
                  </Badge>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border px-5 py-4">
          <p className="text-xs text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{user?.email}</span>
          </p>
        </div>
      </aside>
    </>
  );
}
