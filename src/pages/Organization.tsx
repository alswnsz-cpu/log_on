import { ORGANIZATION } from '../lib/organization'
import { useLayoutContext } from '../components/layout-context'

export default function Organization() {
  const { alumni } = useLayoutContext()

  if (alumni) {
    return (
      <section className="card">
        <h2>조직도</h2>
        <p>현재 활동 부원을 위한 화면입니다.</p>
      </section>
    )
  }

  return (
    <>
      <section className="card">
        <div className="section-head">
          <h2>LOG:ON 조직도</h2>
          <span className="badge">
            총 {ORGANIZATION.memberOrder.length}명
          </span>
        </div>

        <p className="hint">
          부서별 관리자 및 콘텐츠 담당 업무
        </p>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '24px 0',
        }}>
          {[
            {
              role: '회장',
              name: ORGANIZATION.president,
              color: '#34445C',
            },
            {
              role: '부회장',
              name: ORGANIZATION.vicePresident,
              color: '#52647D',
            },
          ].map(person => (
            <div key={person.role} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}>
              <div style={{
                background: person.color,
                color: '#fff',
                width: 180,
                padding: '16px 20px',
                borderRadius: 12,
                textAlign: 'center',
              }}>
                <small>{person.role}</small>
                <div style={{
                  fontSize: 20,
                  fontWeight: 700,
                  marginTop: 4,
                }}>
                  {person.name}
                </div>
              </div>

              <div style={{
                width: 2,
                height: 24,
                background: '#9CA3AF',
              }} />
            </div>
          ))}

          <div style={{
            width: '80%',
            height: 2,
            background: '#9CA3AF',
          }} />
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 250px), 1fr))',
          gap: 16,
        }}>
          {ORGANIZATION.departments.map(dept => (
            <article key={dept.id} style={{
              border: '1px solid var(--border, #d1d5db)',
              borderRadius: 12,
              overflow: 'hidden',
            }}>
              <div style={{
                background: dept.color,
                color: '#fff',
                padding: 16,
              }}>
                <h3 style={{
                  margin: '0 0 8px',
                  color: '#fff',
                  fontSize: 16,
                }}>
                  {dept.name}
                </h3>
                <small>관리자 · {dept.manager}</small>
              </div>

              <div style={{
                display: 'grid',
                gap: 12,
                padding: 16,
              }}>
                {dept.members.map(member => (
                  <div key={member.name} style={{
                    borderLeft: `3px solid ${dept.color}`,
                    padding: '4px 10px',
                  }}>
                    <strong>{member.name}</strong>

                    <div className="hint" style={{
                      marginTop: 4,
                    }}>
                      {member.role}
                    </div>

                    {'deadline' in member && (
                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginTop: 6,
                      }}>
                        <span className="badge">
                          {member.deadline}
                        </span>

                        {'rotation' in member &&
                          member.rotation && (
                            <span className="badge">
                              교대 제작
                            </span>
                          )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h2>전체 구성원</h2>
          <span className="badge">
            {ORGANIZATION.memberOrder.length}명
          </span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(100px, 1fr))',
          gap: 10,
        }}>
          {ORGANIZATION.memberOrder.map((name, index) => (
            <div key={name} style={{
              border: '1px solid var(--border, #d1d5db)',
              borderRadius: 10,
              padding: 12,
              textAlign: 'center',
            }}>
              <strong>{name}</strong>

              <div className="hint">
                {index === 0
                  ? '회장'
                  : index === 1
                    ? '부회장'
                    : index < 5
                      ? '임원진'
                      : '부원'}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}