import React, { useState, useEffect } from 'react';
import {
  Bike,
  Home,
  Tent,
  Plus,
  Trash2,
  Save,
  Sparkles,
  CheckCircle2,
  PackagePlus,
  Minus,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useCatalogConfig } from '@/hooks/useCatalogConfig';
import { CatalogConfig, CustomProductItem } from '@/lib/catalog-config';
import { formatCurrency } from '@/lib/booking-types';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function AdminCatalogPanel() {
  const { config, save, refresh, isLoading } = useCatalogConfig();
  const { toast } = useToast();
  const [draft, setDraft] = useState<CatalogConfig>(config);
  const [saving, setSaving] = useState(false);

  // Formulário de Novo Produto
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<CustomProductItem['category']>('Diversões / Extras');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('por pessoa');
  const [newProdMaxQty, setNewProdMaxQty] = useState('10');
  const [newProdDesc, setNewProdDesc] = useState('');

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await save(draft);
      toast({
        title: 'Catálogo, Quantidades e Preços atualizados!',
        description: 'As alterações já foram sincronizadas com o site de reservas, painel interno e relatórios.',
      });
    } catch (err) {
      console.error('Erro ao salvar catálogo:', err);
      toast({
        title: 'Erro ao salvar alterações',
        description: 'Tente novamente em alguns segundos.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomProduct = () => {
    const name = newProdName.trim();
    const price = Number(String(newProdPrice).replace(',', '.'));
    if (!name) {
      toast({ title: 'Informe o nome do produto', variant: 'destructive' });
      return;
    }
    if (isNaN(price) || price < 0) {
      toast({ title: 'Informe um valor válido', variant: 'destructive' });
      return;
    }

    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const item: CustomProductItem = {
      id: `custom_${slug}_${Date.now().toString(36)}`,
      name,
      category: newProdCategory,
      price,
      description: newProdDesc.trim() || `${name} disponível para reserva online.`,
      unitLabel: newProdUnit.trim() || 'por unidade',
      maxQuantity: Math.max(1, Number(newProdMaxQty) || 10),
      active: true,
    };

    setDraft((prev) => ({
      ...prev,
      customProducts: [...prev.customProducts, item],
    }));

    setNewProdName('');
    setNewProdPrice('');
    setNewProdDesc('');
    toast({
      title: `Produto "${name}" adicionado!`,
      description: 'Clique em "Salvar e Aplicar em Todo o Sistema" para publicar no site.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Botão Mestre Salvar */}
      <div className="bg-gradient-to-r from-emerald-950 via-[#042817] to-slate-950 text-white rounded-3xl p-5 md:p-7 border-2 border-amber-400/70 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Autonomia Total do Painel
          </span>
          <h3 className="text-xl md:text-2xl font-black tracking-tight mt-0.5">
            Catálogo de Serviços, Quantidades, Preços & Novos Produtos
          </h3>
          <p className="text-xs text-emerald-200 mt-1">
            Altere quantidades de quadriciclos, chalés e quiosques, ajuste valores ou crie novos produtos — tudo sincroniza automaticamente com o site e painel interno.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            disabled={isLoading}
            className="h-11 px-3 rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20"
            title="Recarregar do banco"
          >
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          </Button>
          <Button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar e Aplicar em Todo o Sistema'}
          </Button>
        </div>
      </div>

      {/* 1. QUADRICICLOS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-blue-100 text-blue-800">
              <Bike className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">Quadriciclos — Quantidade, Modalidades & Preços</h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Alterar a quantidade aqui atualiza automaticamente todos os horários no site e no painel admin.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                quads: { ...prev.quads, blackFridayActive: !prev.quads.blackFridayActive },
              }))
            }
            className={cn(
              'px-3.5 py-2 rounded-xl text-[11px] font-black uppercase flex items-center gap-1.5 border transition-all cursor-pointer shrink-0',
              draft.quads.blackFridayActive
                ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
            )}
          >
            <Flame className="w-3.5 h-3.5" />
            Black Friday: {draft.quads.blackFridayActive ? 'ATIVA' : 'DESATIVADA'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Quantidade Total */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase text-slate-500 block">Frota Total / Horário</span>
              <span className="text-xs font-bold text-slate-800">Máx. {draft.quads.maxPeoplePerUnit} pessoas/quad</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    quads: { ...prev.quads, totalUnits: Math.max(1, prev.quads.totalUnits - 1) },
                  }))
                }
                className="h-8 w-8 p-0 rounded-lg bg-white"
              >
                <Minus className="w-3.5 h-3.5" />
              </Button>
              <span className="w-8 text-center font-black text-lg text-emerald-950">{draft.quads.totalUnits}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    quads: { ...prev.quads, totalUnits: Math.min(20, prev.quads.totalUnits + 1) },
                  }))
                }
                className="h-8 w-8 p-0 rounded-lg bg-white"
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Modalidades */}
          {draft.quads.modalities.map((mod, idx) => (
            <div key={mod.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-slate-900">
                  {mod.id === 'individual' ? 'Individual (1 pessoa)' : 'Dupla (até 2 pessoas)'}
                </span>
                <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[9px] font-black uppercase">
                  Ativo: {formatCurrency(draft.quads.blackFridayActive ? mod.promoPrice : mod.regularPrice)}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Valor Original (R$)</Label>
                  <Input
                    type="number"
                    value={mod.regularPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraft((prev) => {
                        const nextMods = [...prev.quads.modalities];
                        nextMods[idx] = { ...nextMods[idx], regularPrice: val };
                        return { ...prev, quads: { ...prev.quads, modalities: nextMods } };
                      });
                    }}
                    className="h-9 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-amber-700">Valor Black (R$)</Label>
                  <Input
                    type="number"
                    value={mod.promoPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraft((prev) => {
                        const nextMods = [...prev.quads.modalities];
                        nextMods[idx] = { ...nextMods[idx], promoPrice: val };
                        return { ...prev, quads: { ...prev.quads, modalities: nextMods } };
                      });
                    }}
                    className="h-9 bg-amber-50/50 border-amber-200 text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. CHALÉS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-purple-100 text-purple-800">
              <Home className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">Chalés — Quantidade Ativa & Valores das Diárias</h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Controla quantos chalés (01 a 12) estão liberados para reserva e os preços base por dia da semana.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-purple-50 px-3.5 py-2 rounded-xl border border-purple-200">
            <span className="text-[10px] font-black uppercase text-purple-900">Chalés Liberados:</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  chales: { ...prev.chales, activeUnitsCount: Math.max(1, prev.chales.activeUnitsCount - 1) },
                }))
              }
              className="h-7 w-7 p-0 rounded-lg bg-white"
            >
              <Minus className="w-3 h-3" />
            </Button>
            <span className="w-7 text-center font-black text-base text-purple-950">{draft.chales.activeUnitsCount}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  chales: { ...prev.chales, activeUnitsCount: Math.min(12, prev.chales.activeUnitsCount + 1) },
                }))
              }
              className="h-7 w-7 p-0 rounded-lg bg-white"
            >
              <Plus className="w-3 h-3" />
            </Button>
            <span className="text-[10px] font-bold text-purple-700">(01 a {String(draft.chales.activeUnitsCount).padStart(2, '0')})</span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Quinta-feira', indKey: 'thursdayIndividual' as const, casalKey: 'thursdayCasal' as const },
            { label: 'Sexta-feira', indKey: 'fridayIndividual' as const, casalKey: 'fridayCasal' as const },
            { label: 'Sábado', indKey: 'saturdayIndividual' as const, casalKey: 'saturdayCasal' as const },
            { label: 'Domingo', indKey: 'sundayIndividual' as const, casalKey: 'sundayCasal' as const },
          ].map((day) => (
            <div key={day.label} className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2">
              <span className="text-[11px] font-black uppercase text-emerald-950 block">{day.label}</span>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Individual (R$)</Label>
                <Input
                  type="number"
                  value={draft.chales[day.indKey]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      chales: { ...prev.chales, [day.indKey]: Number(e.target.value) || 0 },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Casal (R$)</Label>
                <Input
                  type="number"
                  value={draft.chales[day.casalKey]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      chales: { ...prev.chales, [day.casalKey]: Number(e.target.value) || 0 },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. QUIOSQUES */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="p-2 rounded-xl bg-amber-100 text-amber-800">
            <Tent className="w-5 h-5" />
          </span>
          <div>
            <h4 className="text-sm font-black uppercase text-slate-900">Quiosques — Quantidades, Valores & Informações</h4>
            <p className="text-[11px] text-slate-500 font-medium">
              Ajuste o preço, a quantidade disponível, a capacidade e a descrição exibida aos clientes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['maior', 'menor', 'familiar'] as const).map((kKey) => {
            const k = draft.kiosks[kKey];
            return (
              <div key={kKey} className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Input
                    value={k.label}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], label: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs font-black text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px] font-bold text-slate-600">Valor (R$)</Label>
                    <Input
                      type="number"
                      value={k.price}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], price: Number(e.target.value) || 0 } },
                        }))
                      }
                      className="h-9 bg-white text-xs font-bold"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-bold text-slate-600">Quantidade</Label>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      value={k.available}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          kiosks: {
                            ...prev.kiosks,
                            [kKey]: { ...prev.kiosks[kKey], available: Math.max(0, Number(e.target.value) || 0) },
                          },
                        }))
                      }
                      className="h-9 bg-white text-xs font-bold"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Capacidade</Label>
                  <Input
                    value={k.capacity}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], capacity: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Informações / Descrição</Label>
                  <Input
                    value={k.description}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], description: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. CRIAR NOVOS PRODUTOS / SERVIÇOS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
            <PackagePlus className="w-5 h-5" />
          </span>
          <div>
            <h4 className="text-sm font-black uppercase text-slate-900">Criar Novos Produtos / Serviços Adicionais</h4>
            <p className="text-[11px] text-slate-500 font-medium">
              Produtos criados aqui aparecem automaticamente na etapa "Diversões / Extras" do site e entram nos Relatórios.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-200/70">
          <div className="md:col-span-2">
            <Label className="text-[10px] font-black uppercase text-emerald-950">Nome do Produto *</Label>
            <Input
              placeholder="Ex: Tirolesa, Caiaque, Aluguel de Boia..."
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
          <div>
            <Label className="text-[10px] font-black uppercase text-emerald-950">Categoria</Label>
            <select
              value={newProdCategory}
              onChange={(e) => setNewProdCategory(e.target.value as CustomProductItem['category'])}
              className="w-full h-9 px-2 rounded-md border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="Diversões / Extras">Diversões / Extras</option>
              <option value="Aluguel / Equipamentos">Aluguel / Equipamentos</option>
              <option value="Experiências">Experiências</option>
              <option value="Outros">Outros</option>
            </select>
          </div>
          <div>
            <Label className="text-[10px] font-black uppercase text-emerald-950">Valor (R$) *</Label>
            <Input
              type="number"
              placeholder="35"
              value={newProdPrice}
              onChange={(e) => setNewProdPrice(e.target.value)}
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
          <div>
            <Label className="text-[10px] font-black uppercase text-emerald-950">Unidade</Label>
            <Input
              placeholder="por pessoa"
              value={newProdUnit}
              onChange={(e) => setNewProdUnit(e.target.value)}
              className="h-9 bg-white text-xs"
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              onClick={handleAddCustomProduct}
              className="w-full h-9 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs uppercase rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1" /> Adicionar
            </Button>
          </div>
          <div className="md:col-span-5">
            <Input
              placeholder="Descrição curta para o cliente (opcional)"
              value={newProdDesc}
              onChange={(e) => setNewProdDesc(e.target.value)}
              className="h-8 bg-white text-xs"
            />
          </div>
          <div>
            <Input
              type="number"
              min={1}
              max={50}
              placeholder="Qtd Máx"
              value={newProdMaxQty}
              onChange={(e) => setNewProdMaxQty(e.target.value)}
              title="Quantidade máxima por reserva"
              className="h-8 bg-white text-xs font-bold"
            />
          </div>
        </div>

        {/* Lista de Produtos Personalizados */}
        {draft.customProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {draft.customProducts.map((prod) => (
              <div
                key={prod.id}
                className={cn(
                  'p-3.5 rounded-2xl border flex items-center justify-between gap-3',
                  prod.active ? 'bg-white border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-60'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-900 uppercase truncate">{prod.name}</span>
                    <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[9px] font-black">
                      {formatCurrency(prod.price)}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {prod.category} · {prod.unitLabel} · {prod.description}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        customProducts: prev.customProducts.map((p) =>
                          p.id === prod.id ? { ...p, active: !p.active } : p
                        ),
                      }))
                    }
                    className="h-8 px-2.5 text-[10px] font-black uppercase rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    {prod.active ? 'Ativo' : 'Pausado'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        customProducts: prev.customProducts.filter((p) => p.id !== prod.id),
                      }))
                    }
                    className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 rounded-lg"
                    title="Excluir produto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic text-center py-4">
            Nenhum produto personalizado criado ainda. Use o formulário acima para criar novos serviços adicionais!
          </p>
        )}
      </div>
    </div>
  );
}
