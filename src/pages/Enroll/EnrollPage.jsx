import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, CreditCard, ExternalLink, Receipt, ShieldCheck, Tag, X } from 'lucide-react'
import { useAuth } from '@/context/auth/useAuth'
import { useProduct } from '@/api/public'
import { loadRazorpayScript, paymentsApi, useCreateOrder, usePaymentQuote, useVerifyPayment } from '@/api/payments'
import { pageState } from '@/components/common/LoadState'
import { formatRupees } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'

const paiseToRupees = (paise) => formatRupees(Math.round((paise ?? 0) / 100))

function SandboxGatewayModal({ order, onSuccess, onCancel, busy }) {
  if (!order) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/65 p-4" role="dialog" aria-modal="true" aria-label="Sandbox Payment Gateway">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-amber-800">
              Dev Sandbox Mode
            </span>
            <h3 className="mt-1 text-lg font-bold text-ink">Razorpay Checkout Simulator</h3>
            <p className="text-xs text-slate-500">Order {order.providerOrderId}</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="font-semibold text-ink">{order.product?.title}</div>
          <div className="mt-2 flex items-center justify-between text-slate-600">
            <span>Payable Amount</span>
            <span className="text-lg font-bold text-ink">{paiseToRupees(order.amountPaise)}</span>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Live Razorpay keys are not set in `.env`. Simulate a signed capture below to exercise real server HMAC verification and enrollment activation.
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel Payment
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onSuccess}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? 'Verifying Signature…' : 'Complete Test Payment'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function EnrollPage() {
  const { slug } = useParams()
  const { user, isLoggedIn, ready, openLogin } = useAuth()
  const query = useProduct(slug)
  const product = query.data

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [billingState, setBillingState] = useState('')
  const [gstin, setGstin] = useState('')
  const [checkoutError, setCheckoutError] = useState('')
  const [sandboxOrder, setSandboxOrder] = useState(null)
  const [activatedResult, setActivatedResult] = useState(null)

  const quoteQuery = usePaymentQuote({
    slug,
    couponCode: appliedCoupon,
    enabled: Boolean(isLoggedIn && product && !product.redirectUrl),
  })

  const createOrder = useCreateOrder()
  const verifyPayment = useVerifyPayment()

  usePageMeta({ title: product ? `Enroll: ${product.title} | ExamCampus` : 'Enroll | ExamCampus' })

  useEffect(() => {
    if (product && !product.redirectUrl && ready && !isLoggedIn) {
      openLogin({ reason: `Please log in to enroll in ${product.title}.` })
    }
  }, [product, ready, isLoggedIn, openLogin])

  const state = pageState(query)
  if (state) return state

  if (product.redirectUrl) {
    return (
      <section className="mx-auto w-full max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-ink">{product.title}</h1>
        <p className="mt-2 text-slate-600">Enrollment for this package is handled on an external partner portal.</p>
        <a
          href={product.redirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-6 py-3 text-sm font-bold text-white hover:bg-primary-700"
        >
          Continue to Portal <ExternalLink className="size-4" />
        </a>
      </section>
    )
  }

  const quote = quoteQuery.data
  const displayMrpPaise = quote?.mrpPaise ?? (product.originalPrice ?? product.price) * 100
  const displaySellingPaise = quote?.sellingPaise ?? product.price * 100
  const displayDiscountPaise = quote?.discountPaise ?? 0
  const displayTaxPaise = quote?.taxPaise ?? 0
  const displayAmountPaise = quote?.amountPaise ?? displaySellingPaise

  const applyCoupon = (e) => {
    e.preventDefault()
    setCheckoutError('')
    setAppliedCoupon(couponInput.trim().toUpperCase())
  }

  const handleCheckout = async () => {
    setCheckoutError('')
    try {
      const order = await createOrder.mutateAsync({
        slug,
        couponCode: appliedCoupon || undefined,
        billingState: billingState.trim() || undefined,
        gstin: gstin.trim().toUpperCase() || undefined,
      })

      if (order.alreadyPaid) {
        setActivatedResult({
          invoiceNo: order.invoiceNo,
          enrollmentId: order.enrollmentId,
          orderId: order.orderId,
        })
        return
      }

      if (order.mode === 'sandbox') {
        setSandboxOrder(order)
        return
      }

      const loaded = await loadRazorpayScript()
      if (!loaded || !window.Razorpay) {
        setCheckoutError('Could not load Razorpay Checkout SDK. Please check your connection and retry.')
        return
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'ExamCampus',
        description: order.product?.title ?? product.title,
        order_id: order.providerOrderId,
        prefill: order.prefill,
        theme: { color: '#4f46e5' },
        handler: async (resp) => {
          try {
            const verified = await verifyPayment.mutateAsync({
              orderId: order.orderId,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            })
            setActivatedResult(verified)
          } catch (err) {
            setCheckoutError(err?.message ?? 'Payment captured, but verification failed. Please refresh order status.')
          }
        },
        modal: {
          ondismiss: () => setCheckoutError('Payment window was closed before completion.'),
        },
      })
      rzp.on?.('payment.failed', (resp) => {
        const desc = resp?.error?.description || resp?.error?.reason || 'Payment failed at Razorpay gateway.'
        setCheckoutError(desc)
      })
      rzp.open()
    } catch (err) {
      setCheckoutError(err?.message ?? 'Could not start payment checkout.')
    }
  }

  const handleSandboxSuccess = async () => {
    if (!sandboxOrder) return
    setCheckoutError('')
    try {
      const signed = await paymentsApi.sandboxSign(sandboxOrder.orderId)
      const verified = await verifyPayment.mutateAsync({
        orderId: sandboxOrder.orderId,
        razorpayOrderId: signed.razorpayOrderId,
        razorpayPaymentId: signed.razorpayPaymentId,
        razorpaySignature: signed.razorpaySignature,
      })
      setSandboxOrder(null)
      setActivatedResult(verified)
    } catch (err) {
      setSandboxOrder(null)
      setCheckoutError(err?.message ?? 'Sandbox verification failed.')
    }
  }

  if (activatedResult) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-extrabold text-ink">Enrollment Activated!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your access to <strong className="text-ink">{product.title}</strong> is now live. All unlocked tests are ready in your student dashboard.
          </p>
          <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
            {activatedResult.invoiceNo && (
              <span>
                Invoice: <strong className="font-mono text-ink">{activatedResult.invoiceNo}</strong>
              </span>
            )}
            {activatedResult.expiresAt && (
              <span>
                Valid till: <strong className="text-ink">{new Date(activatedResult.expiresAt).toLocaleDateString()}</strong>
              </span>
            )}
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/student/test-series" className="rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-700">
              Open My Test Series
            </Link>
            <Link to="/test-series" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Explore More Series
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight text-primary-900">Complete your enrollment</h1>

      {!isLoggedIn ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-slate-600">
            Please log in to purchase and unlock <strong className="text-ink">{product.title}</strong>.
          </p>
          <button
            type="button"
            onClick={() => openLogin({ reason: `Log in to purchase ${product.title}.` })}
            className="mt-4 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-700"
          >
            Login / Sign Up
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-primary-50 px-2.5 py-0.5 text-xs font-bold uppercase text-primary-700">{product.type}</span>
                  <h2 className="mt-2 text-xl font-bold text-ink">{product.title}</h2>
                  {product.validity && <p className="mt-1 text-sm text-slate-500">Validity: {product.validity}</p>}
                </div>
                <p className="text-xs text-slate-500">
                  Account: <strong className="text-ink">{user.name}</strong>
                </p>
              </div>

              {product.includes?.length > 0 && (
                <ul className="mt-4 grid gap-1.5 border-t border-slate-100 pt-4 text-sm text-slate-600 sm:grid-cols-2">
                  {product.includes.map((inc) => (
                    <li key={inc} className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                      <span>{inc}</span>
                    </li>
                  ))}
                </ul>
              )}

              {quote?.alreadyEnrolled && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                  You already have an active enrollment valid until{' '}
                  <strong>{new Date(quote.existingEnrollment.expiresAt).toLocaleDateString()}</strong>.{' '}
                  <Link to="/student/test-series" className="font-bold underline">
                    Go to My Test Series
                  </Link>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
                <Tag className="size-4 text-primary-600" /> Apply Coupon
              </h3>
              <form onSubmit={applyCoupon} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code (e.g. WELCOME10)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-primary-600 focus:outline-none"
                />
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                  Apply
                </button>
                {appliedCoupon && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon('')
                      setCouponInput('')
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Clear
                  </button>
                )}
              </form>

              {product.coupon && !appliedCoupon && (
                <button
                  type="button"
                  onClick={() => {
                    setCouponInput(product.coupon.code)
                    setAppliedCoupon(product.coupon.code)
                  }}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-dashed border-primary-300 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800 hover:bg-primary-100"
                >
                  Tap to apply <span className="font-mono font-bold">{product.coupon.code}</span>
                  {product.coupon.label && ` (${product.coupon.label})`}
                </button>
              )}

              {quoteQuery.isError && <p className="mt-2 text-xs font-semibold text-rose-600">{quoteQuery.error?.message}</p>}
              {quote?.appliedCoupon && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  Applied <strong>{quote.appliedCoupon.code}</strong> — saved {paiseToRupees(quote.discountPaise)}!
                </p>
              )}

              <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Billing State (optional)</label>
                  <input
                    type="text"
                    value={billingState}
                    onChange={(e) => setBillingState(e.target.value)}
                    placeholder="e.g. Delhi / Maharashtra"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">GSTIN (optional)</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="15-char GSTIN"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              </div>
            </div>
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
              <Receipt className="size-4 text-primary-600" /> Order Summary
            </h3>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-500">
                <dt>MRP</dt>
                <dd className={displayMrpPaise > displaySellingPaise ? 'line-through' : ''}>{paiseToRupees(displayMrpPaise)}</dd>
              </div>
              <div className="flex justify-between text-slate-700">
                <dt>Offer Price</dt>
                <dd className="font-semibold">{paiseToRupees(displaySellingPaise)}</dd>
              </div>
              {displayDiscountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Coupon Discount</dt>
                  <dd className="font-semibold">-{paiseToRupees(displayDiscountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500">
                <dt>Included GST ({quote?.gstRatePercent ?? 18}%)</dt>
                <dd>{paiseToRupees(displayTaxPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold text-ink">
                <dt>Total Payable</dt>
                <dd>{paiseToRupees(displayAmountPaise)}</dd>
              </div>
            </dl>

            {checkoutError && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">{checkoutError}</div>
            )}

            <button
              type="button"
              disabled={createOrder.isPending || verifyPayment.isPending || quoteQuery.isFetching}
              onClick={handleCheckout}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 text-sm font-bold text-white shadow-xs transition hover:bg-primary-700 disabled:opacity-50"
            >
              <CreditCard className="size-4" />
              {createOrder.isPending
                ? 'Creating Order…'
                : verifyPayment.isPending
                  ? 'Activating Access…'
                  : displayAmountPaise === 0
                    ? 'Activate Free Enrollment'
                    : `Pay ${paiseToRupees(displayAmountPaise)}`}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
              <ShieldCheck className="size-4 text-emerald-600" />
              Secured server-verified checkout & instant series unlock
            </p>
          </aside>
        </div>
      )}

      <SandboxGatewayModal
        order={sandboxOrder}
        busy={verifyPayment.isPending}
        onSuccess={handleSandboxSuccess}
        onCancel={() => {
          setSandboxOrder(null)
          setCheckoutError('Sandbox payment cancelled.')
        }}
      />

      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-primary-700 hover:underline">
        Back to home
      </Link>
    </section>
  )
}
