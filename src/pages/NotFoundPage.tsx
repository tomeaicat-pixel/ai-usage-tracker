import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-600">There is no page at this address.</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded text-blue-700 underline hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        Go to the home page
      </Link>
    </>
  )
}
