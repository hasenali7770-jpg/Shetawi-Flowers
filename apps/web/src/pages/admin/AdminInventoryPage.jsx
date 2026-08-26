import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Loader2, Package, PackageCheck, PackageX, AlertTriangle, Flower2, Boxes,
  Lock, TrendingUp, Search, Plus, Minus, Save, X, Trash2, RefreshCw, History,
  Bell, ListTree, ArrowLeft,
} from 'lucide-react';
import { inventoryApi } from '@/lib/inventoryClient';
import { getProducts } from '@/api/EcommerceApi';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { formatNumber } from '@/lib/format';
import Reveal from '@/components/Reveal';
import CountUp from '@/components/CountUp';

const ITEM_TYPES = ['bouquet', 'flower', 'gift', 'add_on', 'car_decoration', 'wrapping', 'ribbon'];
const STATES = ['in_stock', 'low_stock', 'out_of_stock'];

const stateStyles = {
  in_stock: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/30',
  low_stock: 'bg-[hsl(var(--gold))]/15 text-amber-600 ring-[hsl(var(--gold))]/40',
  out_of_stock: 'bg-destructive/10 text-destructive ring-destructive/30',
};

function StatCard({ label, value, icon: Icon, tone = 'text-primary' }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${tone}`} strokeWidth={1.9} />
      </div>
      <p className="mt-3 font-display text-3xl">
        <CountUp end={Number(value) || 0} />
      </p>
    </div>
  );
}

function AdminInventoryPage() {
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const i18n = t.inventory;

  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // editing
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  // history / alerts / recipes
  const [history, setHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [recipeBouquet, setRecipeBouquet] = useState('');
  const [recipe, setRecipe] = useState([]);
  const [newComponent, setNewComponent] = useState({ componentId: '', quantity: 1 });

  const loadItems = useCallback(async () => {
    const data = await inventoryApi.adminItems({
      search,
      type: typeFilter,
      status: statusFilter,
      perPage: 200,
    });
    setItems(data.items || []);
  }, [search, typeFilter, statusFilter]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov] = await Promise.all([inventoryApi.adminOverview(), loadItems()]);
      setOverview(ov);
    } catch {
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, [loadItems]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (tab !== 'history') return;
    inventoryApi.adminHistory({ perPage: 100 })
      .then((d) => setHistory(d.entries || []))
      .catch(() => setHistory([]));
  }, [tab]);

  useEffect(() => {
    if (tab !== 'alerts') return;
    inventoryApi.adminAlerts()
      .then((d) => setAlerts(d.alerts || []))
      .catch(() => setAlerts([]));
  }, [tab]);

  useEffect(() => {
    if (!recipeBouquet) { setRecipe([]); return; }
    inventoryApi.adminRecipe(recipeBouquet)
      .then((d) => setRecipe(d.components || []))
      .catch(() => setRecipe([]));
  }, [recipeBouquet]);

  const nameOf = useCallback(
    (item) => (lang === 'ar' && item.name_ar) || (lang === 'ku' && item.name_ku) || item.name,
    [lang],
  );

  const bouquets = useMemo(() => items.filter((i) => i.item_type === 'bouquet'), [items]);

  // ---- actions ----

  const quickAdjust = async (item, delta) => {
    try {
      await inventoryApi.adminAdjust(item.id, { delta, reason: delta > 0 ? 'manual_add' : 'manual_remove' });
      await loadAll();
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    }
  };

  const saveEditing = async () => {
    if (!editing || saving) return;
    setSaving(true);
    try {
      if (creating) {
        await inventoryApi.adminCreateItem(editing);
      } else {
        await inventoryApi.adminUpdateItem(editing.id, editing);
      }
      setEditing(null);
      setCreating(false);
      await loadAll();
      toast({ title: i18n.actions.saved });
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item) => {
    if (!window.confirm(i18n.actions.confirmDelete)) return;
    try {
      await inventoryApi.adminDeleteItem(item.id);
      await loadAll();
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    }
  };

  // The store catalogue is origin-locked to the browser, so it is fetched here
  // and posted to the API to create the matching stock records.
  const syncCatalog = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const response = await getProducts();
      const payload = (response.products || []).map((p) => ({
        id: p.id,
        title: p.title,
        image: p.media?.[0]?.url || p.image || '',
        variants: (p.variants || []).map((v) => ({
          id: v.id,
          title: v.title,
          sku: v.sku,
          image_url: v.image_url,
          price_in_cents: v.sale_price_in_cents || v.price_in_cents,
        })),
      }));
      const result = await inventoryApi.adminSyncCatalog(payload);
      await loadAll();
      toast({
        title: i18n.actions.syncDone
          .replace('{c}', result.created)
          .replace('{u}', result.updated),
      });
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const addRecipeComponent = async () => {
    if (!recipeBouquet || !newComponent.componentId) return;
    try {
      await inventoryApi.adminAddRecipeComponent({
        bouquetId: recipeBouquet,
        componentId: newComponent.componentId,
        quantity: newComponent.quantity,
      });
      const d = await inventoryApi.adminRecipe(recipeBouquet);
      setRecipe(d.components || []);
      setNewComponent({ componentId: '', quantity: 1 });
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    }
  };

  const removeRecipeComponent = async (id) => {
    try {
      await inventoryApi.adminRemoveRecipeComponent(id);
      setRecipe((r) => r.filter((c) => c.id !== id));
    } catch (err) {
      toast({ title: i18n.actions.saveFailed, description: err.message, variant: 'destructive' });
    }
  };

  const startCreate = () => {
    setCreating(true);
    setEditing({
      sku: '',
      name: '',
      name_ar: '',
      name_ku: '',
      item_type: 'bouquet',
      category: '',
      option_key: '',
      external_variant_id: '',
      quantity: 0,
      low_stock_threshold: 5,
      max_per_order: 0,
      track_inventory: true,
      is_active: true,
    });
  };

  if (loading) {
    return (
      <div className="section-rail flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const tabs = [
    { key: 'overview', label: i18n.tabs.overview, icon: Boxes },
    { key: 'items', label: i18n.tabs.items, icon: Package },
    { key: 'history', label: i18n.tabs.history, icon: History },
    { key: 'alerts', label: i18n.tabs.alerts, icon: Bell },
    { key: 'recipes', label: i18n.tabs.recipes, icon: ListTree },
  ];

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet><title>{i18n.title} | {t.brand}</title></Helmet>

      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link to="/admin/payments" className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary">
              <ArrowLeft className="h-3.5 w-3.5" /> {t.admin.title}
            </Link>
            <h1 className="font-display text-4xl tracking-wide">{i18n.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{i18n.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={loadAll} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border px-4 text-sm hover:border-primary/50">
              <RefreshCw className="h-4 w-4" /> {i18n.refresh}
            </button>
            <button type="button" onClick={syncCatalog} disabled={syncing} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border px-4 text-sm hover:border-primary/50 disabled:opacity-50">
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Boxes className="h-4 w-4" />}
              {syncing ? i18n.actions.syncing : i18n.actions.syncCatalog}
            </button>
            <button type="button" onClick={startCreate} className="btn-primary inline-flex min-h-[44px] items-center gap-2 px-5 text-sm">
              <Plus className="h-4 w-4" /> {i18n.actions.newItem}
            </button>
          </div>
        </div>
      </Reveal>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm transition ${tab === tb.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}
          >
            <tb.icon className="h-4 w-4" /> {tb.label}
          </button>
        ))}
      </div>

      {/* ---------- Overview ---------- */}
      {tab === 'overview' && overview && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label={i18n.overview.totalProducts} value={overview.totalProducts} icon={Package} />
          <StatCard label={i18n.overview.inStock} value={overview.inStock} icon={PackageCheck} tone="text-emerald-600" />
          <StatCard label={i18n.overview.lowStock} value={overview.lowStock} icon={AlertTriangle} tone="text-amber-600" />
          <StatCard label={i18n.overview.outOfStock} value={overview.outOfStock} icon={PackageX} tone="text-destructive" />
          <StatCard label={i18n.overview.totalFlowers} value={overview.totalFlowers} icon={Flower2} />
          <StatCard label={i18n.overview.totalBouquets} value={overview.totalBouquets} icon={Boxes} />
          <StatCard label={i18n.overview.reservedItems} value={overview.reservedUnits} icon={Lock} />
          <StatCard label={i18n.overview.soldToday} value={overview.soldToday} icon={TrendingUp} />
        </motion.div>
      )}

      {/* ---------- Items ---------- */}
      {tab === 'items' && (
        <div className="mt-8">
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[220px] flex-grow">
              <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={i18n.actions.search}
                className="min-h-[44px] w-full rounded-full border border-input bg-background ps-10 pe-4 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="min-h-[44px] rounded-full border border-input bg-background px-4 text-sm">
              <option value="all">{i18n.actions.filterType}: {i18n.actions.all}</option>
              {ITEM_TYPES.map((k) => <option key={k} value={k}>{i18n.types[k]}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[44px] rounded-full border border-input bg-background px-4 text-sm">
              <option value="all">{i18n.actions.filterStatus}: {i18n.actions.all}</option>
              {STATES.map((k) => <option key={k} value={k}>{i18n[k === 'in_stock' ? 'inStock' : k === 'low_stock' ? 'lowStock' : 'outOfStock']}</option>)}
            </select>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-3 text-start">{i18n.table.name}</th>
                  <th className="p-3 text-start">{i18n.table.sku}</th>
                  <th className="p-3 text-start">{i18n.table.type}</th>
                  <th className="p-3 text-end">{i18n.table.quantity}</th>
                  <th className="p-3 text-end">{i18n.table.reserved}</th>
                  <th className="p-3 text-end">{i18n.table.available}</th>
                  <th className="p-3 text-end">{i18n.table.sold}</th>
                  <th className="p-3 text-end">{i18n.table.threshold}</th>
                  <th className="p-3 text-start">{i18n.table.status}</th>
                  <th className="p-3 text-end">{i18n.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr><td colSpan={10} className="p-8 text-center text-muted-foreground">{i18n.table.empty}</td></tr>
                )}
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-border">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        {item.image_url ? (
                          <img src={item.image_url} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                        ) : (
                          <span className="grid h-10 w-10 place-items-center rounded-lg bg-secondary text-muted-foreground"><Flower2 className="h-4 w-4" /></span>
                        )}
                        <span className="font-medium">{nameOf(item)}</span>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-xs text-muted-foreground">{item.sku}</td>
                    <td className="p-3 text-muted-foreground">{i18n.types[item.item_type]}</td>
                    <td className="p-3 text-end">{item.track_inventory ? formatNumber(item.quantity, { locale: t.locale }) : i18n.unlimited}</td>
                    <td className="p-3 text-end text-muted-foreground">{formatNumber(item.reserved, { locale: t.locale })}</td>
                    <td className="p-3 text-end font-semibold">{item.track_inventory ? formatNumber(item.available ?? 0, { locale: t.locale }) : '∞'}</td>
                    <td className="p-3 text-end text-muted-foreground">{formatNumber(item.sold, { locale: t.locale })}</td>
                    <td className="p-3 text-end text-muted-foreground">{formatNumber(item.low_stock_threshold, { locale: t.locale })}</td>
                    <td className="p-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${stateStyles[item.state] || ''}`}>
                        {item.state === 'in_stock' ? i18n.inStock : item.state === 'low_stock' ? i18n.lowStock : i18n.outOfStock}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => quickAdjust(item, -1)} className="rounded-full border border-border p-1.5 hover:border-primary/50" aria-label={i18n.actions.remove}>
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => quickAdjust(item, 1)} className="rounded-full border border-border p-1.5 hover:border-primary/50" aria-label={i18n.actions.add}>
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => { setCreating(false); setEditing({ ...item }); }} className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary/50">
                          {i18n.actions.edit}
                        </button>
                        <button type="button" onClick={() => removeItem(item)} className="rounded-full border border-destructive/40 p-1.5 text-destructive hover:bg-destructive/10" aria-label={i18n.actions.delete}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------- History ---------- */}
      {tab === 'history' && (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-3 text-start">{i18n.history.date}</th>
                <th className="p-3 text-start">{i18n.history.item}</th>
                <th className="p-3 text-end">{i18n.history.change}</th>
                <th className="p-3 text-end">{i18n.history.previous}</th>
                <th className="p-3 text-end">{i18n.history.next}</th>
                <th className="p-3 text-start">{i18n.history.reason}</th>
                <th className="p-3 text-start">{i18n.history.order}</th>
                <th className="p-3 text-start">{i18n.history.admin}</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">{i18n.history.empty}</td></tr>
              )}
              {history.map((entry) => (
                <tr key={entry.id} className="border-t border-border">
                  <td className="p-3 text-xs text-muted-foreground">{new Date(entry.created).toLocaleString(t.locale)}</td>
                  <td className="p-3">{entry.itemName}</td>
                  <td className={`p-3 text-end font-semibold ${entry.change > 0 ? 'text-emerald-600' : entry.change < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {entry.change > 0 ? `+${entry.change}` : entry.change}
                  </td>
                  <td className="p-3 text-end text-muted-foreground">{entry.previousQuantity}</td>
                  <td className="p-3 text-end text-muted-foreground">{entry.newQuantity}</td>
                  <td className="p-3 text-muted-foreground">{i18n.history.reasons[entry.reason] || entry.reason}</td>
                  <td className="p-3 font-mono text-xs text-muted-foreground">{entry.orderNumber || '—'}</td>
                  <td className="p-3 text-muted-foreground">{entry.adminLabel || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------- Alerts ---------- */}
      {tab === 'alerts' && (
        <div className="mt-8 space-y-3">
          <h2 className="font-display text-2xl">{i18n.alerts.title}</h2>
          {alerts.length === 0 ? (
            <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">{i18n.alerts.empty}</p>
          ) : (
            alerts.map((alert) => (
              <div key={alert.id} className="flex items-center gap-3 rounded-2xl border border-[hsl(var(--gold))]/40 bg-[hsl(var(--gold))]/5 p-4">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" strokeWidth={1.9} />
                <div className="min-w-0 flex-grow">
                  <p className="truncate font-medium">{alert.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {alert.available > 0
                      ? i18n.onlyLeft.replace('{n}', alert.available)
                      : i18n.soldOut}
                    {' · '}{i18n.table.threshold}: {alert.threshold}
                  </p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{alert.sku}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------- Recipes ---------- */}
      {tab === 'recipes' && (
        <div className="mt-8 space-y-5">
          <div>
            <h2 className="font-display text-2xl">{i18n.recipes.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{i18n.recipes.hint}</p>
          </div>
          <select
            value={recipeBouquet}
            onChange={(e) => setRecipeBouquet(e.target.value)}
            className="min-h-[44px] w-full max-w-md rounded-full border border-input bg-background px-4 text-sm"
          >
            <option value="">{i18n.recipes.selectBouquet}</option>
            {bouquets.map((b) => <option key={b.id} value={b.id}>{nameOf(b)}</option>)}
          </select>

          {recipeBouquet && (
            <div className="rounded-2xl border border-border bg-card p-5">
              {recipe.length === 0 ? (
                <p className="text-sm text-muted-foreground">{i18n.recipes.empty}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {recipe.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                      <span className="min-w-0 truncate">{c.componentName}</span>
                      <span className="shrink-0 text-sm text-muted-foreground">× {c.quantity}</span>
                      <button type="button" onClick={() => removeRecipeComponent(c.id)} className="shrink-0 text-xs text-destructive hover:underline">
                        {i18n.recipes.remove}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
                <select
                  value={newComponent.componentId}
                  onChange={(e) => setNewComponent((n) => ({ ...n, componentId: e.target.value }))}
                  className="min-h-[44px] min-w-[200px] flex-grow rounded-full border border-input bg-background px-4 text-sm"
                >
                  <option value="">{i18n.recipes.component}</option>
                  {items.filter((i) => i.id !== recipeBouquet).map((i) => (
                    <option key={i.id} value={i.id}>{nameOf(i)} ({i.sku})</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={newComponent.quantity}
                  onChange={(e) => setNewComponent((n) => ({ ...n, quantity: Number(e.target.value) || 1 }))}
                  className="min-h-[44px] w-24 rounded-full border border-input bg-background px-4 text-sm"
                />
                <button type="button" onClick={addRecipeComponent} className="btn-primary inline-flex min-h-[44px] items-center gap-2 px-5 text-sm">
                  <Plus className="h-4 w-4" /> {i18n.recipes.add}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- Edit / create modal ---------- */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setEditing(null)}>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-background p-6 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-display text-2xl">{creating ? i18n.actions.newItem : i18n.actions.edit}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-full p-2 hover:bg-secondary" aria-label={i18n.actions.cancel}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.sku}</span>
                <input value={editing.sku || ''} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} disabled={!creating} className="sf-input disabled:opacity-60" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.type}</span>
                <select value={editing.item_type} onChange={(e) => setEditing({ ...editing, item_type: e.target.value })} className="sf-input">
                  {ITEM_TYPES.map((k) => <option key={k} value={k}>{i18n.types[k]}</option>)}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.name} (EN)</span>
                <input value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="sf-input" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.name} (AR)</span>
                <input value={editing.name_ar || ''} onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })} className="sf-input" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.quantity}</span>
                <input type="number" min={0} value={editing.quantity ?? 0} onChange={(e) => setEditing({ ...editing, quantity: Number(e.target.value) || 0 })} className="sf-input" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.threshold}</span>
                <input type="number" min={0} value={editing.low_stock_threshold ?? 5} onChange={(e) => setEditing({ ...editing, low_stock_threshold: Number(e.target.value) || 0 })} className="sf-input" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">{i18n.table.maxPerOrder}</span>
                <input type="number" min={0} value={editing.max_per_order ?? 0} onChange={(e) => setEditing({ ...editing, max_per_order: Number(e.target.value) || 0 })} className="sf-input" />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block text-muted-foreground">Option key</span>
                <input value={editing.option_key || ''} onChange={(e) => setEditing({ ...editing, option_key: e.target.value })} className="sf-input" />
              </label>
              <label className="flex items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" checked={editing.track_inventory !== false} onChange={(e) => setEditing({ ...editing, track_inventory: e.target.checked })} className="h-4 w-4" />
                <span>{i18n.actions.trackInventory}</span>
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="mb-1.5 block text-muted-foreground">{i18n.actions.reason}</span>
                <input value={editing.reason || ''} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} className="sf-input" />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="min-h-[44px] rounded-full border border-border px-5 text-sm">
                {i18n.actions.cancel}
              </button>
              <button type="button" onClick={saveEditing} disabled={saving} className="btn-primary inline-flex min-h-[44px] items-center gap-2 px-6 text-sm disabled:opacity-50">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {creating ? i18n.actions.create : i18n.actions.save}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

export default AdminInventoryPage;
