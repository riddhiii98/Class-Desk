import Link from "next/link";
import { Layers } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

interface PublicHeaderProps {
  isAuthenticated: boolean;
}

export function PublicHeader({ isAuthenticated }: PublicHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-xs">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-sm font-bold tracking-tight text-foreground">
              ClubDesk.com
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Every Club. Everything Organized.
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          <Link href="/#features" className="hover:text-foreground">
            Features
          </Link>
          <Link href="/#roles" className="hover:text-foreground">
            Roles
          </Link>
          <Link href="/setup" className="hover:text-foreground">
            Database Setup
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
              Open Workspace
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign In
              </Link>
              <Link href="/register" className={buttonVariants({ size: "sm" })}>
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
