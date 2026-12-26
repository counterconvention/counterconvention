import React from 'react';
import { useStore } from '../context/StoreContext';
import { ShoppingBag, X, ArrowRight } from 'lucide-react';

export const RealTimeOrderToast: React.FC = () => {
  const {
    latestNewOrder,
    dismissLatestOrder,
    setCurrentView,
    isAdminAuthenticated,
    isCartOpen
  } = useStore();

  // Only show operational real-time order alerts to authenticated admins,
  // and never overlap the open checkout drawer.
  if (!latestNewOrder || !isAdminAuthenticated || isCartOpen) {
    return null;
  }

  const handleOpenAdminOrders = () => {
    setCurrentView('admin');
    dismissLatestOrder();
  };

  return (
    <div className="fixed bottom-5 left-5 z-40 max-w-sm w-[calc(100vw-2.5rem)] animate-in slide-in-from-bottom-5 duration-200">
      <div className="bg-neutral-950 text-white rounded-2xl p-4 shadow-2xl border border-neutral-800 flex items-start gap-3.5 relative">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0 mt-0.5">
          <ShoppingBag className="w-5 h-5" />
        </div>

        <div className="flex-1 min-w-0 pr-6">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-emerald-400">
              Novo pedido recebido
            </span>
            <span className="text-xs text-neutral-400 font-mono tabular-nums">
              #{latestNewOrder.id}
            </span>
          </div>

          <h4 className="text-sm font-bold text-white mt-1 truncate">
            {latestNewOrder.customer.name}
          </h4>

          <p className="text-xs text-neutral-300 mt-0.5 tabular-nums">
            {latestNewOrder.items.length} {latestNewOrder.items.length === 1 ? 'item' : 'itens'} · Total:{' '}
            <strong className="text-white font-bold">
              R$ {latestNewOrder.total.toFixed(2).replace('.', ',')}
            </strong>
          </p>

          <div className="flex items-center gap-3 mt-2.5">
            <button
              type="button"
              onClick={handleOpenAdminOrders}
              className="text-xs font-semibold text-white hover:text-neutral-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Ver no Painel</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-neutral-600" aria-hidden="true">·</span>
            <span className="text-[11px] text-neutral-400 truncate">
              {latestNewOrder.customer.deliveryMethod}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissLatestOrder}
          aria-label="Fechar aviso"
          className="absolute top-3 right-3 text-neutral-400 hover:text-white p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
