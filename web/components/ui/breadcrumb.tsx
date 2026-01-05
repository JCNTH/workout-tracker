'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight, Home } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface BreadcrumbItem {
  name: string
  href: string
  icon?: React.ReactNode
}

interface BreadcrumbProps {
  items: BreadcrumbItem[]
  className?: string
}

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav className={cn("flex items-center text-sm", className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1

        return (
          <div key={item.href} className="flex items-center">
            {index > 0 && (
              <ChevronRight className="mx-2 size-4 text-muted-foreground/50 flex-shrink-0" />
            )}
            {isLast ? (
              <span className="font-medium text-foreground truncate max-w-[200px]">
                {item.name}
              </span>
            ) : (
              <Link
                href={item.href}
                className="text-muted-foreground hover:text-foreground transition-colors truncate max-w-[150px]"
              >
                {item.name}
              </Link>
            )}
          </div>
        )
      })}
    </nav>
  )
}

// Helper to generate breadcrumbs for program pages
export function generateProgramBreadcrumbs(pathname: string, programName?: string): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [
    { name: 'Programs', href: '/program' }
  ]

  if (pathname.includes('/program/new')) {
    crumbs.push({ name: 'Create New Program', href: '/program/new' })
  } else if (pathname.match(/\/program\/[^/]+\/edit/)) {
    if (programName) {
      crumbs.push({ name: programName, href: pathname.replace('/edit', '') })
    }
    crumbs.push({ name: 'Edit', href: pathname })
  } else if (pathname.match(/\/program\/[^/]+/) && pathname !== '/program') {
    if (programName) {
      crumbs.push({ name: programName, href: pathname })
    }
  }

  return crumbs
}

