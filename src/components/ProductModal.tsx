import React, { useState, useEffect } from 'react';
import { Product, ProductSize } from '../types';
import { useStore } from '../context/StoreContext';
import {
  isWhatsAppConfigured,
  getWhatsAppUrl,
  isDiscordConfigured,
  getDiscordUrl
} from '../utils/storeConfig';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import {
  X,
  ShoppingBag,
  Check,
  Ruler,
  Package,
  Minus,
  Plus
} from 'lucide-react';

interface Props {
  product?: Product | null;
  onClose?: () => void;
}

export const ProductModal: React.FC<Props> = ({
  product: propProduct,
  onClose: propOnClose
}) => {
  const {
    addToCart,
    setIsCartOpen,
    settings,
    selectedProduct: storeProduct,
    setSelectedProduct,
    products
  } = useStore();

  const rawProduct = propProduct !== undefined ? propProduct : storeProduct;
  const product = rawProduct ? products.find((p) => p.id === rawProduct.id) || rawProduct : null;

  const handleClose = () => {
    if (propOnClose) {
      propOnClose();
    } else {
      setSelectedProduct(null);
    }
  };

  const [selectedImg, setSelectedImg] = useState<number>(0);
  const [selectedSize, setSelectedSize] = useState<ProductSize>('Único');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Initialize selections whenever a new product is selected
  useEffect(() => {
    if (product) {
      setSelectedImg(0);
      setImgFailed(false);
      const availableSize = product.sizes.find((s) => s.quantity > 0);
      setSelectedSize(availableSize ? availableSize.size : product.sizes[0]?.size || 'Único');
      setSelectedColor(product.colors[0] || 'Única');
      setQty(1);
      setAddedSuccess(false);
      setShowSizeGuide(false);
    }
  }, [product?.id]);

  // Lock body scroll and listen for Escape key when modal is open
  useEffect(() => {
    if (!product) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [product]);

  if (!product) return null;

  const isSingleUniqueSize =
    product.sizes.length === 0 ||
    product.sizeSystem === 'generic' ||
    product.sizes.every((s) =>
      ['único', 'unico', 'u', 'tamanho único', 'tamanho unico'].includes(
        s.size.trim().toLowerCase()
      )
    );

  const currentPrice =
    product.isPromo && product.promoPrice ? product.promoPrice : product.salePrice;
  const currentSizeObj = product.sizes.find((s) => s.size === selectedSize);
  const stockForSelectedSize = currentSizeObj ? currentSizeObj.quantity : 0;
  const isSizeAvailable = stockForSelectedSize > 0;

  const waConfigured = isWhatsAppConfigured(settings);
  const totalPriceFormatted = (currentPrice * qty).toFixed(2).replace('.', ',');
  const sizeLine = isSingleUniqueSize ? '' : `• *Tamanho / Opção:* ${selectedSize}\n`;
  const waMessage =
    `Olá! Gostaria de comprar:\n\n` +
    `*${product.name}*\n` +
    `• *Categoria:* ${product.category}\n` +
    sizeLine +
    `• *Variação:* ${selectedColor}\n` +
    `• *Quantidade:* ${qty}x\n` +
    `• *Valor Total:* R$ ${totalPriceFormatted}\n\n` +
    `Poderia confirmar a disponibilidade?`;
  const waDirectUrl = waConfigured ? getWhatsAppUrl(settings, waMessage) : null;
  const discordUrl = !waConfigured && isDiscordConfigured(settings) ? getDiscordUrl(settings) : null;

  const handleAddToCart = () => {
    if (!isSizeAvailable) return;
    addToCart(product, selectedSize, selectedColor, qty);
    setAddedSuccess(true);
    setTimeout(() => {
      setAddedSuccess(false);
      handleClose();
      setIsCartOpen(true);
    }, 350);
  };

  const activeImageSrc = product.images[selectedImg] || product.images[0] || '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/65 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150"
      onClick={handleClose}
    >
      <div
        className="bg-white w-full sm:max-w-4xl sm:rounded-3xl shadow-2xl border border-neutral-200 relative flex flex-col md:flex-row overflow-hidden my-auto max-h-screen sm:max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Fechar detalhes do produto"
          className="absolute top-3.5 right-3.5 z-30 w-10 h-10 rounded-full bg-white/95 hover:bg-neutral-100 text-neutral-800 shadow-sm flex items-center justify-center transition-colors cursor-pointer border border-neutral-200"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Column: Product Gallery */}
        <div className="w-full md:w-1/2 bg-neutral-100 flex flex-col p-4 sm:p-6 border-b md:border-b-0 md:border-r border-neutral-200 shrink-0 md:shrink overflow-y-auto">
          <div className="relative rounded-2xl overflow-hidden bg-neutral-200/70 w-full max-h-72 sm:max-h-none aspect-[4/3] sm:aspect-[3/4]">
            {activeImageSrc && !imgFailed ? (
              <img
                src={activeImageSrc}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-neutral-400 p-6 text-center gap-2">
                <Package className="w-10 h-10 text-neutral-300" />
                <span className="text-xs font-medium text-neutral-500">{product.name}</span>
              </div>
            )}

            {product.isPromo && (
              <span className="absolute top-3 left-3 px-2.5 py-1 bg-rose-600 text-white font-semibold text-xs rounded-lg">
                Oferta
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2.5 mt-3 overflow-x-auto pb-1 scrollbar-none">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedImg(idx);
                    setImgFailed(false);
                  }}
                  aria-label={`Ver imagem ${idx + 1} de ${product.name}`}
                  className={`w-14 h-16 sm:w-16 sm:h-20 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                    selectedImg === idx
                      ? 'border-neutral-900'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Contiguous Purchase Module */}
        <div className="w-full md:w-1/2 flex flex-col justify-between overflow-y-auto">
          <div className="p-5 sm:p-7 space-y-5">
            {/* Category & Availability text metadata */}
            <div className="flex items-center gap-2 text-xs text-neutral-500 pr-10">
              <span className="font-semibold text-neutral-600">{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className={isSizeAvailable ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                {isSizeAvailable ? 'Disponível' : 'Esgotado'}
              </span>
            </div>

            {/* Product Name & Optional Specification */}
            <div>
              <h2
                id="product-modal-title"
                className="text-xl sm:text-2xl font-extrabold text-neutral-900 leading-snug"
              >
                {product.name}
              </h2>
              {product.fabric && (
                <p className="text-xs sm:text-sm text-neutral-500 mt-1">
                  {product.fabric}
                </p>
              )}
            </div>

            {/* Pricing */}
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-2xl sm:text-3xl font-extrabold text-neutral-900">
                    R$ {currentPrice.toFixed(2).replace('.', ',')}
                  </span>
                  {product.isPromo && product.promoPrice && (
                    <span className="text-sm text-neutral-400 line-through">
                      R$ {product.salePrice.toFixed(2).replace('.', ',')}
                    </span>
                  )}
                </div>
                <span className="text-xs text-neutral-600 block mt-0.5 tabular-nums">
                  ou até 3x de R$ {(currentPrice / 3).toFixed(2).replace('.', ',')} sem juros
                </span>
              </div>
              <span className="text-xs font-semibold text-emerald-800 shrink-0">
                5% OFF no Pix
              </span>
            </div>

            {/* Colors / Variations */}
            {product.colors.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-700">
                    Cor / Variação: <strong className="text-neutral-900">{selectedColor}</strong>
                  </span>
                  <span className="text-neutral-400">
                    {product.colors.length} {product.colors.length === 1 ? 'opção' : 'opções'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => {
                    const isSelected = selectedColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-neutral-900 text-white'
                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        <span>{color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sizes Selector */}
            {!isSingleUniqueSize && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-700">
                    Tamanho: <strong className="text-neutral-900">{selectedSize}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(!showSizeGuide)}
                    className="text-xs text-neutral-600 hover:text-neutral-900 font-semibold flex items-center gap-1 underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Guia de medidas
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {product.sizes.map((s) => {
                    const isOut = s.quantity <= 0;
                    const isSelected = selectedSize === s.size;
                    return (
                      <button
                        key={s.size}
                        type="button"
                        disabled={isOut}
                        onClick={() => {
                          setSelectedSize(s.size);
                          setQty(1);
                        }}
                        className={`py-2.5 rounded-xl font-bold text-xs transition-colors flex flex-col items-center justify-center cursor-pointer border ${
                          isSelected
                            ? 'bg-neutral-900 text-white border-neutral-900'
                            : isOut
                            ? 'bg-neutral-100 text-neutral-300 border-neutral-200 line-through cursor-not-allowed'
                            : 'bg-white hover:bg-neutral-50 text-neutral-800 border-neutral-200'
                        }`}
                      >
                        <span>{s.size}</span>
                        <span className="text-[10px] font-medium opacity-75 mt-0.5 tabular-nums">
                          {isOut ? '0 un.' : `${s.quantity} un.`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {showSizeGuide && (
                  <div className="mt-2 p-3.5 bg-neutral-50 border border-neutral-200 rounded-2xl text-xs text-neutral-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-900">Tabela de referência (cm)</span>
                      <button
                        type="button"
                        onClick={() => setShowSizeGuide(false)}
                        className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        Fechar
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-[10px] text-center tabular-nums">
                      {[
                        { s: 'PP', a: '82-86', b: '64-68' },
                        { s: 'P', a: '86-90', b: '68-72' },
                        { s: 'M', a: '92-96', b: '74-78' },
                        { s: 'G', a: '98-102', b: '80-84' },
                        { s: 'GG', a: '104-108', b: '86-90' }
                      ].map((row) => (
                        <div key={row.s} className="bg-white p-1.5 rounded-lg border border-neutral-200/70">
                          <strong className="text-neutral-900 block">{row.s}</strong>
                          <div>Tórax {row.a}</div>
                          <div>Cint. {row.b}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quantity Selector */}
            <div className="flex items-center justify-between p-3.5 bg-neutral-50 rounded-2xl border border-neutral-200/80">
              <div>
                <span className="text-xs font-semibold text-neutral-900 block">Quantidade</span>
                <span className="text-[11px] text-neutral-500 tabular-nums">
                  {stockForSelectedSize > 0
                    ? `${stockForSelectedSize} ${stockForSelectedSize === 1 ? 'unidade disponível' : 'unidades disponíveis'}`
                    : 'Indisponível no momento'}
                </span>
              </div>

              <div className="flex items-center border border-neutral-300 rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  disabled={qty <= 1}
                  className="w-9 h-9 flex items-center justify-center hover:bg-neutral-100 text-neutral-800 transition-colors disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-bold text-neutral-900 tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  onClick={() => setQty(Math.min(stockForSelectedSize, qty + 1))}
                  disabled={qty >= stockForSelectedSize || stockForSelectedSize === 0}
                  className="w-9 h-9 flex items-center justify-center hover:bg-neutral-100 text-neutral-800 transition-colors disabled:opacity-30 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <div className="pt-2 border-t border-neutral-100 space-y-1">
                <h4 className="text-xs font-semibold text-neutral-900">Sobre o produto</h4>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}
          </div>

          {/* Sticky Action Bar */}
          <div className="p-4 sm:p-6 bg-white border-t border-neutral-200 space-y-2.5 shrink-0">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!isSizeAvailable}
              className={`w-full h-12 px-6 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer tabular-nums ${
                addedSuccess
                  ? 'bg-emerald-600 text-white'
                  : !isSizeAvailable
                  ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
                  : 'bg-neutral-900 hover:bg-neutral-800 text-white active:scale-[0.98]'
              }`}
            >
              {addedSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Adicionado à sacola</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    Adicionar à sacola · R$ {totalPriceFormatted}
                  </span>
                </>
              )}
            </button>

            {waDirectUrl && isSizeAvailable && (
              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 px-6 rounded-xl font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                <span>Comprar pelo WhatsApp</span>
              </a>
            )}

            {discordUrl && (
              <a
                href={discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 px-6 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2 transition-colors"
              >
                <span>Tirar dúvidas no Discord</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
