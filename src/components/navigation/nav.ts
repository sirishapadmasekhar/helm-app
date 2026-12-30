
import {
  LayoutDashboard,
  CalendarDays,
  Target,
  Building2,
  Flag,
  ListChecks,
  Trophy,
  Users2,
  UserRound,
  FileSpreadsheet,
  type LucideIcon,
} from 'lucide-react'

import type { Role } from '@/types/db'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: Role[]
  primary?: boolean
}

export const NAV: NavItem[] = [
  {
    to: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    primary: true,
  },
  {
    to: '/founders-calendar',
    label: 'Founders Calendar',
    icon: CalendarDays,
    primary: true,
  },

    {
    to: '/my-goals',
    label: 'My Goals',
    icon: Flag,
    primary: true,
  },
  {
    to: '/tasks',
    label: 'Tasks',
    icon: ListChecks,
    primary: true,
  },
  {
    to: '/milestones',
    label: 'Milestones',
    icon: Trophy,
  },
  {
    to: '/Otomatiks-calendar',
    label: 'Otomatiks Calendar',
    icon: CalendarDays,
    primary: true,
  },
  
  {
    to: '/company-goals',
    label: 'Company Goals',
    icon: Target,
  },
  {
    to: '/departments',
    label: 'Department Goals',
    icon: Building2,
  },
 
  {
    to: '/reports',
    label: 'Reports',
    icon: FileSpreadsheet,
    roles: ['founder', 'pa'],
  },
  {
    to: '/marketing/content-buckets',
    label: 'Content Buckets',
    icon: FileSpreadsheet,
    roles: ['founder', 'pa'],
  },
]

export const navFor = (role: Role) =>
  NAV.filter(item => !item.roles || item.roles.includes(role))

export const ROLE_LABEL: Record<Role, string> = {
  founder: 'Founder',
  pa: 'Personal Assistant',
  core_team: 'Core Team',
}
