'use client';

import { useState, useEffect } from 'react';
import { LoadingSpinner } from '@/components/loading-spinner';
import { Settings, Database, Store, Phone, MapPin, Clock, ShoppingBag, Check, FileText } from 'lucide-react';

type Legal = { cnpj: string; farmaceutico_rt: string; crf: string; sac: string; email: string };
const emptyLegal: Legal = { cnpj: '', farmaceutico_rt: '', crf: '', sac: '', email: '' };

export default function AdminConfiguracoesPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Config editável do app
  const [minOrder, setMinOrder] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Dados legais (rodapé), por loja
  const [legal, setLegal] = useState<Legal>(emptyLegal);
  const [savingLegal, setSavingLegal] = useState(false);
  const [legalMsg, setLegalMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/settings').then(r => r.json()).catch(() => ({})),
      fetch('/api/admin/app-config').then(r => r.json()).catch(() => ({})),
    ]).then(([loja, cfg]) => {
      setSettings(loja ?? {});
      setMinOrder(String(cfg?.min_order_value ?? '0'));
      setLegal({ ...emptyLegal, ...(cfg?.legal ?? {}) });
    }).finally(() => setLoading(false));
  }, []);

  async function salvarLegal() {
    setSavingLegal(true);
    setLegalMsg(null);
    try {
      const r = await fetch('/api/admin/app-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ legal }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Falha ao salvar.');
      setLegalMsg({ tipo: 'ok', texto: 'Dados legais salvos!' });
    } catch (e) {
      setLegalMsg({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Falha ao salvar.' });
    } finally {
      setSavingLegal(false);
    }
  }

  async function salvarMinimo() {
    setSaving(true);
    setMsg(null);
    try {
      const r = await fetch('/api/admin/app-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ min_order_value: minOrder }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Falha ao salvar.');
      setMinOrder(String(j.min_order_value));
      setMsg({ tipo: 'ok', texto: 'Pedido mínimo salvo!' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Falha ao salvar.' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <Settings size={24} className="text-[#CD0301]" />
        <div>
          <h1 className="text-2xl font-bold">Configurações da Loja</h1>
          <p className="text-sm text-[#666666] flex items-center gap-1.5 mt-1">
            <Database size={14} /> Dados da loja sincronizados do ERP via Supabase
          </p>
        </div>
      </div>

      {/* --- Config editável do app --- */}
      <div className="bg-white rounded-xl p-6 shadow-sm max-w-lg mb-6">
        <div className="flex items-center gap-2 mb-4">
          <ShoppingBag size={20} className="text-[#CD0301]" />
          <h2 className="text-lg font-bold">Pedido mínimo</h2>
        </div>
        <label className="text-sm font-medium text-[#666666]">Valor mínimo do pedido (R$)</label>
        <div className="flex items-center gap-3 mt-1.5">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666] text-sm">R$</span>
            <input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={minOrder}
              onChange={e => { setMinOrder(e.target.value); setMsg(null); }}
              className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]"
              placeholder="0,00"
            />
          </div>
          <button
            onClick={salvarMinimo}
            disabled={saving}
            className="rounded-lg bg-[#CD0301] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B00301] disabled:opacity-60"
          >
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
        <p className="text-xs text-[#666666] mt-2">Use <b>0</b> para não exigir valor mínimo. Vale para o carrinho (retirada e entrega). O mínimo por bairro continua na tela <b>Bairros</b>.</p>
        {msg && (
          <p className={`mt-2 text-sm flex items-center gap-1.5 ${msg.tipo === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
            {msg.tipo === 'ok' && <Check size={15} />}{msg.texto}
          </p>
        )}
      </div>

      {/* --- Dados legais (rodapé), editáveis por loja --- */}
      <div className="bg-white rounded-xl p-6 shadow-sm max-w-lg mb-6">
        <div className="flex items-center gap-2 mb-1">
          <FileText size={20} className="text-[#CD0301]" />
          <h2 className="text-lg font-bold">Dados legais (rodapé)</h2>
        </div>
        <p className="text-xs text-[#666666] mb-4">Aparecem no rodapé do site. Cada campo só é exibido quando preenchido.</p>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium text-[#666666]">CNPJ</label>
            <input value={legal.cnpj} onChange={e => { setLegal(l => ({ ...l, cnpj: e.target.value })); setLegalMsg(null); }} placeholder="00.000.000/0005-24" className="mt-1 w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-[#666666]">Farmacêutico(a) responsável</label>
              <input value={legal.farmaceutico_rt} onChange={e => { setLegal(l => ({ ...l, farmaceutico_rt: e.target.value })); setLegalMsg(null); }} placeholder="Nome completo" className="mt-1 w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]" />
            </div>
            <div>
              <label className="text-sm font-medium text-[#666666]">CRF</label>
              <input value={legal.crf} onChange={e => { setLegal(l => ({ ...l, crf: e.target.value })); setLegalMsg(null); }} placeholder="CRF-PA 0000" className="mt-1 w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-[#666666]">SAC (telefone)</label>
              <input value={legal.sac} onChange={e => { setLegal(l => ({ ...l, sac: e.target.value })); setLegalMsg(null); }} placeholder="(94) 0000-0000" className="mt-1 w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]" />
            </div>
            <div>
              <label className="text-sm font-medium text-[#666666]">E-mail de contato</label>
              <input value={legal.email} onChange={e => { setLegal(l => ({ ...l, email: e.target.value })); setLegalMsg(null); }} placeholder="contato@poupefarma.com" className="mt-1 w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#CD0301]" />
            </div>
          </div>
        </div>
        <button onClick={salvarLegal} disabled={savingLegal} className="mt-4 rounded-lg bg-[#CD0301] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B00301] disabled:opacity-60">
          {savingLegal ? 'Salvando…' : 'Salvar dados legais'}
        </button>
        {legalMsg && (
          <p className={`mt-2 text-sm flex items-center gap-1.5 ${legalMsg.tipo === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
            {legalMsg.tipo === 'ok' && <Check size={15} />}{legalMsg.texto}
          </p>
        )}
      </div>

      {/* --- Dados da loja (vêm do ERP, só leitura) --- */}
      <div className="bg-white rounded-xl p-6 shadow-sm max-w-lg space-y-5">
        <p className="text-xs text-[#666666] -mt-1 mb-1">Dados abaixo vêm do ERP (somente leitura).</p>
        <div className="flex items-start gap-3">
          <Store size={20} className="text-[#CD0301] mt-0.5" />
          <div>
            <label className="text-sm font-medium text-[#666666]">Nome da loja</label>
            <p className="text-base font-semibold mt-0.5">{settings?.store_name || '—'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Phone size={20} className="text-[#CD0301] mt-0.5" />
          <div>
            <label className="text-sm font-medium text-[#666666]">WhatsApp</label>
            <p className="text-base font-semibold mt-0.5">{settings?.whatsapp_number || '—'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <MapPin size={20} className="text-[#CD0301] mt-0.5" />
          <div>
            <label className="text-sm font-medium text-[#666666]">Endereço</label>
            <p className="text-base font-semibold mt-0.5">{settings?.store_address || '—'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Clock size={20} className="text-[#CD0301] mt-0.5" />
          <div>
            <label className="text-sm font-medium text-[#666666]">Horário de funcionamento</label>
            <p className="text-base font-semibold mt-0.5">{settings?.store_hours || '—'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
