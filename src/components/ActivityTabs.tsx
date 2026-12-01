import { NavLink } from 'react-router-dom'

const tabs = [
  { label: '활동 기록', to: '/records' },
  { label: '공모전·프로젝트', to: '/projects' },
  { label: '토론', to: '/agendas' },
]

export default function ActivityTabs() {
  return (
    <nav
      className="schedule-tabs activity-tabs"
      aria-label="활동 기록 메뉴"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to !== '/agendas'}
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
