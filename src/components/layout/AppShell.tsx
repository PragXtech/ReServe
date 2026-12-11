import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  ClipboardList,
  Compass,
  Gift,
  HandHeart,
  HelpCircle,
  History,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  MapPin,
  Menu,
  MessageSquareHeart,
  Navigation,
  Package,
  PackageCheck,
  PlusCircle,
  Radio,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { getDashboardPathForRole, getRoleLabel, useReServe } from '../../context/ReServeContext';
import { DEFAULT_DONOR_AVATAR } from '../../data/demoData';
import type { UserRole } from '../../types/reserve';
import { ReServeAIAssistant } from '../shared/ReServeAIAssistant';
import { ReServeLogo } from '../shared/ReServeLogo';

interface SidebarItem {
  label: string;
  to: string;
  tabKey?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

function getRoleSidebarItems(
  role: UserRole,
  counts: { cartCount: number; pendingRequests: number; activeOrders: number },
): SidebarItem[] {
  switch (role) {
    case 'donor':
      return [
        { label: 'Overview', to: '/dashboard/donor?tab=overview', tabKey: 'overview', icon: LayoutDashboard },
        { label: 'Create Donation', to: '/dashboard/donor?tab=create', tabKey: 'create', icon: PlusCircle },
        { label: 'My Donations', to: '/dashboard/donor?tab=donations', tabKey: 'donations', icon: HandHeart },
        { label: 'Sell Food', to: '/dashboard/donor?tab=sell', tabKey: 'sell', icon: Store },
        {
          label: 'Orders',
          to: '/dashboard/donor?tab=orders',
          tabKey: 'orders',
          icon: ShoppingBag,
          badge: counts.activeOrders > 0 ? counts.activeOrders : undefined,
        },
        { label: 'Delivery Tracking', to: '/dashboard/donor?tab=tracking', tabKey: 'tracking', icon: Truck },
        { label: 'Rewards', to: '/dashboard/donor?tab=rewards', tabKey: 'rewards', icon: Award },
        { label: 'Profile', to: '/dashboard/donor?tab=profile', tabKey: 'profile', icon: User },
        { label: 'Settings', to: '/settings', icon: Settings },
      ];

    case 'ngo':
      return [
        { label: 'Overview', to: '/dashboard/ngo?tab=overview', tabKey: 'overview', icon: LayoutDashboard },
        { label: 'Food Requirements', to: '/dashboard/ngo?tab=requirements', tabKey: 'requirements', icon: ClipboardList },
        { label: 'Available Donations', to: '/dashboard/ngo?tab=available', tabKey: 'available', icon: Package },
        { label: 'Matched Donations', to: '/dashboard/ngo?tab=matched', tabKey: 'matched', icon: Layers },
        { label: 'Delivery Tracking', to: '/dashboard/ngo?tab=tracking', tabKey: 'tracking', icon: Truck },
        { label: 'Donor Feedback', to: '/dashboard/ngo?tab=feedback', tabKey: 'feedback', icon: MessageSquareHeart },
        { label: 'History', to: '/dashboard/ngo?tab=history', tabKey: 'history', icon: History },
        { label: 'Profile', to: '/dashboard/ngo?tab=profile', tabKey: 'profile', icon: User },
        { label: 'Settings', to: '/settings', icon: Settings },
      ];

    case 'delivery':
      return [
        { label: 'Overview', to: '/dashboard/delivery?tab=overview', tabKey: 'overview', icon: LayoutDashboard },
        {
          label: 'Available Requests',
          to: '/dashboard/delivery?tab=requests',
          tabKey: 'requests',
          icon: PackageCheck,
          badge: counts.pendingRequests > 0 ? counts.pendingRequests : undefined,
        },
        { label: 'My Deliveries', to: '/dashboard/delivery?tab=deliveries', tabKey: 'deliveries', icon: Truck },
        { label: 'Live Tracking', to: '/dashboard/delivery?tab=tracking', tabKey: 'tracking', icon: Radio },
        { label: 'Navigation', to: '/dashboard/delivery?tab=navigation', tabKey: 'navigation', icon: Navigation },
        { label: 'Earnings', to: '/dashboard/delivery?tab=earnings', tabKey: 'earnings', icon: Wallet },
        { label: 'Delivery History', to: '/dashboard/delivery?tab=history', tabKey: 'history', icon: History },
        { label: 'Profile', to: '/dashboard/delivery?tab=profile', tabKey: 'profile', icon: User },
        { label: 'Settings', to: '/settings', icon: Settings },
      ];

    case 'buyer':
      return [
        { label: 'Home', to: '/dashboard/buyer?tab=home', tabKey: 'home', icon: Home },
        { label: 'Explore Food', to: '/dashboard/buyer?tab=explore', tabKey: 'explore', icon: Compass },
        { label: 'Nearby Restaurants', to: '/dashboard/buyer?tab=restaurants', tabKey: 'restaurants', icon: MapPin },
        { label: 'Offers', to: '/dashboard/buyer?tab=offers', tabKey: 'offers', icon: Tag },
        {
          label: 'Cart',
          to: '/dashboard/buyer?tab=cart',
          tabKey: 'cart',
          icon: ShoppingCart,
          badge: counts.cartCount > 0 ? counts.cartCount : undefined,
        },
        { label: 'My Orders', to: '/dashboard/buyer?tab=orders', tabKey: 'orders', icon: ShoppingBag },
        { label: 'Order Tracking', to: '/dashboard/buyer?tab=tracking', tabKey: 'tracking', icon: Truck },
        { label: 'Rewards', to: '/dashboard/buyer?tab=rewards', tabKey: 'rewards', icon: Gift },
        { label: 'Profile', to: '/dashboard/buyer?tab=profile', tabKey: 'profile', icon: User },
        { label: 'Settings', to: '/settings', icon: Settings },
      ];
  }
}

const PUBLIC_NAV_ITEMS: SidebarItem[] = [
  { label: 'Overview', to: '/', icon: Home },
  { label: 'Community Network', to: '/community', icon: MapPin },
  { label: 'Notifications', to: '/notifications', icon: Bell },
  { label: 'Help & Support', to: '/help', icon: HelpCircle },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    isAuthenticated,
    notifications,
    deliveries,
    orders,
    cart,
    globalSearch,
    setGlobalSearch,
    logout,
    toast,
  } = useReServe();

  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const isAuthPage =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/auth/callback' ||
    location.pathname === '/reset-password';

  const currentTab = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get('tab') || (currentUser?.role === 'buyer' ? 'home' : 'overview');
  }, [location.search, currentUser?.role]);

  const unreadCount = useMemo(() => {
    const role = currentUser?.role;
    return notifications.filter((n) => !n.read && (!role || n.targetRoles.includes(role))).length;
  }, [notifications, currentUser]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const pendingRequests = useMemo(
    () => deliveries.filter((d) => d.status === 'Pending Acceptance').length,
    [deliveries],
  );
  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered').length,
    [orders],
  );

  const sidebarItems = useMemo(() => {
    if (!currentUser) return PUBLIC_NAV_ITEMS;
    return getRoleSidebarItems(currentUser.role, { cartCount, pendingRequests, activeOrders });
  }, [currentUser, cartCount, pendingRequests, activeOrders]);

  const isItemActive = (item: SidebarItem) => {
    if (item.tabKey && currentUser) {
      const dashPath = getDashboardPathForRole(currentUser.role);
      return location.pathname === dashPath && currentTab === item.tabKey;
    }
    return location.pathname === item.to;
  };

  const userAvatarSrc =
    currentUser?.avatarUrl || (currentUser?.role === 'donor' ? DEFAULT_DONOR_AVATAR : undefined);

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] text-[#10241C]">
        {children}
        {toast && <ToastBanner toast={toast} />}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#10241C] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Organized Left Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen w-[252px] bg-white border-r border-[#E5ECE8] flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-5 border-b border-[#E5ECE8] flex items-center justify-between shrink-0">
            <Link
              to={currentUser ? getDashboardPathForRole(currentUser.role) : '/'}
              className="flex items-center gap-2.5"
              onClick={() => setMobileMenuOpen(false)}
            >
              <ReServeLogo size="md" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Role Context Subtitle */}
          {currentUser && (
            <div className="px-4 pt-4 pb-2">
              <div className="rounded-xl bg-[#E8F5EE] px-3 py-2.5 border border-[#087F5B]/15">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#145A43]">
                  {getRoleLabel(currentUser.role)} Workspace
                </p>
                <p className="text-xs font-medium text-[#10241C] truncate mt-0.5">
                  {currentUser.organisationName || currentUser.name}
                </p>
              </div>
            </div>
          )}

          {/* Sidebar Nav Items */}
          <nav className="px-3 py-2.5 space-y-1 overflow-y-auto flex-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#087F5B] text-white shadow-xs'
                      : 'text-[#3F534A] hover:bg-[#E8F5EE]/75 hover:text-[#145A43]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        active ? 'text-white' : 'text-[#5A7066]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#E8F5EE] text-[#145A43]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[#E5ECE8] space-y-2 shrink-0">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-[#E8F5EE] text-[#145A43] hover:bg-[#d8eee2] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#087F5B]" />
                ReServe AI Assistant
              </button>
              <button
                type="button"
                onClick={() => {
                  void logout().then(() => navigate('/login'));
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <div className="space-y-1.5">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center px-3 py-2 rounded-xl text-xs font-semibold bg-[#087F5B] text-white hover:bg-[#145A43] transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center px-3 py-2 rounded-xl text-xs font-semibold bg-[#E8F5EE] text-[#145A43] hover:bg-[#d8eee2] transition-colors"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-[252px] flex flex-col min-h-screen">
        {/* Clean Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5ECE8] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search donations, NGOs, meals, orders..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#F6F8F7] border border-[#E5ECE8] text-[#10241C] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#087F5B]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/notifications"
              className="relative p-2 rounded-xl text-slate-600 hover:bg-[#E8F5EE] hover:text-[#145A43] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#087F5B] text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            {isAuthenticated && currentUser ? (
              <Link
                to={`${getDashboardPathForRole(currentUser.role)}?tab=profile`}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] hover:border-[#087F5B]/40 transition-colors"
              >
                {userAvatarSrc ? (
                  <img
                    src={userAvatarSrc}
                    alt={currentUser.name}
                    className="w-8 h-8 rounded-lg object-cover border border-[#E5ECE8]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-[#145A43] text-white text-xs font-display font-bold flex items-center justify-center">
                    {currentUser.avatarInitials}
                  </div>
                )}
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-[#10241C] max-w-[125px] truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-[#556960]">{getRoleLabel(currentUser.role)}</p>
                </div>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#145A43] hover:bg-[#E8F5EE] transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#087F5B] text-white hover:bg-[#145A43] transition-colors whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Slide-over ReServe AI Assistant Drawer */}
      {assistantOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/25">
          <div className="w-full max-w-md bg-white h-full shadow-xl border-l border-[#E5ECE8] p-4 flex flex-col">
            <ReServeAIAssistant onClose={() => setAssistantOpen(false)} />
          </div>
        </div>
      )}

      {toast && <ToastBanner toast={toast} />}
    </div>
  );
}

function ToastBanner({
  toast,
}: {
  toast: { id: string; text: string; tone: 'success' | 'info' | 'warning' | 'error' };
}) {
  const toneClass =
    toast.tone === 'error'
      ? 'bg-rose-700 text-white'
      : toast.tone === 'warning'
        ? 'bg-amber-600 text-white'
        : toast.tone === 'info'
          ? 'bg-[#145A43] text-white'
          : 'bg-[#087F5B] text-white';

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm">
      <div className={`${toneClass} px-4 py-3 rounded-xl shadow-lg text-sm font-medium`}>
        {toast.text}
      </div>
    </div>
  );
}
