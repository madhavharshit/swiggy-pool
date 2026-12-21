import { useState, useRef, useLayoutEffect, type ReactNode } from 'react'
import { campuses, gateLabel, students, type Profile } from './catalog'
import { X, ArrowRight, BadgeCheck } from 'lucide-react'
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <div className="row">
          <h2>{title}</h2>
          <button className="circle" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  )
}
export function Campus({
  initialProfile,
  submitLabel = 'Save & explore',
  save,
}: {
  initialProfile: Profile
  submitLabel?: string
  save: (p: Profile) => void
}) {
  const [p, set] = useState(initialProfile)
  const c = campuses[p.campus]
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(p)
      }}
    >
      <p className="muted">
        Choose a demo student and a shared pickup point to find nearby pools.
        {p.campus === 0 &&
          ' Try a hostel gate, COS, Jaggi, Nirvana Park or the library garden. These are example meeting spots.'}
      </p>
      <label>
        Student
        <select
          value={p.student}
          onChange={(e) => set({ ...p, student: e.target.value })}
        >
          {students.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {(['campus', 'hostel', 'gate'] as const).map((k, i) => (
        <label key={k}>
          {['Campus', 'Hostel or residence', 'Common pickup point'][i]}
          <select
            value={p[k]}
            onChange={(e) => {
              const n = +e.target.value
              set(
                k === 'campus'
                  ? { ...p, campus: n, hostel: 0, gate: 0 }
                  : k === 'hostel'
                    ? { ...p, hostel: n, gate: n }
                    : { ...p, gate: n },
              )
            }}
          >
            {[campuses.map((x) => x.label), c.hostels, c.gates.map(gateLabel)][
              i
            ].map((s, j) => (
              <option key={s} value={j}>
                {s}
              </option>
            ))}
          </select>
        </label>
      ))}
      <p className="inline green">
        <BadgeCheck /> Campus membership verified (demo)
      </p>
      <button className="primary full">
        {submitLabel} <ArrowRight />
      </button>
    </form>
  )
}
