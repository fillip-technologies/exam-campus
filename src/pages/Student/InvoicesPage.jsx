import { useState } from 'react'
import { Printer, Receipt, X } from 'lucide-react'
import { useStudentInvoices } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatRupees } from '@/lib/format'

const money = (paise) => formatRupees(Math.round((paise ?? 0) / 100))

function InvoiceModal({ invoice, onClose }) {
  if (!invoice) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-label="Tax Invoice">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-primary-700">ExamCampus Tax Invoice</div>
            <h3 className="mt-0.5 font-mono text-lg font-bold text-ink">{invoice.invoiceNo ?? invoice.id}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 print:hidden">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
          <div>
            <div className="font-semibold text-ink">Billed To</div>
            <div>{invoice.billingName ?? 'Student'}</div>
            {invoice.billingEmail && <div>{invoice.billingEmail}</div>}
            {invoice.billingState && <div>State: {invoice.billingState}</div>}
            {invoice.gstin && <div>GSTIN: {invoice.gstin}</div>}
          </div>
          <div className="sm:text-right">
            <div className="font-semibold text-ink">Payment Details</div>
            <div>Status: {invoice.status}</div>
            {invoice.paidAt && <div>Paid: {new Date(invoice.paidAt).toLocaleString()}</div>}
            {invoice.paymentId && <div className="font-mono">Txn: {invoice.paymentId}</div>}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="font-bold text-ink">{invoice.productTitle}</div>
          <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
            <div className="flex justify-between">
              <dt>MRP</dt>
              <dd>{money(invoice.mrpPaise)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Discount</dt>
              <dd>-{money(invoice.discountPaise)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>GST Included</dt>
              <dd>{money(invoice.taxPaise)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-ink">
              <dt>Total Paid</dt>
              <dd>{money(invoice.amountPaise)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 flex justify-end gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white hover:bg-primary-700">
            <Printer className="size-3.5" /> Print Invoice
          </button>
        </div>
      </div>
    </div>
  )
}

export default function InvoicesPage() {
  const { data, isLoading, error, refetch } = useStudentInvoices()
  const [selected, setSelected] = useState(null)

  if (isLoading) return <PageLoader label="Loading purchase history…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        <Receipt className="size-5 text-primary-600" /> Purchase History & Invoices ({items.length})
      </h2>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          You have not made any purchases yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invoice / Order</th>
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{o.invoiceNo ?? o.id}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-ink">{o.productTitle}</div>
                      <div className="text-xs text-slate-500">{o.productType}</div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{new Date(o.paidAt ?? o.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink">{money(o.amountPaise)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          o.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700'
                            : o.status === 'CREATED'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(o)}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <InvoiceModal invoice={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
