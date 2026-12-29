'use client';

import { useState, useEffect } from 'react';
import { LoadingSpinner } from '@/components/loading-spinner';
import { Settings, Database, Store, Phone, MapPin, Clock, ShoppingBag, Check } from 'lucide-react';

export default function AdminConfiguracoesPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Config editável do app
  const [minOrder, setMinOrder] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/settings').then(r => r.json()).catch(() => ({})),
      fetch('/api/admin/app-config').then(r => r.json()).catch(() => ({})),
    ]).then(([loja, cfg]) => {
      setSettings(loja ?? {});
      setMinOrder(String(cfg?.min_order_value ?? '0'));
    }).finally(() => setLoading(false));
  }, []);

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
