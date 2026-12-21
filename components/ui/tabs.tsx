"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  )
}

// Two levels, so a reader can tell a page's main tabs from the sections inside
// one: `line` underlines the open tab. `bar` is an action bar, with a `GameSlot`
// over each name that turns gold when its section is open. Its buttons share the
// width, so no section is ever off screen on a phone.
const tabsListVariants = cva("group/tabs-list flex text-sm", {
  variants: {
    variant: {
      line: "gap-1 border-b border-border",
      bar: "grid auto-cols-fr grid-flow-col gap-1",
    },
  },
  defaultVariants: {
    variant: "line",
  },
})

function TabsList({
  className,
  variant = "line",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground",
        "group-data-[variant=line]/tabs-list:-mb-px group-data-[variant=line]/tabs-list:h-11 group-data-[variant=line]/tabs-list:border-b-2 group-data-[variant=line]/tabs-list:border-transparent group-data-[variant=line]/tabs-list:px-3 group-data-[variant=line]/tabs-list:data-[state=active]:border-primary",
        "group-data-[variant=bar]/tabs-list:flex-col group-data-[variant=bar]/tabs-list:justify-start group-data-[variant=bar]/tabs-list:rounded-md group-data-[variant=bar]/tabs-list:py-2 group-data-[variant=bar]/tabs-list:text-xs group-data-[variant=bar]/tabs-list:leading-tight group-data-[variant=bar]/tabs-list:whitespace-normal sm:group-data-[variant=bar]/tabs-list:text-sm",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
