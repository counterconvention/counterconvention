import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { NotificationPopover } from './NotificationPopover';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { DiscordIcon } from './icons/DiscordIcon';
import {
  getWhatsAppUrl,
  getWhatsAppDisplay,
  getInstagramUrl,
  getInstagramHandle,
  getDiscordUrl,
  cleanTextField,
  isBannerConfigured
} from '../utils/storeConfig';
import { BrandLogo } from './BrandLogo';
import { Bell, ShoppingBag, LayoutDashboard } from 'lucide-react';

export const Header: React.FC = () => {
  const {
    settings,
    cartCount,
    cartTotal,
    setIsCartOpen,
    unreadNotificationsCount,
    notifications,
    setCurrentView,
    isAdminAuthenticated
  } = useStore();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const storeName = cleanTextField(settings.storeName) || 'Counter';
  const waDirectUrl = getWhatsAppUrl(
    settings,
    `Olá! Estou visitando a ${storeName} e gostaria de mais informações sobre os produtos.`
  );
  const instagramUrl = getInstagramUrl(settings);
  const instagramHandle = getInstagramHandle(settings);
  const discordUrl = getDiscordUrl(settings);

  const showBanner = isBannerConfigured(settings);

  return (
    <>
      {/* Dynamic Announcement Banner (shown ONLY after configured in Admin) */}
      {showBanner && (
        <div
          id="store-top-banner"
          className="bg-neutral-950 text-white text-xs py-2 px-4 text-center font-medium tracking-wide border-b border-neutral-800"
        >
          <span>{cleanTextField(settings.bannerText)}</span>
        </div>
      )}

      {/* Main Header Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4 sm:gap-8">
            {/* Left: Counter Logo Emblem + Wordmark */}
            <button
              type="button"
              onClick={() => setCurrentView('catalog')}
              className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-neutral-900 hover:text-neutral-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 rounded-lg"
            >
              <BrandLogo
                alt={`Logo ${storeName}`}
                sizeClass="w-10 h-10"
                radiusClass="rounded-lg"
              />
              <span>{storeName}</span>
            </button>

            {/* Right: Configured Digital Channels + Notifications + Primary Cart Action */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Configured Digital Channels (text-clean links) */}
              {(waDirectUrl || instagramUrl || discordUrl) && (
                <nav
                  aria-label="Canais oficiais"
                  className="hidden md:flex items-center gap-5 mr-2 text-xs font-semibold text-neutral-600"
                >
                  {waDirectUrl && (
                    <a
                      href={waDirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      id="btn-header-whatsapp"
                      title={`WhatsApp: ${getWhatsAppDisplay(settings) || 'Atendimento'}`}
                      className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  {instagramUrl && (
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      id="btn-header-instagram"
                      title={instagramHandle ? `Instagram: @${instagramHandle}` : 'Instagram oficial'}
                      className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      <svg
                        className="w-3.5 h-3.5 fill-current text-neutral-700 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                      </svg>
                      <span>Instagram</span>
                    </a>
                  )}

                  {discordUrl && (
                    <a
                      href={discordUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      id="btn-header-discord"
                      title={`Discord: ${cleanTextField(settings.discordServerName) || 'Comunidade'}`}
                      className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      <DiscordIcon className="w-3.5 h-3.5 text-[#5865F2]" />
                      <span>Discord</span>
                    </a>
                  )}
                </nav>
              )}

              {/* Admin Quick Return (only for authenticated merchant) */}
              {isAdminAuthenticated && (
                <button
                  type="button"
                  id="btn-header-admin-return"
                  onClick={() => setCurrentView('admin')}
                  className="h-10 px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 font-medium text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-neutral-600" />
                  <span className="hidden sm:inline">Painel</span>
                </button>
              )}

              {/* Operational Notifications (only visible to authenticated admin) */}
              {isAdminAuthenticated && notifications.length > 0 && (
                <button
                  type="button"
                  id="btn-header-notifications"
                  onClick={() => setIsNotificationsOpen(true)}
                  aria-label={
                    unreadNotificationsCount > 0
                      ? `Avisos (${unreadNotificationsCount} não lidos)`
                      : 'Avisos'
                  }
                  className="h-10 px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 font-medium text-xs inline-flex items-center justify-center gap-1.5 transition-colors relative cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bell className="w-4 h-4 text-neutral-600" />
                  <span className="hidden sm:inline">Avisos</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="min-w-4 h-4 px-1 rounded-full bg-neutral-900 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
              )}

              {/* Primary Action: Shopping Bag */}
              <button
                type="button"
                id="btn-header-cart"
                onClick={() => setIsCartOpen(true)}
                aria-label={`Abrir sacola${cartCount > 0 ? ` com ${cartCount} itens` : ''}`}
                className="h-10 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Sacola</span>
                {cartCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 pl-1.5 border-l border-white/20 tabular-nums">
                    <span className="px-1.5 py-0.5 rounded-md bg-white text-neutral-900 font-bold text-[10px] leading-none">
                      {cartCount}
                    </span>
                    <span className="hidden lg:inline text-[11px] font-medium text-neutral-300">
                      R$ {cartTotal.toFixed(2).replace('.', ',')}
                    </span>
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Floating Notifications Popover */}
      <NotificationPopover
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
      />
    </>
  );
};
