import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  isInstagramConfigured,
  getInstagramHandle,
  getInstagramUrl,
  getConfiguredInstagramPosts,
  cleanTextField
} from '../utils/storeConfig';
import { BrandLogo } from './BrandLogo';
import { ExternalLink, CheckCircle2, ImageOff } from 'lucide-react';

export const InstagramSection: React.FC = () => {
  const { settings, products, setSelectedProduct } = useStore();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Render ONLY after Instagram is enabled and configured in Admin Settings
  if (!isInstagramConfigured(settings)) {
    return null;
  }

  const handle = getInstagramHandle(settings);
  const profileUrl = getInstagramUrl(settings);
  const configuredPosts = getConfiguredInstagramPosts(settings);
  const storeName = cleanTextField(settings.storeName) || 'Counter';
  const bio = cleanTextField(settings.instagramBio);
  const followers = cleanTextField(settings.instagramFollowers);
  const postsCount = settings.instagramPostsCount && settings.instagramPostsCount > 0
    ? settings.instagramPostsCount
    : 0;

  const gridColsClass =
    configuredPosts.length === 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : configuredPosts.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : configuredPosts.length === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4';

  const cardAspectClass =
    configuredPosts.length === 2 ? 'aspect-[4/3]' : 'aspect-square';

  return (
    <section
      aria-label="Instagram oficial"
      className="py-10 sm:py-12 bg-white border-t border-neutral-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Profile Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-neutral-50 border border-neutral-200/80">
          <div className="flex items-center gap-4 min-w-0">
            <BrandLogo
              alt={`Logo ${storeName}`}
              sizeClass="w-12 h-12"
              radiusClass="rounded-xl"
            />

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="font-sans text-base font-bold text-neutral-900 truncate">
                  {handle ? `@${handle}` : storeName}
                </h2>
                <CheckCircle2 className="w-4 h-4 text-neutral-700 shrink-0" aria-hidden="true" />
                {(postsCount > 0 || followers) && (
                  <div className="flex items-center gap-2 text-xs text-neutral-500 tabular-nums">
                    {postsCount > 0 && (
                      <span>
                        <strong className="text-neutral-900 font-semibold">{postsCount}</strong> publicações
                      </span>
                    )}
                    {postsCount > 0 && followers && <span aria-hidden="true">·</span>}
                    {followers && (
                      <span>
                        <strong className="text-neutral-900 font-semibold">{followers}</strong> seguidores
                      </span>
                    )}
                  </div>
                )}
              </div>

              {bio && (
                <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl whitespace-pre-line leading-relaxed">
                  {bio}
                </p>
              )}
            </div>
          </div>

          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="btn-instagram-follow"
              className="h-10 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors shrink-0 whitespace-nowrap"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              <span>Seguir no Instagram</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-75" />
            </a>
          )}
        </div>

        {/* Gallery Grid — rendered ONLY when posts have been added in Admin */}
        {configuredPosts.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-sans text-base sm:text-lg font-bold text-neutral-900">
                Galeria do Instagram
              </h3>
              {profileUrl && (
                <a
                  href={profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 transition-colors"
                >
                  <span>Ver perfil completo</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className={`grid ${gridColsClass} gap-3 sm:gap-4`}>
              {configuredPosts.map((post) => {
                const linkedProduct = post.productId
                  ? products.find((p) => p.id === post.productId)
                  : undefined;
                const isBroken = failedImages[post.id];

                const cardInner = (
                  <>
                    {isBroken ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-100 text-neutral-400 p-4 text-center gap-2">
                        <ImageOff className="w-6 h-6" />
                        <span className="text-xs font-medium text-neutral-500 line-clamp-2">
                          {post.caption || 'Publicação Instagram'}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={post.imageUrl}
                        alt={post.caption || `Publicação de ${storeName}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [post.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/80 via-neutral-950/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3.5 text-left text-white">
                      {post.caption && (
                        <p className="text-xs line-clamp-2 text-neutral-100 font-medium leading-snug">
                          {post.caption}
                        </p>
                      )}
                      <span className="text-[11px] font-semibold text-neutral-300 mt-1.5 inline-flex items-center gap-1">
                        {linkedProduct ? 'Ver produto' : 'Abrir no Instagram'}
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </>
                );

                if (linkedProduct) {
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setSelectedProduct(linkedProduct)}
                      className={`group relative ${cardAspectClass} rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/80 hover:border-neutral-300 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900`}
                    >
                      {cardInner}
                    </button>
                  );
                }

                return (
                  <a
                    key={post.id}
                    href={profileUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group relative ${cardAspectClass} rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/80 hover:border-neutral-300 transition-all block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900`}
                  >
                    {cardInner}
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
