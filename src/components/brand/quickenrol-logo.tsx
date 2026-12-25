import Image from "next/image";
import { BUSINESS_PHONE, CRM_NAME } from "@/lib/brand";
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

/** Compact lockup, sized to fit the sidebar's 56px logo row. */
export function SidebarBrand() {
  return (
    <>
      <BrandMark size={32} />
      <span className="block text-base leading-tight font-bold tracking-tight text-balance text-foreground">{CRM_NAME}</span>
    </>
  );
}

const lockup = "mb-4 flex flex-col items-center gap-3 border-b border-border pb-5 text-center";
const wordmark = "block text-2xl leading-tight font-bold text-balance tracking-tight text-foreground";

/** Centered lockup shown at the top of the sign-in and sign-up cards. */
export function AuthBrand() {
  return (
    <div className={lockup}>
      <BrandMark size={64} />
      <div>
        <span className={wordmark}>{CRM_NAME}</span>
        <span className="mt-1 block text-sm text-muted-foreground tabular-nums">{BUSINESS_PHONE}</span>
      </div>
    </div>
  );
}

/** For pages students open: the business, not the CRM. */
export function BusinessBrand() {
  return (
    <div className={lockup}>
      <BrandMark size={64} />
      <span className={wordmark}>
        Quick<span className="font-normal">enrol</span>
      </span>
    </div>
  );
}
