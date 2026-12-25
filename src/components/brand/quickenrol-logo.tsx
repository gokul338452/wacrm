import { cn } from "@/lib/utils";

/** Fixed brand strings: proper nouns, so deliberately not translated. */
const BRAND_PHONE = "+91 70128 84378";

/** Round blue "Q" mark, drawn entirely in CSS (`.brand-mark`). */
function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "brand-mark flex shrink-0 select-none items-center justify-center rounded-full font-extrabold leading-none text-white",
        className,
      )}
    >
      Q
    </span>
  );
}

function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block whitespace-nowrap font-bold tracking-tight text-foreground",
        className,
      )}
    >
      QuickEnrol <span className="font-medium">Education</span>
    </span>
  );
}

/** Compact lockup, sized to fit the sidebar's 56px logo row. */
export function SidebarBrand() {
  return (
    <>
      <BrandMark className="h-9 w-9 text-lg" />
      <span className="min-w-0">
        <Wordmark className="text-[13px] leading-4 lg:text-sm lg:leading-5" />
        <span className="block whitespace-nowrap text-[11px] leading-4 tabular-nums text-muted-foreground">
          {BRAND_PHONE}
        </span>
      </span>
    </>
  );
}

/** Centered lockup shown at the top of the auth cards. */
export function AuthBrand() {
  return (
    <div className="mb-4 flex flex-col items-center gap-3 border-b border-border pb-5 text-center">
      <BrandMark className="h-14 w-14 text-3xl" />
      <div>
        <Wordmark className="text-2xl" />
        <span className="mt-1 block text-sm tabular-nums text-muted-foreground">
          {BRAND_PHONE}
        </span>
      </div>
    </div>
  );
}
