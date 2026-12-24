import { Link } from '@tanstack/react-router'

export function NotFoundPage() {
  return (
    <div className="container-pm flex min-h-[60dvh] flex-col items-center justify-center py-16 text-center">
      <p className="text-5xl font-extrabold text-[#0E9F5A]">404</p>
      <h1 className="mt-3 text-2xl font-extrabold text-[#253D4E]">Էջը չի գտնվել</h1>
      <p className="mt-2 text-sm text-[#47525A]">
        Ձեր փնտրած էջը տեղափոխվել է կամ գոյություն չունի։
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary px-6 py-3 text-sm">
          Վերադառնալ գլխավոր էջ
        </Link>
        <Link to="/shop" className="btn-milk px-6 py-3 text-sm">
          Դիտել տեսականին
        </Link>
      </div>
    </div>
  )
}

export function GlobalErrorContent({ reset }: { reset: () => void }) {
  return (
    <div className="container-pm flex min-h-[100dvh] flex-col items-center justify-center py-12 text-center">
      <p className="text-4xl font-extrabold text-rose-600">Սխալ</p>
      <h1 className="mt-3 text-2xl font-extrabold text-[#253D4E]">
        Տեղի է ունեցել տեխնիկական խնդիր
      </h1>
      <p className="mt-2 text-sm text-[#47525A]">
        Խնդրում ենք թարմացնել էջը կամ վերադառնալ գլխավոր էջ։
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn-primary px-6 py-3 text-sm">
          Կրկին փորձել
        </button>
        <Link to="/" className="btn-milk px-6 py-3 text-sm">
          Գլխավոր էջ
        </Link>
      </div>
    </div>
  )
}
