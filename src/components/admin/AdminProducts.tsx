import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import {
  Product,
  ProductCategory,
  ProductSize,
  SizingType,
  LETTER_SIZES,
  NUMERIC_SIZES
} from '../../types';
import { compressImageFileToDataUrl } from '../../firebase';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Tag,
  DollarSign,
  Layers,
  Sparkles,
  AlertCircle,
  X,
  Check,
  Ruler,
  Boxes,
  ShoppingBag,
  Package,
  Upload
} from 'lucide-react';

const createSizesForSystem = (
  system: SizingType,
  existingSizes?: { size: ProductSize; quantity: number }[],
  defaultQty = 4
): { size: ProductSize; quantity: number }[] => {
  if (system === 'numeric') {
    return NUMERIC_SIZES.map((num, idx) => {
      const match = existingSizes?.find((s) => s.size === num);
      return {
        size: num as ProductSize,
        quantity: match ? match.quantity : (existingSizes?.[idx]?.quantity ?? defaultQty)
      };
    });
  } else if (system === 'generic') {
    const match = existingSizes?.find((s) => s.size === 'Único');
    return [
      {
        size: 'Único' as ProductSize,
        quantity: match ? match.quantity : defaultQty * 3
      }
    ];
  } else {
    return LETTER_SIZES.map((ltr, idx) => {
      const match = existingSizes?.find((s) => s.size === ltr);
      return {
        size: ltr as ProductSize,
        quantity: match ? match.quantity : (existingSizes?.[idx]?.quantity ?? defaultQty)
      };
    });
  }
};

interface AdminProductsProps {
  onNavigateToStock?: (productName?: string) => void;
}

export const AdminProducts: React.FC<AdminProductsProps> = ({ onNavigateToStock }) => {
  const { products, addProduct, updateProduct, deleteProduct, settings } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  // Dynamic categories list
  const categories: ProductCategory[] = React.useMemo(() => {
    const set = new Set<string>();
    const source =
      settings.categories && settings.categories.length > 0
        ? settings.categories
        : ['Geral', 'Eletrônicos & Tech', 'Acessórios', 'Casa & Estilo', 'Vestuário'];
    source.forEach((c) => set.add(c));
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [settings.categories, products]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Inline delete confirm state (avoids window.confirm inside iframe)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    category: 'Geral' as ProductCategory,
    salePrice: 149.9,
    costPrice: 70.0,
    isPromo: false,
    promoPrice: 129.9,
    isFeatured: false,
    fabric: '',
    colors: 'Preto',
    images: '',
    description: '',
    sizeSystem: 'generic' as SizingType,
    sizes: [{ size: 'Único' as ProductSize, quantity: 10 }]
  });

  const handleOpenAdd = () => {
    setEditingProductId(null);
    setFormData({
      name: '',
      category: categories[0] || 'Geral',
      salePrice: 149.9,
      costPrice: 70.0,
      isPromo: false,
      promoPrice: 129.9,
      isFeatured: false,
      fabric: '',
      colors: 'Preto',
      images: '',
      description: '',
      sizeSystem: 'generic',
      sizes: [{ size: 'Único' as ProductSize, quantity: 10 }]
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProductId(p.id);
    // Detect system if not set
    const detectedSystem: SizingType =
      p.sizeSystem ||
      (p.sizes.some((s) => ['32', '34', '36', '38', '40'].includes(String(s.size)))
        ? 'numeric'
        : 'letter');

    setFormData({
      name: p.name,
      category: p.category,
      salePrice: p.salePrice,
      costPrice: p.costPrice,
      isPromo: !!p.isPromo,
      promoPrice: p.promoPrice || p.salePrice,
      isFeatured: !!p.isFeatured,
      fabric: p.fabric || '',
      colors: p.colors.join(', '),
      images: p.images.join('\n'),
      description: p.description,
      sizeSystem: detectedSystem,
      sizes: createSizesForSystem(detectedSystem, p.sizes)
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    const parsedColors = formData.colors
      .split(/[,/]/)
      .map((c) => c.trim())
      .filter(Boolean);

    const parsedImages = formData.images
      .split(/\r?\n/)
      .flatMap((line) => {
        const trimmed = line.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('data:')) return [trimmed];
        return trimmed
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      });

    const finalSizes = formData.sizes.map((s) => ({
      size: s.size,
      quantity: Math.max(0, Math.floor(Number(s.quantity) || 0))
    }));

    if (editingProductId) {
      updateProduct(editingProductId, {
        name: formData.name.trim(),
        category: formData.category,
        salePrice: Number(formData.salePrice),
        costPrice: Number(formData.costPrice),
        isPromo: formData.isPromo,
        promoPrice: formData.isPromo ? Number(formData.promoPrice) : undefined,
        isFeatured: formData.isFeatured,
        fabric: formData.fabric.trim(),
        colors: parsedColors.length > 0 ? parsedColors : ['Única'],
        images: parsedImages,
        description: formData.description.trim(),
        sizeSystem: formData.sizeSystem,
        sizes: finalSizes
      });
    } else {
      addProduct({
        name: formData.name.trim(),
        category: formData.category,
        salePrice: Number(formData.salePrice),
        costPrice: Number(formData.costPrice),
        isPromo: formData.isPromo,
        promoPrice: formData.isPromo ? Number(formData.promoPrice) : undefined,
        isFeatured: formData.isFeatured,
        fabric: formData.fabric.trim(),
        colors: parsedColors.length > 0 ? parsedColors : ['Única'],
        images: parsedImages,
        description: formData.description.trim(),
        sizeSystem: formData.sizeSystem,
        sizes: finalSizes
      });
    }

    setIsModalOpen(false);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 900, 0.78);
      setFormData((prev) => {
        const existing = prev.images.trim();
        return {
          ...prev,
          images: existing ? `${existing}\n${compressed}` : compressed
        };
      });
    } catch (err) {
      console.warn('Falha ao processar imagem do produto:', err);
    }
    e.target.value = '';
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'Todos' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const calcUnitProfit = formData.salePrice - formData.costPrice;
  const calcMargin =
    formData.salePrice > 0 ? ((calcUnitProfit / formData.salePrice) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar produto pelo nome..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 bg-white"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-white font-medium text-neutral-700"
          >
            <option value="Todos">Todas Categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleOpenAdd}
          id="btn-admin-add-product"
          className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Novo Produto</span>
        </button>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-50 text-neutral-500 font-semibold uppercase tracking-wider border-b border-neutral-200">
              <tr>
                <th className="py-3 px-4">Produto</th>
                <th className="py-3 px-4">Categoria</th>
                <th className="py-3 px-4">Preço Venda</th>
                <th className="py-3 px-4">Preço Fabricação</th>
                <th className="py-3 px-4">Lucro Margem</th>
                <th className="py-3 px-4">Estoque Total</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400">
                    <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                    <p className="font-semibold text-neutral-700">Nenhum produto cadastrado</p>
                    <p className="text-neutral-400 mt-1 max-w-sm mx-auto">
                      {searchTerm
                        ? `Nenhum resultado para "${searchTerm}".`
                        : 'Utilize o botão acima "Cadastrar Novo Produto" para adicionar itens reais ao catálogo da loja.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const totalStock = p.sizes.reduce((sum, s) => sum + s.quantity, 0);
                  const unitProfit = p.salePrice - p.costPrice;
                  const margin = p.salePrice > 0 ? ((unitProfit / p.salePrice) * 100).toFixed(1) : '0';

                  return (
                    <tr key={p.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {p.images[0] ? (
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-12 rounded-lg object-cover bg-neutral-100 shrink-0 border border-neutral-200"
                            />
                          ) : (
                            <div className="w-10 h-12 rounded-lg bg-neutral-100 shrink-0 border border-neutral-200 flex items-center justify-center text-neutral-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <span className="font-bold text-neutral-900 block line-clamp-1">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-neutral-400">
                              {p.colors.slice(0, 2).join(', ')}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-neutral-700">
                        <span className="px-2.5 py-1 bg-neutral-100 rounded-md">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-neutral-900">
                        R$ {p.salePrice.toFixed(2).replace('.', ',')}
                        {p.isPromo && p.promoPrice && (
                          <span className="block text-[10px] text-rose-600 font-bold">
                            Promo: R$ {p.promoPrice.toFixed(2).replace('.', ',')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-neutral-600 font-mono">
                        R$ {p.costPrice.toFixed(2).replace('.', ',')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-emerald-700 block">
                          +R$ {unitProfit.toFixed(2).replace('.', ',')}
                        </span>
                        <span className="text-[10px] text-neutral-500 font-medium">
                          {margin}% margem
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md font-bold text-[11px] ${
                              totalStock === 0
                                ? 'bg-rose-100 text-rose-800'
                                : totalStock <= 3
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {totalStock} un. no total
                          </span>
                          <div className="flex items-center gap-1 flex-wrap text-[10px] text-neutral-600 font-mono">
                            {p.sizes.map((s) => (
                              <span
                                key={s.size}
                                className={`px-1 py-0.5 rounded ${
                                  s.quantity <= 0 ? 'bg-rose-50 text-rose-500 line-through' : 'bg-neutral-100'
                                }`}
                              >
                                {s.size}:{s.quantity}
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {onNavigateToStock && (
                            <button
                              onClick={() => onNavigateToStock(p.name)}
                              className="px-2 py-1 text-[11px] font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              title="Gerenciar estoque deste produto"
                            >
                              <Boxes className="w-3.5 h-3.5 text-amber-700" />
                              <span className="hidden sm:inline">Estoque</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                            title="Editar Produto"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteProduct(p.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Excluir Produto"
                              aria-label={`Excluir ${p.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Cadastrar / Editar Produto */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-neutral-200 my-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <h3 className="font-sans font-bold text-lg text-neutral-900">
                {editingProductId ? 'Editar Produto do Catálogo' : 'Cadastrar Novo Produto'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 pt-4 text-xs">
              {/* Nome */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">
                  Nome do Produto *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Fone Wireless ANC Studio Pro"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 bg-neutral-50/50"
                />
              </div>

              {/* Categoria */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Categoria *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value as ProductCategory })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Material / Especificação
                  </label>
                  <input
                    type="text"
                    value={formData.fabric}
                    onChange={(e) => setFormData({ ...formData, fabric: e.target.value })}
                    placeholder="Ex: Alumínio Escovado e Acabamento Premium"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50"
                  />
                </div>
              </div>

              {/* Preço de Venda e Preço de Fabricação */}
              <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
                <span className="font-bold text-neutral-900 uppercase tracking-wider text-[11px] block">
                  Precificação & Margem de Lucro
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-neutral-700 block mb-1">
                      Preço de Venda (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.salePrice}
                      onChange={(e) =>
                        setFormData({ ...formData, salePrice: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-700 block mb-1">
                      Preço de Fabricação / Custo (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.costPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-white"
                    />
                  </div>
                </div>

                {/* Lucro e Margem Calculados */}
                <div className="pt-2 flex items-center justify-between border-t border-neutral-200 text-xs">
                  <span className="text-neutral-600">Lucro Bruto Unitário:</span>
                  <span className="font-bold text-emerald-700 text-sm">
                    R$ {calcUnitProfit.toFixed(2).replace('.', ',')} ({calcMargin}% de margem)
                  </span>
                </div>
              </div>

              {/* Sistema de Tamanhos da Peça (Grade Visual do Catálogo) */}
              <div className="space-y-3 p-4 bg-neutral-50 rounded-2xl border border-neutral-200/90">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-neutral-900 text-xs flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-rose-600" />
                    <span>Grade de Tamanhos da Peça *</span>
                  </label>
                  {editingProductId && (
                    <span className="text-[11px] text-neutral-500 font-medium">
                      Estoque Total: <strong className="text-neutral-900">{formData.sizes.reduce((sum, s) => sum + s.quantity, 0)} un.</strong>
                    </span>
                  )}
                </div>

                {/* Alternador de Classificação: Único, Letras ou Números */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        sizeSystem: 'generic',
                        sizes: createSizesForSystem('generic', formData.sizes)
                      });
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      formData.sizeSystem === 'generic'
                        ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                        formData.sizeSystem === 'generic'
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-100 text-neutral-800'
                      }`}
                    >
                      U
                    </div>
                    <div>
                      <div className="font-bold text-xs">Tamanho Único</div>
                      <div className="text-[10px] opacity-80">Padrão / Universal</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        sizeSystem: 'letter',
                        sizes: createSizesForSystem('letter', formData.sizes)
                      });
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      formData.sizeSystem === 'letter'
                        ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                        formData.sizeSystem === 'letter'
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-100 text-neutral-800'
                      }`}
                    >
                      PP
                    </div>
                    <div>
                      <div className="font-bold text-xs">Padrão Letras</div>
                      <div className="text-[10px] opacity-80">PP, P, M, G, GG</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        sizeSystem: 'numeric',
                        sizes: createSizesForSystem('numeric', formData.sizes)
                      });
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      formData.sizeSystem === 'numeric'
                        ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                        formData.sizeSystem === 'numeric'
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-100 text-neutral-800'
                      }`}
                    >
                      36
                    </div>
                    <div>
                      <div className="font-bold text-xs">Padrão Numérico</div>
                      <div className="text-[10px] opacity-80">32, 34, 36, 38, 40</div>
                    </div>
                  </button>
                </div>

                {/* Grade de Tamanhos com Estoque Editável */}
                <div className="p-3 bg-white rounded-xl border border-neutral-200/90 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-neutral-700">
                      Estoque por tamanho (unidades):
                    </span>
                    <span className="text-[11px] text-neutral-500 tabular-nums">
                      Total: <strong className="text-neutral-900">{formData.sizes.reduce((sum, s) => sum + s.quantity, 0)} un.</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {formData.sizes.map((s, idx) => (
                      <div
                        key={s.size}
                        className="text-center min-w-[78px] p-2 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1"
                      >
                        <label
                          htmlFor={`size-stock-${s.size}`}
                          className="font-bold text-neutral-900 text-xs block"
                        >
                          {s.size}
                        </label>
                        <input
                          id={`size-stock-${s.size}`}
                          type="number"
                          min="0"
                          value={s.quantity}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setFormData({
                              ...formData,
                              sizes: formData.sizes.map((item, i) =>
                                i === idx ? { ...item, quantity: val } : item
                              )
                            });
                          }}
                          className="w-16 px-2 py-1 text-center text-xs font-bold bg-white border border-neutral-300 rounded-lg tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Cores */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">
                  Cores / Variações (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={formData.colors}
                  onChange={(e) => setFormData({ ...formData, colors: e.target.value })}
                  placeholder="Ex: Preto, Branco, Cinza"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50"
                />
              </div>

              {/* Imagens */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-neutral-700">
                    Fotos do Produto (URL por linha ou envio direto)
                  </label>
                  <label className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1 cursor-pointer underline">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Enviar foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={formData.images}
                  onChange={(e) => setFormData({ ...formData, images: e.target.value })}
                  placeholder="https://... (opcional)"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50 font-mono text-[11px]"
                />
              </div>

              {/* Descrição */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">
                  Descrição do Produto
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detalhes, materiais, medidas ou diferenciais do produto."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50 resize-none"
                />
              </div>

              {/* Promo & Destaque Toggles */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isFeatured}
                      onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                      className="rounded-sm text-neutral-900 focus:ring-neutral-900"
                    />
                    <span className="font-medium text-neutral-800">Destaque no Catálogo</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isPromo}
                      onChange={(e) => setFormData({ ...formData, isPromo: e.target.checked })}
                      className="rounded-sm text-neutral-900 focus:ring-neutral-900"
                    />
                    <span className="font-medium text-neutral-800">Produto em Oferta</span>
                  </label>
                </div>

                {formData.isPromo && (
                  <div className="max-w-xs">
                    <label className="font-semibold text-neutral-700 block mb-1">
                      Preço Promocional (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required={formData.isPromo}
                      value={formData.promoPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, promoPrice: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 bg-white tabular-nums"
                    />
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 bg-neutral-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-neutral-900 hover:bg-neutral-800 rounded-xl shadow-xs"
                >
                  Salvar Produto no Catálogo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
