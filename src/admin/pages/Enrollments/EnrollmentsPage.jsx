import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CalendarPlus, Download, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { api, download, qs } from '@/api/client'
import { useAuth } from '@/context/auth/useAuth'
import { hasRole } from '@/services/authService'
import { Badge, Button, Card, Empty, ErrorBox, formatDateTime, inputCls, Modal, PageHeader, Spinner, useConfirm, useToast } from '../../ui'

const formatPaise = (p) => `₹${((p ?? 0) / 100).toFixed(2)}`

function GrantEnrollmentModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    userId: '',
    productType: 'SERIES',
    seriesId: '',
    passId: '',
    source: 'ADMIN_GRANT',
    validityMonths: 12,
    notes: '',
  })

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', 'grant-picker'],
    queryFn: () => api('/admin/users?pageSize=200'),
  })
  const seriesQuery = useQuery({
    queryKey: ['admin', 'series', 'grant-picker'],
    queryFn: () => api('/admin/series?pageSize=200'),
  })
  const passesQuery = useQuery({
    queryKey: ['admin', 'passes', 'grant-picker'],
    queryFn: () => api('/admin/passes?pageSize=100'),
  })

  const grant = useMutation({
    mutationFn: (body) => api('/admin/enrollments', { method: 'POST', body }),
    onSuccess: () => {
      onCreated()
      onClose()
    },
  })

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = () => {
    grant.mutate({
      userId: form.userId,
      productType: form.productType,
      ...(form.productType === 'SERIES' ? { seriesId: form.seriesId } : { passId: form.passId }),
      source: form.source,
      validityMonths: Number(form.validityMonths || 12),
      notes: form.notes.trim() || undefined,
    })
  }

  return (
    <Modal
      title="Grant Enrollment"
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={grant.isPending} disabled={!form.userId || (form.productType === 'SERIES' ? !form.seriesId : !form.passId)} onClick={submit}>
            Grant Access
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="block">
          <span className="mb-1 block font-semibold text-ink">Student</span>
          <select value={form.userId} onChange={set('userId')} className={inputCls}>
            <option value="">Select user…</option>
            {(usersQuery.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email || u.mobile || u.id})
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Product Type</span>
            <select value={form.productType} onChange={set('productType')} className={inputCls}>
              <option value="SERIES">Test Series</option>
              <option value="PASS">Pass</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Source</span>
            <select value={form.source} onChange={set('source')} className={inputCls}>
              <option value="ADMIN_GRANT">Admin Grant</option>
              <option value="PROMO">Promo</option>
              <option value="FREE">Free</option>
            </select>
          </label>
        </div>

        {form.productType === 'SERIES' ? (
          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Test Series</span>
            <select value={form.seriesId} onChange={set('seriesId')} className={inputCls}>
              <option value="">Select series…</option>
              {(seriesQuery.data?.items ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Pass</span>
            <select value={form.passId} onChange={set('passId')} className={inputCls}>
              <option value="">Select pass…</option>
              {(passesQuery.data?.items ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          <span className="mb-1 block font-semibold text-ink">Validity (Months)</span>
          <input type="number" min={1} max={120} value={form.validityMonths} onChange={set('validityMonths')} className={inputCls} />
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold text-ink">Notes</span>
          <input type="text" value={form.notes} onChange={set('notes')} placeholder="Optional reason or offline receipt reference" className={inputCls} />
        </label>

        {grant.error && <ErrorBox error={grant.error} />}
      </div>
    </Modal>
  )
}

export default function EnrollmentsPage() {
  const { user: me } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const canWrite = hasRole(me, 'ADMIN')

  const [tab, setTab] = useState('enrollments')
  const [q, setQ] = useState('')
  const [enrStatus, setEnrStatus] = useState('')
  const [orderStatus, setOrderStatus] = useState('')
  const [grantOpen, setGrantOpen] = useState(false)

  const enrollments = useQuery({
    queryKey: ['admin', 'enrollments', q, enrStatus],
    queryFn: () => api(`/admin/enrollments${qs({ q: q.trim(), status: enrStatus || undefined, pageSize: 50 })}`),
    enabled: tab === 'enrollments',
  })

  const orders = useQuery({
    queryKey: ['admin', 'orders', q, orderStatus],
    queryFn: () => api(`/admin/orders${qs({ q: q.trim(), status: orderStatus || undefined, pageSize: 50 })}`),
    enabled: tab === 'orders',
  })

  const updateEnr = useMutation({
    mutationFn: ({ id, body }) => api(`/admin/enrollments/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast('Enrollment updated')
      qc.invalidateQueries({ queryKey: ['admin', 'enrollments'] })
    },
  })

  const reconcile = useMutation({
    mutationFn: (id) => api(`/admin/orders/${id}/reconcile`, { method: 'POST', body: {} }),
    onSuccess: (res) => {
      toast(`Order reconciled (${res.action})`)
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      qc.invalidateQueries({ queryKey: ['admin', 'enrollments'] })
    },
  })

  const statusTone = (row) => {
    if (row.revokedAt) return { label: 'Revoked', tone: 'red' }
    if (new Date(row.expiresAt) <= new Date()) return { label: 'Expired', tone: 'amber' }
    return { label: 'Active', tone: 'green' }
  }

  return (
    <div>
      <PageHeader
        title="Enrollments & Orders"
        subtitle="Manage student test-series & pass access, expiries, revocations, and payment reconciliation."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              icon={Download}
              onClick={() => download('/admin/enrollments/export', 'enrollments-export.csv')}
            >
              Export CSV
            </Button>
            {canWrite && (
              <Button variant="primary" icon={Plus} onClick={() => setGrantOpen(true)}>
                Grant Access
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-4 flex gap-2 border-b border-slate-200">
        {[
          { id: 'enrollments', label: 'Enrollments' },
          { id: 'orders', label: 'Orders & Reconciliation' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold transition ${
              tab === t.id ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tab === 'enrollments' ? 'Search student, email, series or pass…' : 'Search order, invoice or student…'}
              className={`${inputCls} pl-9`}
            />
          </div>
          {tab === 'enrollments' ? (
            <select value={enrStatus} onChange={(e) => setEnrStatus(e.target.value)} className={`${inputCls} w-auto`}>
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="EXPIRED">Expired</option>
              <option value="REVOKED">Revoked</option>
            </select>
          ) : (
            <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)} className={`${inputCls} w-auto`}>
              <option value="">All statuses</option>
              <option value="CREATED">Created</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          )}
        </div>

        {tab === 'enrollments' ? (
          enrollments.isPending ? (
            <div className="p-8 text-center">
              <Spinner />
            </div>
          ) : enrollments.isError ? (
            <ErrorBox error={enrollments.error} />
          ) : !(enrollments.data?.items?.length > 0) ? (
            <Empty title="No enrollments found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Source</th>
                    <th className="px-3 py-3">Validity</th>
                    <th className="px-3 py-3">Status</th>
                    {canWrite && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrollments.data.items.map((r) => {
                    const st = statusTone(r)
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{r.user?.name}</div>
                          <div className="text-xs text-slate-500">{r.user?.email || r.user?.mobile}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-ink">{r.series?.title ?? r.pass?.title ?? '—'}</div>
                          <div className="text-xs text-slate-500">
                            {r.productType}
                            {r.order?.invoiceNo ? ` • ${r.order.invoiceNo}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-slate-600">{r.source}</td>
                        <td className="px-3 py-3 text-xs text-slate-600">
                          <div>Start: {formatDateTime(r.startsAt)}</div>
                          <div>End: {formatDateTime(r.expiresAt)}</div>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </td>
                        {canWrite && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                icon={CalendarPlus}
                                onClick={async () => {
                                  const ok = await confirm({ title: 'Extend validity by 3 months?', message: `Extends access for ${r.user?.name}.`, confirmLabel: 'Extend +3 mo' })
                                  if (ok) updateEnr.mutate({ id: r.id, body: { extendMonths: 3 } })
                                }}
                              >
                                +3m
                              </Button>
                              {r.revokedAt ? (
                                <Button
                                  size="sm"
                                  icon={RotateCcw}
                                  onClick={() => updateEnr.mutate({ id: r.id, body: { revoke: false } })}
                                >
                                  Restore
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  icon={Ban}
                                  onClick={async () => {
                                    const ok = await confirm({
                                      title: 'Revoke enrollment access?',
                                      message: `${r.user?.name} will immediately lose access to locked tests.`,
                                      confirmLabel: 'Revoke',
                                      danger: true,
                                    })
                                    if (ok) updateEnr.mutate({ id: r.id, body: { revoke: true } })
                                  }}
                                >
                                  Revoke
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : orders.isPending ? (
          <div className="p-8 text-center">
            <Spinner />
          </div>
        ) : orders.isError ? (
          <ErrorBox error={orders.error} />
        ) : !(orders.data?.items?.length > 0) ? (
          <Empty title="No orders found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order / Invoice</th>
                  <th className="px-3 py-3">Student</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  {canWrite && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.data.items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-semibold text-ink">{o.invoiceNo ?? o.id}</div>
                      {o.providerOrderId && <div className="text-slate-500">{o.providerOrderId}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink">{o.user?.name}</div>
                      <div className="text-xs text-slate-500">{o.user?.email || o.user?.mobile}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink">{o.productTitle}</div>
                      <div className="text-xs text-slate-500">{o.enrollments?.length ? 'Enrollment linked' : 'No enrollment'}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-ink">{formatPaise(o.amountPaise)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={o.status === 'PAID' ? 'green' : o.status === 'CREATED' ? 'amber' : 'red'}>{o.status}</Badge>
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          icon={RefreshCw}
                          busy={reconcile.isPending && reconcile.variables === o.id}
                          onClick={() => reconcile.mutate(o.id)}
                        >
                          Reconcile
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {grantOpen && (
        <GrantEnrollmentModal
          onClose={() => setGrantOpen(false)}
          onCreated={() => {
            toast('Enrollment granted')
            qc.invalidateQueries({ queryKey: ['admin', 'enrollments'] })
          }}
        />
      )}
    </div>
  )
}
