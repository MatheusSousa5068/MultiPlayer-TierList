"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navbar() {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <nav className="sticky top-0 z-50 flex h-16 items-center border-b border-border/60 bg-background/80 px-6 backdrop-blur-sm">
      <Link href="/">
        <Image
          src="/logo-icon.png"
          alt="Rankier"
          width={48}
          height={48}
          className="size-12 object-contain"
          priority
        />
      </Link>
    </nav>
  );
}
