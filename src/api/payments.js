import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'

export const paymentsApi = {
  quote: (slug, couponCode) =>
    api('/payments/quote', { method: 'POST', body: { slug, ...(couponCode ? { couponCode } : {}) } }),
  createOrder: (body) => api('/payments/orders', { method: 'POST', body }),
  verifyPayment: (body) => api('/payments/verify', { method: 'POST', body }),
  sandboxSign: (orderId) => api(`/payments/orders/${encodeURIComponent(orderId)}/sandbox-sign`, { method: 'POST', body: {} }),
  getOrderStatus: (orderId) => api(`/payments/orders/${encodeURIComponent(orderId)}`),
}

export const usePaymentQuote = ({ slug, couponCode, enabled }) =>
  useQuery({
    queryKey: ['payments', 'quote', slug, couponCode ?? ''],
    queryFn: () => paymentsApi.quote(slug, couponCode),
    enabled: Boolean(slug && enabled),
    retry: false,
  })

export const useCreateOrder = () => useMutation({ mutationFn: (body) => paymentsApi.createOrder(body) })
export const useVerifyPayment = () => useMutation({ mutationFn: (body) => paymentsApi.verifyPayment(body) })

let razorpayPromise = null
export function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (window.Razorpay) return Promise.resolve(true)
  if (razorpayPromise) return razorpayPromise
  razorpayPromise = new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
  return razorpayPromise
}
