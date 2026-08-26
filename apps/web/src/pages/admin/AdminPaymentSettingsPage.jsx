import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Loader2, Save, ArrowLeft, ShieldCheck, AlertTriangle, Banknote, CreditCard } from 'lucide-react';
import { paymentApi } from '@/lib/paymentClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';

function AdminPaymentSettingsPage() {
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  useEffect(() => {
    paymentApi.adminSettings().then((d) => {
      setData(d);
      const s = d.settings || {};
      setForm({
        qi_card_enabled: !!s.qi_card_enabled,
        qi_card_mode: s.qi_card_mode || 'test',
        paytabs_enabled: !!s.paytabs_enabled,
        paytabs_mode: s.paytabs_mode || 'test',
        cod_enabled: !!s.cod_enabled,
        cod_min_order_cents: s.cod_min_order_cents || 0,
        cod_max_order_cents: s.cod_max_order_cents || 0,
        cod_fee_cents: s.cod_fee_cents || 0,
        cod_allowed_areas: Array.isArray(s.cod_allowed_areas) ? s.cod_allowed_areas.join(', ') : '',
        default_currency: s.default_currency || 'IQD',
      });
    }).finally(() => setLoading(false));
  }, []);

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!form || saving) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        cod_allowed_areas: form.cod_allowed_areas.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const d = await paymentApi.updateAdminSettings(payload);
      setData(d);
      toast({ title: t.admin.saved });
    } catch (err) {
      toast({ title: t.admin.settings, description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <div className="section-rail flex justify-center py-20">
        <Helmet><title>{t.admin.settings} | {t.admin.dashboard}</title></Helmet>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const gw = data?.gatewayStatus || {};

  return (
    <div className="section-rail py-10 sm:py-14">
      <Helmet>
        <title>{t.admin.settings} | {t.admin.dashboard}</title>
        <meta name="description" content={t.admin.settings} />
        <html lang={lang} />
      </Helmet>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">{t.admin.settings}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.admin.dashboard} · {t.brandEn}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/payments" className="btn-outline"><ArrowLeft className="h-4 w-4" /> {t.admin.payments}</Link>
          <Link to="/store" className="btn-outline">{t.admin.backToSite}</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Qi Card */}
        <GatewayCard
          icon={CreditCard}
          title={t.admin.qiCard}
          enabled={form.qi_card_enabled}
          mode={form.qi_card_mode}
          configured={gw.qi_card?.configured}
          onToggle={(v) => update('qi_card_enabled', v)}
          onMode={(v) => update('qi_card_mode', v)}
          t={t}
        />

        {/* PayTabs */}
        <GatewayCard
          icon={CreditCard}
          title={t.admin.paytabs}
          enabled={form.paytabs_enabled}
          mode={form.paytabs_mode}
          configured={gw.paytabs?.configured}
          onToggle={(v) => update('paytabs_enabled', v)}
          onMode={(v) => update('paytabs_mode', v)}
          t={t}
        />
      </div>

      {/* COD settings */}
      <div className="mt-6 rounded-3xl border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <Banknote className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl">{t.admin.codSettings}</h2>
          <Toggle checked={form.cod_enabled} onChange={(v) => update('cod_enabled', v)} label={form.cod_enabled ? t.admin.enable : t.admin.disable} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t.admin.minOrder}>
            <input type="number" className="sf-input" value={form.cod_min_order_cents} onChange={(e) => update('cod_min_order_cents', Number(e.target.value))} />
          </Field>
          <Field label={t.admin.maxOrder}>
            <input type="number" className="sf-input" value={form.cod_max_order_cents} onChange={(e) => update('cod_max_order_cents', Number(e.target.value))} />
          </Field>
          <Field label={t.admin.codFee}>
            <input type="number" className="sf-input" value={form.cod_fee_cents} onChange={(e) => update('cod_fee_cents', Number(e.target.value))} />
          </Field>
          <div className="sm:col-span-3">
            <Field label={t.admin.allowedAreas}>
              <input className="sf-input" value={form.cod_allowed_areas} onChange={(e) => update('cod_allowed_areas', e.target.value)} placeholder="Baghdad, Erbil, Basra" />
            </Field>
          </div>
          <Field label="Currency">
            <input className="sf-input" value={form.default_currency} onChange={(e) => update('default_currency', e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <button type="button" onClick={save} disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t.admin.save}
        </button>
      </div>
    </div>
  );
}

function GatewayCard({ icon: Icon, title, enabled, mode, configured, onToggle, onMode, t }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl">{title}</h2>
        </div>
        <Toggle checked={enabled} onChange={onToggle} label={enabled ? t.admin.enable : t.admin.disable} />
      </div>

      <div className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-sm ${configured ? 'bg-[hsl(var(--olive))/0.1] text-[hsl(var(--olive))]' : 'bg-amber-500/10 text-amber-700'}`}>
        {configured ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
        <div>
          <p className="font-medium">{configured ? t.admin.configured : t.admin.notConfigured}</p>
          {!configured && <p className="mt-0.5 text-xs opacity-80">{t.admin.notConfiguredDesc}</p>}
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">{t.admin.gatewayStatus}</p>
        <div className="inline-flex rounded-full border border-border p-1">
          <button type="button" onClick={() => onMode('test')} className={`rounded-full px-4 py-1.5 text-sm transition ${mode === 'test' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{t.admin.testMode}</button>
          <button type="button" onClick={() => onMode('live')} className={`rounded-full px-4 py-1.5 text-sm transition ${mode === 'live' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{t.admin.liveMode}</button>
        </div>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition ${checked ? 'bg-primary' : 'bg-secondary'}`}
      aria-label={label}
      aria-pressed={checked}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-6 rtl:-translate-x-6' : 'translate-x-1 rtl:-translate-x-1'}`} />
    </button>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export default AdminPaymentSettingsPage;
