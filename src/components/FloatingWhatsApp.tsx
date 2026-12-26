import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { DiscordIcon } from './icons/DiscordIcon';
import { getConfiguredFloatingChannels, ContactChannelItem } from '../utils/storeConfig';
import { MessageSquare, X, Mail, Phone, Instagram } from 'lucide-react';

export const FloatingWhatsApp: React.FC = () => {
  const { settings, currentView } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Hide in admin view
  if (currentView === 'admin') return null;

  const channels = getConfiguredFloatingChannels(settings);

  // If no contact channel has been configured in Admin, hide completely
  if (channels.length === 0) return null;

  const renderChannelIcon = (id: ContactChannelItem['id'], white = false) => {
    switch (id) {
      case 'whatsapp':
        return <WhatsAppIcon className={`w-5 h-5 ${white ? 'fill-white text-white' : 'text-[#25D366]'}`} />;
      case 'instagram':
        return <Instagram className={`w-4 h-4 ${white ? 'text-white' : 'text-pink-600'}`} />;
      case 'discord':
        return <DiscordIcon className={`w-4 h-4 ${white ? 'fill-white text-white' : 'text-[#5865F2]'}`} />;
      case 'email':
        return <Mail className={`w-4 h-4 ${white ? 'text-white' : 'text-neutral-700'}`} />;
      case 'landline':
        return <Phone className={`w-4 h-4 ${white ? 'text-white' : 'text-neutral-700'}`} />;
    }
  };

  // Single configured channel -> direct action button
  if (channels.length === 1) {
    const channel = channels[0];
    const btnColorClass =
      channel.id === 'whatsapp'
        ? 'bg-[#25D366] hover:bg-[#20bd5a] shadow-emerald-900/20'
        : channel.id === 'discord'
        ? 'bg-[#5865F2] hover:bg-[#4752c4] shadow-indigo-900/20'
        : 'bg-neutral-900 hover:bg-neutral-800 shadow-neutral-900/25';

    return (
      <aside
        aria-label={`Fale conosco via ${channel.label}`}
        className="fixed bottom-5 right-5 z-30 flex items-center group select-none"
      >
        <span className="mr-3 px-3 py-1.5 rounded-xl bg-neutral-900/95 text-white text-xs font-semibold shadow-lg opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none hidden sm:inline-block whitespace-nowrap translate-x-2 group-hover:translate-x-0">
          Fale Conosco · {channel.label}
        </span>

        <a
          href={channel.href}
          target={channel.external ? '_blank' : undefined}
          rel={channel.external ? 'noopener noreferrer' : undefined}
          id="btn-floating-contact-single"
          aria-label={`Fale conosco via ${channel.label}`}
          title={`${channel.label}: ${channel.sublabel}`}
          className={`w-12 h-12 rounded-full text-white flex items-center justify-center shadow-lg transition-transform duration-200 hover:scale-105 active:scale-95 ring-4 ring-white/70 ${btnColorClass}`}
        >
          {renderChannelIcon(channel.id, true)}
        </a>
      </aside>
    );
  }

  // Multiple configured channels -> dynamic "Fale Conosco" popout menu
  return (
    <aside
      ref={containerRef}
      aria-label="Fale Conosco"
      className="fixed bottom-5 right-5 z-30 flex flex-col items-end gap-2.5 select-none"
    >
      {isOpen && (
        <div
          role="menu"
          className="w-60 bg-white/98 backdrop-blur-md p-2.5 rounded-2xl shadow-xl border border-neutral-200 flex flex-col gap-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <span className="text-[11px] font-bold text-neutral-500 px-2.5 pt-1 pb-1.5 border-b border-neutral-100">
            Fale Conosco
          </span>

          {channels.map((channel) => (
            <a
              key={channel.id}
              href={channel.href}
              role="menuitem"
              target={channel.external ? '_blank' : undefined}
              rel={channel.external ? 'noopener noreferrer' : undefined}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-neutral-100 text-neutral-900 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center shrink-0">
                {renderChannelIcon(channel.id, false)}
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-neutral-900 leading-tight">
                  {channel.label}
                </span>
                <span className="block text-[11px] text-neutral-500 truncate">
                  {channel.sublabel}
                </span>
              </div>
            </a>
          ))}
        </div>
      )}

      <button
        type="button"
        id="btn-floating-fale-conosco"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Fechar canais de contato' : 'Abrir Fale Conosco'}
        className="h-12 px-4 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-95 cursor-pointer ring-4 ring-white/70 whitespace-nowrap"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4 text-white" />
            <span>Fechar</span>
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4 text-white" />
            <span>Fale Conosco</span>
          </>
        )}
      </button>
    </aside>
  );
};
