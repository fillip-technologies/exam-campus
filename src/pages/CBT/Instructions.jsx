import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Calculator, Clock, FileText, Lock, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useStartTest, useTestInstructions } from '@/api/cbt'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { useAuth } from '@/context/auth/useAuth'

const LEGEND_ITEMS = [
  {
    label: 'You have not visited the question yet.',
    shapeClass: 'rounded border border-slate-300 bg-white text-slate-700',
    sample: '1',
  },
  {
    label: 'You have not answered the question.',
    shapeClass: 'rounded-t-[3px] rounded-b-[9px] border border-[#b91c1c] bg-[#dc2626] text-white',
    sample: '2',
  },
  {
    label: 'You have answered the question.',
    shapeClass: 'rounded-t-[9px] rounded-b-[3px] border border-[#15803d] bg-[#16a34a] text-white',
    sample: '3',
  },
  {
    label: 'You have NOT answered the question, but have marked it for review.',
    shapeClass: 'rounded-full border border-[#6d28d9] bg-[#7c3aed] text-white',
    sample: '4',
  },
  {
    label: 'The question(s) "Answered and Marked for Review" will be considered for evaluation.',
    shapeClass: 'rounded-full border border-[#0369a1] bg-[#0284c7] text-white',
    sample: '5',
    badge: true,
  },
]

export default function Instructions() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { user, isLoggedIn, ready, openLogin } = useAuth()
  const query = useTestInstructions(testId)
  const start = useStartTest(testId)
  const [ack, setAck] = useState(false)
  const [lang, setLang] = useState('bilingual')

  useEffect(() => {
    if (ready && !isLoggedIn) openLogin({ reason: 'Please log in to view test instructions and start your exam.' })
  }, [ready, isLoggedIn, openLogin])

  useEffect(() => {
    const langs = query.data?.test?.languages
    if (langs?.length) {
      setLang(langs.length > 1 ? 'bilingual' : langs[0])
    }
  }, [query.data])

  if (!ready || (isLoggedIn && query.isPending)) return <PageLoader label="Preparing examination instructions…" />
  if (!isLoggedIn) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1e40af]">Candidate Login Required</h1>
        <p className="mt-2 text-slate-600">Please sign in to read instructions and launch your proctored CBT examination.</p>
        <button type="button" onClick={() => openLogin()} className="cbt-classic-btn cbt-classic-navy mt-5 rounded border px-6 py-2.5 text-sm font-bold">
          Login to Continue
        </button>
      </div>
    )
  }
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} className="my-16" />

  const { allowed, accessReason, resumableAttemptId, usedAttempts, attemptLimit, test } = query.data

  const initials = (user?.name ?? 'ST')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const onBegin = async () => {
    // Request fullscreen directly inside the user click gesture before navigating
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => {})
      }
    } catch {
      // ignore if browser disallows
    }

    if (resumableAttemptId) {
      navigate(`/cbt/attempts/${resumableAttemptId}`)
      return
    }
    const res = await start.mutateAsync({ language: lang, acknowledged: true })
    navigate(`/cbt/attempts/${res.attemptId}`)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f1f5f9] lg:h-screen lg:overflow-hidden">
      {/* Official Govt CBT Portal Top Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 bg-[#1e40af] px-4 text-white shadow-xs sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded bg-white/15 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-white">ExamCampus CBT</span>
          <p className="truncate text-sm font-bold sm:text-base">{test.title}</p>
        </div>
        <span className="hidden rounded bg-white/10 px-2.5 py-1 text-xs font-semibold text-blue-100 sm:inline-flex">
          Candidate Instruction Portal
        </span>
      </header>

      {/* Main Split Workspace matching Govt CBT Exam Screen */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Left Scrollable Instructions Document */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
          {/* Blue Instructions Sub-header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-[#eff6ff] px-5 py-2.5">
            <h1 className="text-base font-extrabold tracking-tight text-[#1e3a8a] sm:text-lg">
              General Examination Instructions &amp; Proctoring Rules
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700">
              <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1">
                <Clock className="size-3.5 text-[#1e40af]" /> {test.durationMinutes} Mins
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1">
                <FileText className="size-3.5 text-[#1e40af]" /> {test.totalQuestions} Qs · {test.totalMarks} Marks
              </span>
              {test.calculatorAllowed && (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">
                  <Calculator className="size-3.5" /> Virtual Calculator On
                </span>
              )}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-slate-700 [scrollbar-width:thin] sm:px-7">
            {/* RED STRICT MALPRACTICE & PROCTORING NOTICE */}
            <section className="rounded-lg border-2 border-red-600 bg-red-50 p-4 shadow-2xs" role="alert">
              <div className="flex items-start gap-2.5 text-red-700">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-600" />
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-red-700">
                    Important Proctoring &amp; Anti-Malpractice Warning (Strictly Enforced)
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-red-700">
                    Please read carefully before starting the test. Violations are automatically recorded by the server.
                  </p>
                </div>
              </div>

              <ul className="mt-3 list-disc space-y-1.5 pl-6 text-xs font-bold text-red-700 sm:text-[13px]">
                <li>
                  Malpractice, Tab Switching, Switching Browser Windows (Alt+Tab), or Exiting Fullscreen Mode (pressing Esc) is STRICTLY NOT ALLOWED.
                </li>
                <li>
                  The system automatically detects fullscreen exits, tab switches, window focus loss, and browser refresh attempts in real time.
                </li>
                <li>
                  Upon exiting fullscreen or switching windows, you will receive Warning 1 and Warning 2 with a 30-second countdown to return to fullscreen. On the 3rd violation (or after 30 seconds without returning), the system will AUTOMATICALLY SUBMIT your exam immediately.
                </li>
                <li>
                  Refreshing or reloading the page will NOT reset your warnings or timer — your exam remains locked until resumed in fullscreen.
                </li>
              </ul>

              <p className="mt-2.5 rounded border border-red-200 bg-white/80 px-3 py-2 text-xs font-bold text-red-700">
                <AlertTriangle className="mr-1.5 inline size-3.5 align-text-bottom text-red-600" />
                अनिवार्य सूचना: परीक्षा के दौरान टैब बदलना (Tab Switch), विंडो से बाहर जाना, Esc दबाकर Fullscreen से बाहर आना या किसी भी प्रकार का Malpractice पूर्णतः वर्जित है। सिस्टम इसे स्वतः Detect करेगा और 2 चेतावनियों के बाद 3री बार में आपकी परीक्षा स्वतः (Auto-Submit) हो जाएगी।
              </p>
            </section>

            {/* Section Breakdown Table */}
            {test.sections?.length > 0 && (
              <div>
                <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Question Paper Structure ({test.exam?.name ?? 'Exam Pattern'})
                </h2>
                <div className="overflow-x-auto rounded border border-slate-300">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-300 bg-[#eff6ff] text-xs font-extrabold uppercase text-[#1e3a8a]">
                      <tr>
                        <th className="px-4 py-2.5">Section / Subject Name</th>
                        <th className="px-3 py-2.5 text-center">No. of Questions</th>
                        <th className="px-3 py-2.5 text-center">Marks (+ / -)</th>
                        <th className="px-3 py-2.5 text-center">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {test.sections.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2 font-bold text-slate-800">{s.name}</td>
                          <td className="px-3 py-2 text-center font-semibold">{s.questionsCount}</td>
                          <td className="px-3 py-2 text-center font-semibold">
                            <span className="text-emerald-700">+{s.positiveMarks}</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="text-rose-600">-{s.negativeMarks}</span>
                          </td>
                          <td className="px-3 py-2 text-center text-slate-600">{s.durationMinutes ? `${s.durationMinutes} min` : 'Shared'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Question Palette Legend Guide (Authentic Govt CBT Style) */}
            <div>
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Understanding the Question Palette Symbols
              </h2>
              <div className="grid gap-2.5 rounded border border-slate-300 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                {LEGEND_ITEMS.map((item) => (
                  <div key={item.sample} className="flex items-center gap-2.5">
                    <span className={`relative grid h-7 w-8 shrink-0 place-items-center text-xs font-bold ${item.shapeClass}`}>
                      {item.sample}
                      {item.badge && (
                        <span className="absolute -bottom-1 -right-1 grid size-3 place-items-center rounded-full border border-white bg-emerald-500 text-[0.5rem] font-black text-white">
                          ✓
                        </span>
                      )}
                    </span>
                    <span className="font-medium text-slate-700">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* General CBT Operating Guidelines */}
            <div className="space-y-2 rounded border border-slate-300 bg-white p-4 text-xs sm:text-sm">
              <h2 className="flex items-center gap-2 font-extrabold text-[#1e3a8a]">
                <ShieldCheck className="size-4 text-[#1e40af]" /> Navigation &amp; Submission Instructions
              </h2>
              {test.instructions && <p className="whitespace-pre-wrap text-slate-700">{test.instructions}</p>}
              <ol className="list-decimal space-y-1.5 pl-5 text-slate-700">
                <li>
                  The countdown timer on the top-right corner is controlled by the central server and starts as soon as you begin. When time reaches <strong>00:00</strong>, your test submits automatically.
                </li>
                <li>
                  Click <strong>Save &amp; Next</strong> to save your answer for the current question and proceed, or <strong>Mark for Review &amp; Next</strong> to bookmark it for later review.
                </li>
                <li>
                  Click any question number inside the right-hand <strong>Question Palette</strong> to jump directly to that question or section.
                </li>
                <li>
                  You can switch display language (<strong>English / Hindi / Both</strong>) during the exam at any time without clearing your selected responses.
                </li>
                {test.sectionLocking && (
                  <li className="font-bold text-amber-800">
                    Section locking is active: once a section is submitted or expires, you cannot return to it.
                  </li>
                )}
              </ol>
            </div>
          </div>

          {/* Sticky Bottom Language + Declaration + Launch Controls */}
          <footer className="shrink-0 border-t border-slate-300 bg-[#f8fafc] px-5 py-3.5 sm:px-7">
            {!allowed && !resumableAttemptId ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 sm:text-sm">
                <div>
                  <p className="flex items-center gap-1.5 font-extrabold">
                    <Lock className="size-4" /> Access Locked — {accessReason}
                  </p>
                </div>
                {test.series?.slug && (
                  <Link to={`/enroll/${test.series.slug}`} className="cbt-classic-btn cbt-classic-navy rounded border px-4 py-2 text-xs font-bold">
                    Unlock {test.series.title}
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="cbt-default-lang" className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                      Choose Default Language:
                    </label>
                    <select
                      id="cbt-default-lang"
                      value={lang}
                      onChange={(e) => setLang(e.target.value)}
                      className="h-9 rounded border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 focus:border-[#1e40af] focus:outline-none sm:text-sm"
                    >
                      {test.languages.length > 1 && <option value="bilingual">Both — English &amp; Hindi (हिन्दी)</option>}
                      {test.languages.map((l) => (
                        <option key={l} value={l}>
                          {l === 'en' ? 'English Only' : l === 'hi' ? 'Hindi (हिन्दी)' : l.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  {attemptLimit != null && (
                    <span className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700">
                      Attempt: {usedAttempts} / {attemptLimit}
                    </span>
                  )}
                </div>

                {!resumableAttemptId && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                    <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#1e40af]" />
                    <span>
                      I have read and understood all instructions and anti-malpractice rules. I understand that exiting fullscreen, switching tabs, or leaving the exam window is strictly prohibited and will lead to automatic submission after 2 warnings.
                    </span>
                  </label>
                )}

                {start.error && (
                  <p className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">{start.error.message}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <Link to="/" className="cbt-classic-btn cbt-classic-white inline-flex items-center rounded border px-4 py-2 text-xs font-bold">
                    ← Previous / Cancel
                  </Link>
                  <button
                    type="button"
                    disabled={(!resumableAttemptId && !ack) || start.isPending}
                    onClick={onBegin}
                    className="cbt-classic-btn cbt-classic-navy inline-flex items-center gap-2 rounded border px-6 py-2.5 text-xs font-extrabold tracking-wide disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    {start.isPending
                      ? 'Launching Examination…'
                      : resumableAttemptId
                        ? 'Resume Active Exam in Fullscreen'
                        : 'I am ready to begin'}
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </footer>
        </div>

        {/* Right Sidebar: Candidate Admit Card Panel (Official Govt CBT Portal Match) */}
        <aside className="hidden w-72 shrink-0 flex-col justify-between border-l border-slate-300 bg-[#e6f0fa] p-4 lg:flex">
          <div className="space-y-4">
            <div className="rounded border border-slate-300 bg-white p-4 text-center shadow-2xs">
              <div className="mx-auto grid size-20 place-items-center rounded border-2 border-slate-300 bg-[#1e40af] text-xl font-extrabold text-white shadow-xs">
                {initials}
              </div>
              <p className="mt-3 truncate text-sm font-extrabold uppercase tracking-wide text-slate-900">{user?.name}</p>
              {user?.email && <p className="truncate text-xs text-slate-500">{user.email}</p>}
              <div className="mt-3 rounded border border-blue-200 bg-[#eff6ff] px-3 py-1.5 text-xs font-bold text-[#1e3a8a]">
                System Check: Ready
              </div>
            </div>

            <div className="space-y-2 rounded border border-slate-300 bg-white p-3.5 text-xs">
              <p className="border-b border-slate-200 pb-1.5 font-extrabold uppercase tracking-wide text-[#1e3a8a]">
                Examination Summary
              </p>
              <div className="flex justify-between">
                <span className="text-slate-600">Exam Category:</span>
                <span className="font-bold text-slate-900">{test.exam?.name ?? test.kind}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Duration:</span>
                <span className="font-bold text-slate-900">{test.durationMinutes} Minutes</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Questions:</span>
                <span className="font-bold text-slate-900">{test.totalQuestions}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Maximum Marks:</span>
                <span className="font-bold text-slate-900">{test.totalMarks}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Proctoring:</span>
                <span className="font-extrabold text-red-600">Strict Fullscreen</span>
              </div>
            </div>
          </div>

          <p className="rounded border border-slate-300 bg-white/90 px-3 py-2 text-center text-[11px] font-semibold text-slate-600">
            Fullscreen mode engages automatically when you click &ldquo;I am ready to begin&rdquo;.
          </p>
        </aside>
      </div>
    </div>
  )
}
