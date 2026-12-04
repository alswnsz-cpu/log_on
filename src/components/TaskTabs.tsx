import { NavLink } from 'react-router-dom'

interface TaskTabsProps {
  alumni: boolean
}

const tabs = [
  { label: '개인 업무', to: '/tasks' },
  { label: '뉴스 스크랩', to: '/logistics-insight' },
]

export default function TaskTabs({ alumni }: TaskTabsProps) {
  const visibleTabs = alumni
    ? tabs.filter((tab) => tab.to === '/logistics-insight')
    : tabs

  return (
    <nav
      className="schedule-tabs"
      aria-label="개인 업무 메뉴"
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
