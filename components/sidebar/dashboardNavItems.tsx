
import React from "react";

import {
  IconHome,
  IconPackage,
  IconArrowDownRight,
  IconArrowUpRight,
  IconCalendar,
  IconChartBar,
  IconWallet,
  IconSettings,
  IconShoppingCart,
  IconBuildingWarehouse,
  IconBarcode,
  IconBuildingStore
} from "@tabler/icons-react";

import { IconUsers } from "@tabler/icons-react";



import {
  BiSpreadsheet,
  BiSolidPackage,
} from "react-icons/bi";
import { Building } from "lucide-react";

export const dashboardNavItems = [
  {
    title: "Dashboard",
    icon: (
      <IconHome className="h-full w-full text-blue-900" />
    ),
    href: "/dashboard",
    match: "exact" as const,
  },
  {
  title: "Sales",
  icon: (
    <IconChartBar className="h-full w-full text-emerald-500" />
  ),
  href: "/dashboard/sales",
},


  // Mini Shop POS Register
  {
    title: "POS Register",
    icon: (
      <IconShoppingCart className="h-full w-full text-blue-600" />
    ),
    href: "/dashboard/pos",
  },
    {
    title: "sale report",
    icon: (
      <Building className="h-full w-full text-blue-600" />
    ),
    href: "/dashboard/reports",
  },

  {
    title: "ကုန်ဝယ်ရန်ပုံငွေ",
    icon: (
      <IconWallet className="h-full w-full text-green-500" />
    ),
    href: "/dashboard/purchase-budget",
  },

  {
    title: "ဝယ်စရင်းများ",
    icon: (
      <IconPackage className="h-full w-full" />
    ),
    href: "/dashboard/purchases",
  },

  

  {
    title: "sheet",
    icon: (
      <BiSpreadsheet className="h-full w-full text-blue-800" />
    ),
    href: "/dashboard/products-sheet",
  },
  {
  title: "Product Checker",
  icon: (
    <IconBarcode className="h-full w-full text-blue-600" />
  ),
  href: "/dashboard/products/check",
  match: "exact" as const,
},

  {
    title: "Package",
    icon: (
      <BiSolidPackage className="h-full w-full text-blue-400" />
    ),
    href: "/dashboard/products",
  },

  {
    title: "Online Market",
    icon: <IconBuildingStore className="h-full w-full text-orange-600" />,
    href: "/dashboard/online-market",
    match: "exact" as const,
  },
  {
    title: "Code Notes",
    icon: (
      <IconCalendar className="h-full w-full text-green-700" />
    ),
    href: "/note",
  },
  {
  title: "Staff",
  icon: (
    <IconUsers className="h-full w-full text-violet-500" />
  ),
  href: "/dashboard/staff",
  match: "exact" as const,
},

  {
    title: "Reports",
    icon: (
      <IconChartBar className="h-full w-full text-pink-500" />
    ),
    href: "/dashboard/sales/live",
  match: "exact" as const,
  },
  {
  title: "Inventory",
  icon: (
    <IconBuildingWarehouse
      className="
        h-full w-full
        text-indigo-500
      "
    />
  ),
  href: "/dashboard/inventory",
},

 

  {
    title: "Settings",
    icon: (
      <IconSettings className="h-full w-full text-red-600" />
    ),
    href: "/dashboard/settings",
  },
];

