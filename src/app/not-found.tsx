import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#181818] px-6 py-12 text-center">
      <div className="max-w-md rounded-2xl border border-white/15 bg-[#1F1F1F] p-8">
        <p className="caption-4 uppercase tracking-wider text-[#F5D08A]">
          404
        </p>
        <h1 className="heading-4 mt-2 text-white">Page not found</h1>
        <p className="body-6 mt-3 text-white/75">
          The view you requested is not available. Return to the tower to
          continue exploring residences.
        </p>
        <Link
          href="/"
          className="button-md motion-ui mt-6 inline-flex items-center justify-center rounded-lg bg-[#F5D08A] px-3 py-2 text-[#181818] hover:bg-[#FDE68A] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D08A]"
        >
          Return to tower
        </Link>
      </div>
    </main>
  );
}
