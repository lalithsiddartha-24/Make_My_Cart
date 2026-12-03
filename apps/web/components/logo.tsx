import { ShoppingCart } from "lucide-react";
import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-medium">
      <span className="flex size-6 items-center justify-center rounded-md bg-brand text-brand-foreground">
        <ShoppingCart className="size-3.5" />
      </span>
      Make My Cart
    </Link>
  );
}
