import React from 'react';
import { useStore } from '../context/StoreContext';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { DiscordIcon } from './icons/DiscordIcon';
import {
  getFooterLayoutSummary,
  isGoogleMapsConfigured,
  cleanTextField,
  normalizeUrl
} from '../utils/storeConfig';
import { BrandLogo } from './BrandLogo';
import {
  Truck,
  HeartHandshake,
  ShieldCheck,
  MapPin,
  Clock,
  Mail,
  Phone,
  ExternalLink
} from 'lucide-react';

export const TrustAndFooter: React.FC = () => {
  const { settings, requestAdminAccess } = useStore();

  const storeName = cleanTextField(settings.storeName) || 'Counter';
  const tagline = cleanTextField(settings.tagline);
  const nicheDescription = cleanTextField(settings.nicheDescription);
  const address = cleanTextField(settings.address);
  const cityState = cleanTextField(settings.cityState);
  const openingHours = cleanTextField(settings.openingHours);
  const mapsUrl = isGoogleMapsConfigured(settings) ? normalizeUrl(settings.googleMapsUrl) : '';

  const layout = getFooterLayoutSummary(settings);

  const dynamicGridClass =
    layout.totalColumns === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : layout.totalColumns === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  return (
    <footer className="bg-neutral-950 text-neutral-300 border-t border-neutral-800/80">
      {/* 1. Mini Landing Page: Trust Pillars */}
      <div className="border-b border-neutral-800/80 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-neutral-900 text-neutral-200 border border-neutral-800 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5 text-neutral-200" />
              </div>
              <div>
                <h3 className="font-sans font-semibold text-white text-sm sm:text-base">
                  Envio com Rastreio
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1 leading-relaxed">
                  Pedidos conferidos com cuidado e enviados para todo o Brasil com código de acompanhamento.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-neutral-900 text-neutral-200 border border-neutral-800 flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5 text-neutral-200" />
              </div>
              <div>
                <h3 className="font-sans font-semibold text-white text-sm sm:text-base">
                  Atendimento Direto
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1 leading-relaxed">
                  Suporte para tirar dúvidas sobre disponibilidade, tamanhos e acompanhamento do pedido.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-neutral-900 text-neutral-200 border border-neutral-800 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-neutral-200" />
              </div>
              <div>
                <h3 className="font-sans font-semibold text-white text-sm sm:text-base">
                  Compra Transparente
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1 leading-relaxed">
                  Resumo detalhado do pedido, código de controle exclusivo e garantia de troca.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Dynamic Brand, Channels, Direct Contacts & Location Section */}
      <div className="py-10 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {layout.configuredSectionCount === 0 ? (
          /* Balanced minimalist brand showcase when no channels/contacts are configured yet */
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <BrandLogo
                alt={`Logo ${storeName}`}
                sizeClass="w-12 h-12"
                radiusClass="rounded-xl"
                borderClass="border border-neutral-800"
              />
              <div>
                <h3 className="font-sans font-bold text-white text-lg tracking-tight">
                  {storeName}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {nicheDescription || tagline || 'Loja e catálogo versátil multissegmento'}
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-400 max-w-md sm:text-right leading-relaxed">
              Disponibilidade atualizada em tempo real. Monte sua sacola e acompanhe seu pedido com o código exclusivo gerado na finalização.
            </p>
          </div>
        ) : (
          /* Adaptive multi-column layout matching exactly what is configured */
          <div className={`grid ${dynamicGridClass} gap-8 lg:gap-10`}>
            {/* Column 1: Brand Identity */}
            <div className="space-y-3">
              <div className="flex items-center gap-3.5">
                <BrandLogo
                  alt={`Logo ${storeName}`}
                  sizeClass="w-11 h-11"
                  radiusClass="rounded-xl"
                  borderClass="border border-neutral-800"
                />
                <h3 className="font-sans font-bold text-white text-lg tracking-tight">
                  {storeName}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                {nicheDescription || tagline || 'Loja e catálogo versátil multissegmento'}
              </p>
            </div>

            {/* Column 2 (Dynamic): Canais Digitais */}
            {layout.hasDigitalChannels && (
              <div className="space-y-3">
                <h4 className="font-semibold text-white text-sm">
                  Canais Digitais
                </h4>
                <div className="space-y-2.5 text-xs">
                  {layout.digitalChannels.map((channel) => (
                    <a
                      key={channel.id}
                      href={channel.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 text-neutral-300 hover:text-white transition-colors p-2.5 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-800"
                    >
                      <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                        {channel.id === 'whatsapp' && (
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                        )}
                        {channel.id === 'instagram' && (
                          <svg
                            className="w-4 h-4 fill-current text-pink-400"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                          </svg>
                        )}
                        {channel.id === 'discord' && (
                          <DiscordIcon className="w-4 h-4 text-[#5865F2]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block font-semibold text-white">{channel.label}</span>
                        <span className="text-neutral-400 truncate block">{channel.sublabel}</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Column 3 (Dynamic): Contatos Diretos */}
            {layout.hasDirectContacts && (
              <div className="space-y-3">
                <h4 className="font-semibold text-white text-sm">
                  Contatos Diretos
                </h4>
                <div className="space-y-2.5 text-xs">
                  {layout.directContacts.map((contact) => (
                    <a
                      key={contact.id}
                      href={contact.href}
                      className="flex items-center gap-3 text-neutral-300 hover:text-white transition-colors p-2.5 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-800"
                    >
                      <div className="w-8 h-8 rounded-lg bg-neutral-800 text-neutral-300 flex items-center justify-center shrink-0">
                        {contact.id === 'email' ? (
                          <Mail className="w-4 h-4" />
                        ) : (
                          <Phone className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block font-semibold text-white">{contact.label}</span>
                        <span className="text-neutral-400 truncate block">{contact.sublabel}</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Column 4 (Dynamic): Ponto de Atendimento */}
            {layout.hasLocation && (
              <div className="space-y-3">
                <h4 className="font-semibold text-white text-sm">
                  Ponto de Atendimento
                </h4>

                <div className="p-4 rounded-xl bg-neutral-900/90 border border-neutral-800 space-y-3 text-xs">
                  {(address || cityState) && (
                    <div className="space-y-1">
                      {address && (
                        <p className="text-neutral-200 font-medium leading-snug">{address}</p>
                      )}
                      {cityState && (
                        <p className="text-neutral-400 text-[11px]">{cityState}</p>
                      )}
                    </div>
                  )}

                  {openingHours && (
                    <div
                      className={`flex items-start gap-2 text-neutral-400 text-[11px] ${
                        address || cityState ? 'pt-2.5 border-t border-neutral-800' : ''
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-500" />
                      <span>{openingHours}</span>
                    </div>
                  )}

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      id="btn-google-maps-footer"
                      className="w-full py-2.5 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Abrir no Google Maps</span>
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Copyright Bar */}
      <div className="border-t border-neutral-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 text-center text-xs text-neutral-500 flex items-center justify-center">
          <button
            type="button"
            id="btn-footer-admin-access"
            onClick={requestAdminAccess}
            className="text-neutral-400 hover:text-neutral-200 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-sm"
            title="Acesso Administrativo"
          >
            © {new Date().getFullYear()} {storeName}. Todos os direitos reservados.
          </button>
        </div>
      </div>
    </footer>
  );
};
