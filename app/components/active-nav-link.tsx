"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type React from "react";

type ActiveNavLinkProps = {
  href: string;
  children: React.ReactNode;
};

export function ActiveNavLink({ href, children }: ActiveNavLinkProps) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link href={href} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}
