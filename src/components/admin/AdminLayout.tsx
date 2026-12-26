import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { AdminDashboard } from './AdminDashboard';
import { AdminProducts } from './AdminProducts';
import { AdminStock } from './AdminStock';
import { AdminOrders } from './AdminOrders';
import { AdminNotifications } from './AdminNotifications';
import { AdminCsv } from './AdminCsv';
import { AdminSettings } from './AdminSettings';
import { AdminCategories } from './AdminCategories';
import { cleanTextField } from '../../utils/storeConfig';
import { BrandLogo } from '../BrandLogo';
import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  Boxes,
  ClipboardList,
  Bell,
  FileSpreadsheet,
  Settings,
  ArrowLeft,
  LogOut,
  Cloud,
  Check,
  Loader2
} from 'lucide-react';

export type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'stock'
  | 'orders'
  | 'notifications'
  | 'csv'
  | 'settings';

export const AdminLayout: React.FC = () => {
  const {
    setCurrentView,
    logoutAdmin,
    orders,
    lowStockProducts,
    outOfStockProducts,
    unreadNotificationsCount,
    settings,
    isFirebaseAdmin,
    firebaseUser,
    loginAdminWithGoogle,
    syncLocalStateToCloud
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [stockSearchTarget, setStockSearchTarget] = useState<string>('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleConnectGoogleAndSync = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    const loginRes = await loginAdminWithGoogle();
    if (!loginRes.success) {
      setSyncBusy(false);
      if (loginRes.error) setSyncMessage(loginRes.error);
      return;
    }
    const syncRes = await syncLocalStateToCloud();
    setSyncBusy(false);
    setSyncMessage(syncRes.message);
    setTimeout(() => setSyncMessage(null), 5000);
  };

  const handleManualCloudSync = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    const res = await syncLocalStateToCloud();
    setSyncBusy(false);
    setSyncMessage(res.message);
    setTimeout(() => setSyncMessage(null), 4000);
  };

  const storeName = cleanTextField(settings.storeName) || 'Counter';
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pendente').length;
  const totalCriticalStock = lowStockProducts.length + outOfStockProducts.length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: string;
  }[] = [
    {
      id: 'dashboard',
      label: 'Resumo',
      icon: <LayoutDashboard className="w-4 h-4" />
    },
    {
      id: 'products',
      label: 'Produtos',
      icon: <ShoppingBag className="w-4 h-4" />
    },
    {
      id: 'categories',
      label: 'Categorias',
      icon: <Layers className="w-4 h-4" />
    },
    {
      id: 'stock',
      label: 'Estoque',
      icon: <Boxes className="w-4 h-4" />,
      badge: totalCriticalStock > 0 ? totalCriticalStock : undefined,
      badgeColor:
        outOfStockProducts.length > 0 ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
    },
    {
      id: 'orders',
      label: 'Pedidos',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      badgeColor: 'bg-rose-600 text-white'
    },
    {
      id: 'notifications',
      label: 'Mensagens',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
      badgeColor: 'bg-neutral-900 text-white'
    },
    {
      id: 'csv',
      label: 'Backup & CSV',
      icon: <FileSpreadsheet className="w-4 h-4" />
    },
    {
      id: 'settings',
      label: 'Configurações',
      icon: <Settings className="w-4 h-4" />
    }
  ];

  return (
    <div className="min-h-screen bg-neutral-100/70 text-neutral-800">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4">
            {/* Left: Counter Logo + Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-3 cursor-pointer group shrink-0 text-left"
            >
              <BrandLogo
                alt={`Logo ${storeName}`}
                sizeClass="w-10 h-10"
                radiusClass="rounded-lg"
              />
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-extrabold tracking-tight text-neutral-900 whitespace-nowrap">
                  {storeName}
                </span>
                <span className="text-xs font-medium text-neutral-400 hidden sm:inline whitespace-nowrap">
                  · Painel Administrativo
                </span>
              </div>
            </button>

            {/* Right: Return to Store & Lock Session */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCurrentView('catalog')}
                id="btn-back-to-catalog"
                className="h-9 px-3.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Voltar à Loja</span>
              </button>

              <button
                type="button"
                onClick={logoutAdmin}
                id="btn-admin-logout"
                title="Bloquear acesso ao painel"
                aria-label="Sair do painel administrativo"
                className="h-9 px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Navegação do painel administrativo"
          className="border-t border-neutral-200/80 bg-neutral-50/90"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-1.5 overflow-x-auto py-2 scrollbar-none">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  id={`btn-admin-tab-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-200/70'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                        activeTab === item.id
                          ? 'bg-white text-neutral-900'
                          : item.badgeColor || 'bg-neutral-200 text-neutral-800'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </nav>
      </header>

      {/* Main Admin Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Permanent Cloud Sync Notice (Admin Only) */}
        {!isFirebaseAdmin ? (
          <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-neutral-900">
                  Conecte sua conta Google para publicar alterações permanentemente
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                  {syncMessage ||
                    'Com a conta Google conectada, produtos e configurações ficam salvos na nuvem para todos os visitantes da loja.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-admin-connect-cloud"
              onClick={handleConnectGoogleAndSync}
              disabled={syncBusy}
              className="h-9 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-60"
            >
              {syncBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{syncBusy ? 'Conectando...' : 'Conectar Google e Publicar'}</span>
            </button>
          </div>
        ) : (
          <div className="bg-white border border-neutral-200/80 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 text-xs text-neutral-600 min-w-0">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">
                {syncMessage || (
                  <>
                    Salvamento permanente ativo na nuvem
                    {firebaseUser?.email ? ` (${firebaseUser.email})` : ''}.
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              id="btn-admin-sync-now"
              onClick={handleManualCloudSync}
              disabled={syncBusy}
              className="h-8 px-3 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-60"
            >
              {syncBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{syncBusy ? 'Sincronizando...' : 'Sincronizar tudo agora'}</span>
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <AdminDashboard onNavigateToTab={(tab) => setActiveTab(tab as AdminTab)} />
        )}
        {activeTab === 'products' && (
          <AdminProducts
            onNavigateToStock={(productName) => {
              setStockSearchTarget(productName || '');
              setActiveTab('stock');
            }}
          />
        )}
        {activeTab === 'categories' && <AdminCategories />}
        {activeTab === 'stock' && <AdminStock initialSearchTerm={stockSearchTarget} />}
        {activeTab === 'orders' && <AdminOrders />}
        {activeTab === 'notifications' && <AdminNotifications />}
        {activeTab === 'csv' && <AdminCsv />}
        {activeTab === 'settings' && (
          <AdminSettings onNavigateToTab={(tab) => setActiveTab(tab as AdminTab)} />
        )}
      </main>
    </div>
  );
};
