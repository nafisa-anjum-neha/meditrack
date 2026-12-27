import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  UserRound,
} from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from "../../hooks/useNotifications";
import { NAV } from "./nav";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { CommandPalette, type CommandItem } from "../ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useTheme } from "../ui/toaster";
import { formatRelative } from "../../lib/format";
import { cn } from "../../lib/utils";

interface TopbarProps {
  onMenuClick: () => void;
}

function initials(first?: string, last?: string): string {
  return `${(first ?? "").charAt(0)}${(last ?? "").charAt(0)}`.toUpperCase() || "?";
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { data: unread } = useUnreadCount();
  const { data: recent } = useNotifications({ page: 0, size: 6 });
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands = useMemo<CommandItem[]>(() => {
    if (!user) return [];
    const navCommands: CommandItem[] = NAV[user.role].map((item) => ({
      id: `nav-${item.to}`,
      label: item.label,
      group: "Navigate",
      icon: item.icon,
      run: () => navigate(item.to),
    }));
    const actionCommands: CommandItem[] = [
      {
        id: "action-profile",
        label: "Open profile",
        group: "Actions",
        icon: UserRound,
        run: () => navigate("/app/profile"),
      },
      {
        id: "action-notifications",
        label: "View notifications",
        group: "Actions",
        icon: Bell,
        run: () => navigate("/app/notifications"),
      },
      {
        id: "action-theme",
        label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme",
        group: "Actions",
        icon: theme === "dark" ? Sun : Moon,
        run: toggle,
      },
      {
        id: "action-logout",
        label: "Sign out",
        group: "Actions",
        icon: LogOut,
        run: () => {
          void logout().then(() => navigate("/login"));
        },
      },
    ];
    return [...navCommands, ...actionCommands];
  }, [user, navigate, theme, toggle, logout]);

  const notifications = recent?.content ?? [];
  const unreadCount = unread?.count ?? 0;

  function openNotification(notification: (typeof notifications)[number]): void {
    if (!notification.read) markRead.mutate(notification.id);
    if (notification.link) navigate(notification.link);
    else navigate("/app/notifications");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <Menu />
      </Button>

      {/* Search / command palette trigger */}
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="hidden h-9 w-full max-w-xs items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-muted sm:flex md:max-w-sm"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          className="sm:hidden"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search"
        >
          <Search />
        </Button>

        <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
          {theme === "dark" ? <Sun /> : <Moon />}
        </Button>

        {/* Notification bell */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
              <Bell />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0" align="end">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">Notifications</p>
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                disabled={unreadCount === 0}
                className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-400"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            </div>
            <div className="mt-scroll max-h-80 overflow-y-auto p-1.5">
              {notifications.length === 0 && (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  You're all caught up 🎉
                </p>
              )}
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => openNotification(n)}
                  className={cn(
                    "flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted",
                    !n.read && "bg-brand-50/70 hover:bg-brand-50 dark:bg-brand-950/40 dark:hover:bg-brand-950/60",
                  )}
                >
                  <span className="flex items-center gap-2">
                    {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-brand-500" />}
                    <span className="flex-1 truncate text-sm font-medium">{n.title}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {formatRelative(n.createdAt)}
                    </span>
                  </span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{n.message}</span>
                </button>
              ))}
            </div>
            <div className="border-t border-border p-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-center"
                onClick={() => navigate("/app/notifications")}
              >
                View all notifications
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-1 flex items-center gap-2 rounded-full outline-none ring-ring/40 focus-visible:ring-2"
              aria-label="Account menu"
            >
              <Avatar className="size-9">
                <AvatarFallback>{initials(user?.firstName, user?.lastName)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-medium text-foreground">{user?.firstName} {user?.lastName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              {user && <Badge className="mt-1.5">{user.role}</Badge>}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/app/profile")}>
              <UserRound /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate("/app/notifications")}>
              <Bell /> Notifications
              {unreadCount > 0 && (
                <Badge variant="destructive" className="ml-auto px-1.5 py-0 text-[10px]">
                  {unreadCount}
                </Badge>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onSelect={() => {
                void logout().then(() => navigate("/login"));
              }}
            >
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
    </header>
  );
}
