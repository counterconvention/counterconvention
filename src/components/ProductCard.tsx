import React, { useState } from 'react';
import { Product, ProductSize } from '../types';
import { useStore } from '../context/StoreContext';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { isWhatsAppConfigured, getWhatsAppUrl } from '../utils/storeConfig';
import { ShoppingBag, Check, Package } from 'lucide-react';

interface Props {
  product: Product;
  onOpenModal?: (product: Product) => void;
}

export const ProductCard: React.FC<Props> = ({ product, onOpenModal }) => {
  const { addToCart, settings, setSelectedProduct, cart } = useStore();

  const handleCardClick = () => {
    if (onOpenModal) {
      onOpenModal(product);
    } else {
      setSelectedProduct(product);
    }
  };

  const [selectedSize, setSelectedSize] = useState<ProductSize>(() => {
    const available = product.sizes.find((s) => s.quantity > 0);
    return available ? available.size : product.sizes[0]?.size || 'Único';
  });
  const [selectedColor] = useState<string>(product.colors[0] || 'Única');
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const isSingleUniqueSize =
    product.sizes.length === 0 ||
    product.sizeSystem === 'generic' ||
    product.sizes.every((s) =>
      ['único', 'unico', 'u', 'tamanho único', 'tamanho unico'].includes(
        s.size.trim().toLowerCase()
      )
    );

  const totalStock = product.sizes.reduce((acc, s) => acc + s.quantity, 0);
  const isOutOfStock = totalStock === 0;
  const isLowStock = !isOutOfStock && totalStock <= settings.lowStockThreshold;

  const selectedSizeStock =
    product.sizes.find((s) => s.size === selectedSize)?.quantity ?? 0;
  const qtyInCart =
    cart.find(
      (ci) =>
        ci.product.id === product.id &&
        ci.selectedSize === selectedSize &&
        ci.selectedColor === selectedColor
    )?.quantity ?? 0;
  const isMaxInCart = selectedSizeStock > 0 && qtyInCart >= selectedSizeStock;

  const currentPrice =
    product.isPromo && product.promoPrice ? product.promoPrice : product.salePrice;
  const installmentVal = (currentPrice / 3).toFixed(2).replace('.', ',');

  const waConfigured = isWhatsAppConfigured(settings);
  const sizePart = isSingleUniqueSize ? '' : ` no tamanho *${selectedSize}*`;
  const waMessage = `Olá! Tenho interesse no produto *${product.name}* (${product.category})${sizePart}, variação *${selectedColor}* por R$ ${currentPrice.toFixed(2).replace('.', ',')}. Está disponível?`;
  const waDirectUrl = waConfigured ? getWhatsAppUrl(settings, waMessage) : null;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock || isMaxInCart) return;
    const added = addToCart(product, selectedSize, selectedColor, 1);
    if (added) {
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 1600);
    }
  };

  const hasValidImage = Boolean(product.images[0] && product.images[0].trim() && !imgFailed);

  // Single concise status tag on image (avoid badge clutter)
  const imageTag = isOutOfStock
    ? { label: 'Esgotado', className: 'bg-neutral-900/90 text-white' }
    : product.isPromo
    ? { label: 'Oferta', className: 'bg-rose-600 text-white' }
    : isLowStock
    ? { label: `Últimas ${totalStock} un.`, className: 'bg-neutral-900/85 text-white' }
    : product.isFeatured
    ? { label: 'Destaque', className: 'bg-neutral-900/85 text-white' }
    : null;

  return (
    <article className="group bg-white rounded-2xl border border-neutral-200/80 hover:border-neutral-300 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col overflow-hidden">
      {/* Clickable Image + Details Trigger */}
      <button
        type="button"
        onClick={handleCardClick}
        aria-label={`Ver detalhes de ${product.name}`}
        className="text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-neutral-900 cursor-pointer"
      >
        <div className="relative aspect-[3/4] bg-neutral-100 overflow-hidden">
          {hasValidImage ? (
            <img
              src={product.images[0]}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-100 text-neutral-400 p-4 text-center gap-2">
              <Package className="w-8 h-8 text-neutral-300" />
              <span className="text-xs font-medium text-neutral-500 line-clamp-2">
                {product.name}
              </span>
            </div>
          )}

          {imageTag && (
            <span
              className={`absolute top-2.5 left-2.5 px-2 py-0.5 font-semibold text-[10px] tracking-wide rounded-md ${imageTag.className}`}
            >
              {imageTag.label}
            </span>
          )}
        </div>
      </button>

      {/* Content */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          {/* Clean unboxed category + color metadata */}
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 truncate">
            <span className="font-medium text-neutral-500">{product.category}</span>
            {product.colors.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{product.colors.slice(0, 2).join(', ')}</span>
              </>
            )}
          </div>

          {/* Product Name */}
          <button
            type="button"
            onClick={handleCardClick}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="font-sans text-sm sm:text-[15px] font-semibold text-neutral-900 line-clamp-1 group-hover:text-neutral-700 transition-colors">
              {product.name}
            </h3>
          </button>

          {product.fabric && (
            <p className="text-xs text-neutral-500 line-clamp-1">
              {product.fabric}
            </p>
          )}

          {/* Sizes Selector (omitted for unique size products) */}
          {!isSingleUniqueSize && (
            <div className="flex items-center gap-1 pt-1 flex-wrap">
              {product.sizes.map((s) => {
                const out = s.quantity <= 0;
                const isSelected = selectedSize === s.size;
                return (
                  <button
                    key={s.size}
                    type="button"
                    disabled={out}
                    onClick={() => setSelectedSize(s.size)}
                    title={out ? 'Tamanho esgotado' : `${s.quantity} disponíveis`}
                    className={`min-w-7 h-7 px-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-center cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 text-white'
                        : out
                        ? 'bg-neutral-100 text-neutral-300 line-through cursor-not-allowed'
                        : 'bg-neutral-50 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                    }`}
                  >
                    {s.size}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Pricing & Action Buttons */}
        <div className="pt-2.5 border-t border-neutral-100 space-y-2.5">
          <div>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-bold text-neutral-900">
                R$ {currentPrice.toFixed(2).replace('.', ',')}
              </span>
              {product.isPromo && product.promoPrice && (
                <span className="text-xs text-neutral-400 line-through">
                  R$ {product.salePrice.toFixed(2).replace('.', ',')}
                </span>
              )}
            </div>
            <span className="text-[11px] text-neutral-500 block tabular-nums">
              ou 3x de R$ {installmentVal}
            </span>
          </div>

          {waDirectUrl ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={isOutOfStock || isMaxInCart}
                title={
                  isOutOfStock
                    ? 'Produto esgotado'
                    : isMaxInCart
                    ? 'Limite de estoque atingido na sacola'
                    : 'Adicionar à sacola'
                }
                className={`h-9 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  addedSuccess
                    ? 'bg-emerald-600 text-white'
                    : isOutOfStock || isMaxInCart
                    ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-white active:scale-[0.98]'
                }`}
              >
                {addedSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Na sacola</span>
                  </>
                ) : isMaxInCart ? (
                  <span>Limite</span>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span>Sacola</span>
                  </>
                )}
              </button>

              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isOutOfStock) e.preventDefault();
                }}
                aria-disabled={isOutOfStock}
                className={`h-9 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  isOutOfStock
                    ? 'bg-neutral-100 text-neutral-400 pointer-events-none'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]'
                }`}
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-white shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={isOutOfStock || isMaxInCart}
              className={`w-full h-9 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                addedSuccess
                  ? 'bg-emerald-600 text-white'
                  : isOutOfStock || isMaxInCart
                  ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                  : 'bg-neutral-900 hover:bg-neutral-800 text-white active:scale-[0.98]'
              }`}
            >
              {addedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Adicionado à sacola</span>
                </>
              ) : isOutOfStock ? (
                <span>Esgotado</span>
              ) : isMaxInCart ? (
                <span>Limite na sacola</span>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span>Adicionar à sacola</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
