import Image from "next/image";
import { cn } from "@/lib/utils";

/** Official Quickenrol "Q" mark. */
function BrandMark({ size, className }: { size: number; className?: string }) {
  return (
    <Image
      src="/brand/quickenrol-mark.png"
      alt=""
      width={size}
      height={size}
      priority
      className={cn("shrink-0 select-none", className)}
    />
  );
}

/** Brand name: a proper noun, so deliberately not translated. */
function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block whitespace-nowrap font-bold tracking-tight text-foreground",
        className,
      )}
    >
      Quick<span className="font-normal">enrol</span>
    </span>
  );
}

/** Compact lockup, sized to fit the sidebar's 56px logo row. */
export function SidebarBrand() {
  return (
    <>
      <BrandMark size={32} />
      <Wordmark className="text-lg leading-none" />
    </>
  );
}

/** Centered lockup shown at the top of the auth cards. */
export function AuthBrand() {
  return (
    <div className="mb-4 flex flex-col items-center gap-3 border-b border-border pb-5 text-center">
      <BrandMark size={64} />
      <Wordmark className="text-2xl" />
    </div>
  );
}
