import { NavLink } from 'react-router-dom'

interface ScheduleTabsProps {
  alumni: boolean
  open: boolean
}

export default function ScheduleTabs({
  alumni,
  open,
}: ScheduleTabsProps) {
  const tabs = [
    { label: '내 시간표', to: '/schedule' },
    { label: '공통 시간', to: '/common' },
    { label: '멤버별', to: '/members' },
  ]

  const visibleTabs = alumni
    ? tabs.filter((tab) => tab.to === '/members')
    : open
      ? tabs
      : tabs.filter((tab) => tab.to === '/schedule')

  return (
    <nav
      className="schedule-tabs"
      aria-label="시간표 메뉴"
    >
      {visibleTabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) =>
            `schedule-tab${isActive ? ' active' : ''}`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
