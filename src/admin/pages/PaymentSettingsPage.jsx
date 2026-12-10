import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, Lock, Save, ShieldCheck, TriangleAlert, Zap } from 'lucide-react'
import { api } from '@/api/client'
import { useAuth } from '@/context/auth/useAuth'
import { hasRole } from '@/services/authService'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, Toggle, inputCls, useToast } from '../ui'

function SecretInput({ label, value, onChange, masked, hasSaved, onClear, placeholder, help }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-ink">{label}</label>
        {hasSaved && !value && (
          <div className="flex items-center gap-2">
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
              Saved: {masked}
            </span>
            {onClear && (
              <button type="button" onClick={onClear} className="text-[11px] font-semibold text-rose-600 hover:underline">
                Clear
              </button>
            )}
          </div>
        )}
      </div>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={hasSaved ? 'Leave blank to keep existing secret' : placeholder}
          autoComplete="new-password"
          className={`${inputCls} pr-9 font-mono text-xs`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide secret' : 'Show secret'}
          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {help && <p className="mt-1 text-[11px] text-slate-500">{help}</p>}
    </div>
  )
}

/**
 * Super-Admin-only Razorpay Gateway configuration page (/admin/payment-settings).
 * Supports independent Development (Test) and Production (Live) Key IDs, Secret Keys,
 * Webhook Secrets, live credential verification, and Sandbox simulator toggle.
 */
export default function PaymentSettingsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const isSuperAdmin = hasRole(user, 'SUPER_ADMIN')

  const q = useQuery({
    queryKey: ['admin', 'payment-settings'],
    queryFn: () => api('/admin/payment-settings'),
    enabled: isSuperAdmin,
  })

  const [form, setForm] = useState({
    mode: 'DEVELOPMENT',
    devKeyId: '',
    devKeySecret: '',
    devWebhookSecret: '',
    prodKeyId: '',
    prodKeySecret: '',
    prodWebhookSecret: '',
    sandboxFallback: true,
    clearDevKeySecret: false,
    clearDevWebhookSecret: false,
    clearProdKeySecret: false,
    clearProdWebhookSecret: false,
  })
  const [testResult, setTestResult] = useState(null)

  useEffect(() => {
    if (!q.data) return
    setForm({
      mode: q.data.mode ?? 'DEVELOPMENT',
      devKeyId: q.data.devKeyId ?? '',
      devKeySecret: '',
      devWebhookSecret: '',
      prodKeyId: q.data.prodKeyId ?? '',
      prodKeySecret: '',
      prodWebhookSecret: '',
      sandboxFallback: Boolean(q.data.sandboxFallback),
      clearDevKeySecret: false,
      clearDevWebhookSecret: false,
      clearProdKeySecret: false,
      clearProdWebhookSecret: false,
    })
  }, [q.data])

  const save = useMutation({
    mutationFn: (payload) => api('/admin/payment-settings', { method: 'PUT', body: payload }),
    onSuccess: (res) => {
      qc.setQueryData(['admin', 'payment-settings'], res)
      setTestResult(null)
      toast(`Razorpay settings saved (${res.mode} mode active)`)
    },
  })

  const testKeys = useMutation({
    mutationFn: ({ targetMode }) =>
      api('/admin/payment-settings/test', {
        method: 'POST',
        body: {
          mode: targetMode,
          keyId: targetMode === 'PRODUCTION' ? form.prodKeyId.trim() : form.devKeyId.trim(),
          keySecret: (targetMode === 'PRODUCTION' ? form.prodKeySecret.trim() : form.devKeySecret.trim()) || undefined,
        },
      }),
    onSuccess: (res, vars) => {
      setTestResult({ mode: vars.targetMode, ...res })
      toast(res.message, res.ok ? 'success' : 'error')
    },
    onError: (err, vars) => {
      setTestResult({ mode: vars.targetMode, ok: false, message: err?.message ?? 'Verification failed' })
    },
  })

  if (!isSuperAdmin) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
        <p className="flex items-center gap-2 font-bold">
          <Lock className="size-4" /> Super Admin Access Only
        </p>
        <p className="mt-1">Only a SUPER ADMIN can view or configure Razorpay API Keys and Production/Development gateway mode.</p>
      </div>
    )
  }

  if (q.isPending) return <Spinner />
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />

  const data = q.data
  const webhookFullUrl = typeof window !== 'undefined' ? `${window.location.origin}${data.webhookPath}` : data.webhookPath

  const handleSave = (e) => {
    e.preventDefault()
    save.mutate({
      mode: form.mode,
      devKeyId: form.devKeyId.trim() || null,
      ...(form.devKeySecret.trim() ? { devKeySecret: form.devKeySecret.trim() } : {}),
      ...(form.devWebhookSecret.trim() ? { devWebhookSecret: form.devWebhookSecret.trim() } : {}),
      prodKeyId: form.prodKeyId.trim() || null,
      ...(form.prodKeySecret.trim() ? { prodKeySecret: form.prodKeySecret.trim() } : {}),
      ...(form.prodWebhookSecret.trim() ? { prodWebhookSecret: form.prodWebhookSecret.trim() } : {}),
      sandboxFallback: form.sandboxFallback,
      clearDevKeySecret: form.clearDevKeySecret,
      clearDevWebhookSecret: form.clearDevWebhookSecret,
      clearProdKeySecret: form.clearProdKeySecret,
      clearProdWebhookSecret: form.clearProdWebhookSecret,
    })
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <PageHeader
        title="Payment Gateway (Razorpay)"
        subtitle="Super Admin configuration for Razorpay Standard Checkout, Orders API, Webhooks & Development / Production mode."
        actions={
          <Badge tone={form.mode === 'PRODUCTION' ? 'PUBLISHED' : 'DRAFT'}>
            Active: {form.mode === 'PRODUCTION' ? 'PRODUCTION (LIVE)' : 'DEVELOPMENT (TEST)'}
          </Badge>
        }
      />

      {/* Mode Switch Card */}
      <Card title="Gateway Environment Mode">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, mode: 'DEVELOPMENT' }))}
              className={`rounded-lg border p-4 text-left transition ${
                form.mode === 'DEVELOPMENT' ? 'border-primary-600 bg-primary-50/70 ring-1 ring-primary-600' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">Development / Test Mode</span>
                {form.mode === 'DEVELOPMENT' && <CheckCircle2 className="size-4 text-primary-600" />}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Uses Razorpay Test Keys (`rzp_test_...`) for real Test UPI/Card checkout, or optional Sandbox Simulator if keys are empty.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, mode: 'PRODUCTION' }))}
              className={`rounded-lg border p-4 text-left transition ${
                form.mode === 'PRODUCTION' ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">Production / Live Mode</span>
                {form.mode === 'PRODUCTION' && <CheckCircle2 className="size-4 text-emerald-600" />}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Processes real customer payments using Live Keys (`rzp_live_...`). Dev Sandbox Simulator is strictly disabled.
              </p>
            </button>
          </div>

          {form.mode === 'DEVELOPMENT' && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-bold text-ink">Allow Dev Sandbox Simulator when Test Keys are empty</p>
                <p className="text-[11px] text-slate-500">
                  When OFF (or once Test Keys below are filled), checkout always launches real Razorpay Standard Checkout (`checkout.razorpay.com`).
                </p>
              </div>
              <Toggle checked={form.sandboxFallback} onChange={(v) => setForm((f) => ({ ...f, sandboxFallback: v }))} label="Sandbox fallback" />
            </div>
          )}

          {form.mode === 'PRODUCTION' && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>
                Production mode accepts real money payments via Razorpay Live Checkout. Verify your Production keys below before saving.
              </span>
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Development Keys */}
        <Card
          title="Development Credentials (Test Keys)"
          actions={
            <Button
              size="sm"
              icon={Zap}
              busy={testKeys.isPending && testKeys.variables?.targetMode === 'DEVELOPMENT'}
              onClick={() => testKeys.mutate({ targetMode: 'DEVELOPMENT' })}
            >
              Verify Test Keys
            </Button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Development API Key ID</label>
              <input
                value={form.devKeyId}
                onChange={(e) => setForm((f) => ({ ...f, devKeyId: e.target.value }))}
                placeholder="rzp_test_xxxxxxxxxxxxxx"
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
            <SecretInput
              label="Development API Secret Key"
              value={form.devKeySecret}
              onChange={(v) => setForm((f) => ({ ...f, devKeySecret: v, clearDevKeySecret: false }))}
              masked={data.devKeySecretMasked}
              hasSaved={data.hasDevKeySecret && !form.clearDevKeySecret}
              onClear={() => setForm((f) => ({ ...f, devKeySecret: '', clearDevKeySecret: true }))}
              placeholder="Enter Razorpay Test Key Secret"
            />
            <SecretInput
              label="Development Webhook Secret (Optional)"
              value={form.devWebhookSecret}
              onChange={(v) => setForm((f) => ({ ...f, devWebhookSecret: v, clearDevWebhookSecret: false }))}
              masked={data.devWebhookSecretMasked}
              hasSaved={data.hasDevWebhookSecret && !form.clearDevWebhookSecret}
              onClear={() => setForm((f) => ({ ...f, devWebhookSecret: '', clearDevWebhookSecret: true }))}
              placeholder="Webhook secret from Razorpay Test Dashboard"
              help="Used to verify X-Razorpay-Signature on /api/v1/webhooks/razorpay."
            />
          </div>
        </Card>

        {/* Production Keys */}
        <Card
          title="Production Credentials (Live Keys)"
          actions={
            <Button
              size="sm"
              icon={Zap}
              busy={testKeys.isPending && testKeys.variables?.targetMode === 'PRODUCTION'}
              onClick={() => testKeys.mutate({ targetMode: 'PRODUCTION' })}
            >
              Verify Live Keys
            </Button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Production API Key ID</label>
              <input
                value={form.prodKeyId}
                onChange={(e) => setForm((f) => ({ ...f, prodKeyId: e.target.value }))}
                placeholder="rzp_live_xxxxxxxxxxxxxx"
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
            <SecretInput
              label="Production API Secret Key"
              value={form.prodKeySecret}
              onChange={(v) => setForm((f) => ({ ...f, prodKeySecret: v, clearProdKeySecret: false }))}
              masked={data.prodKeySecretMasked}
              hasSaved={data.hasProdKeySecret && !form.clearProdKeySecret}
              onClear={() => setForm((f) => ({ ...f, prodKeySecret: '', clearProdKeySecret: true }))}
              placeholder="Enter Razorpay Live Key Secret"
            />
            <SecretInput
              label="Production Webhook Secret (Recommended)"
              value={form.prodWebhookSecret}
              onChange={(v) => setForm((f) => ({ ...f, prodWebhookSecret: v, clearProdWebhookSecret: false }))}
              masked={data.prodWebhookSecretMasked}
              hasSaved={data.hasProdWebhookSecret && !form.clearProdWebhookSecret}
              onClear={() => setForm((f) => ({ ...f, prodWebhookSecret: '', clearProdWebhookSecret: true }))}
              placeholder="Webhook secret from Razorpay Live Dashboard"
              help="Recommended for server-to-server order.paid & payment.captured sync."
            />
          </div>
        </Card>
      </div>

      {testResult && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-semibold ${
            testResult.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          <KeyRound className="size-4 shrink-0" />
          <span>
            [{testResult.mode}] {testResult.message}
          </span>
        </div>
      )}

      {/* Webhook & Security Docs Reference */}
      <Card title="Razorpay Webhook & Verification Details">
        <div className="space-y-2 text-xs text-slate-600">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck className="size-4 text-emerald-600" /> HMAC-SHA256 Server Verification Enabled (`razorpay_order_id + "|" + razorpay_payment_id` + Raw Body Webhook)
          </p>
          <div className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-700">Webhook Endpoint:</span>
            <code className="flex-1 truncate font-mono text-ink">{webhookFullUrl}</code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(webhookFullUrl)
                toast('Webhook URL copied')
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
            >
              <Copy className="size-3" /> Copy
            </button>
          </div>
          <p>
            Enable Razorpay Dashboard webhook events: <strong>payment.captured</strong>, <strong>order.paid</strong>, <strong>payment.failed</strong>, and <strong>refund.processed</strong>.
          </p>
        </div>
      </Card>

      {save.error && <ErrorBox error={save.error} />}

      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <span className="text-xs text-slate-500">
          Active checkout path: <strong>{data.runtime?.allowSandbox ? 'Dev Sandbox Simulator' : `Real Razorpay (${data.runtime?.activeMode})`}</strong>
        </span>
        <Button type="submit" variant="primary" icon={Save} busy={save.isPending}>
          Save Gateway Settings
        </Button>
      </div>
    </form>
  )
}
