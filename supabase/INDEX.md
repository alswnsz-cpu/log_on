# SQL 파일 안내 (supabase 폴더)

이 폴더의 SQL 파일은 Supabase 대시보드의 **SQL Editor**에서 실행합니다. 파일 안의 내용을 통째로 복사해 붙여 넣고 Run을 누릅니다.
파일마다 맨 위에 "무엇을 하는 파일인지", 맨 아래에 `[R] 되돌리기` 문장(주석)이 있습니다.

> **[개인 DB 적용 확인]** 2026-11-26 개인 시험용 Supabase에서 SQL 1~37번 순차 적용을 확인했습니다. SQL 38번은 2026-11-27까지 1·2차 시험 및 롤백을 진행했습니다. 전체 기능의 동작 및 권한 검증을 의미하지는 않습니다. 운영 적용 전 반드시 별도 시험과 백업을 진행합니다.

## 운영 DB 현재 상태
**SQL 1~37번이 모두 적용돼 있습니다.** SQL 38~42번은 최종 통합 브랜치 `feat/logon-final-clean`에 포함되어 있으며 개인 DB 설치 시험을 완료했습니다. 운영 DB에는 아직 적용하지 않았습니다. 운영 관리자가 백업 후 38→39→40→41→42 순서로 적용합니다. 선택 파일 `copy_*.sql` 2개는 실행하지 않았습니다.

| 번호 | 운영 적용일 |
|---|---|
| 1~20 | 2026-11-22 이전(파일별 날짜는 확인 필요) |
| 21~28 | 2026-11-22 |
| 29~33 | 2026-11-22 |
| 34 | 위 날짜들보다 이전(파일 첫 줄에는 "2026-11-17 실행 완료"라고 적혀 있음) |
| 35~37 | 2026-11-24 |
| 38 | **미적용**(개인 DB 시험 및 롤백 완료, 최종 검토 대기) |
| 39 | **미적용**(뉴스 스크랩 업무, 개인 DB 시험 완료) |
| 40 | **미적용**(뉴스 스크랩 첨부파일, 개인 DB 시험 완료) |
| 41 | **미적용**(첨부파일 권한 강화, 개인 DB 시험 완료) |
| 42 | **미적용**(콘텐츠 플래너 개편, 개인 DB 시험 완료) |

- 아래 표의 **[검증 전]** 은 "화면·동작을 직접 확인한 기록이 없음"이라는 뜻이고, **적용 여부와는 별개**입니다.
- 일부 SQL 파일(예: 35~37번)의 맨 위 설명에는 아직 "운영 미적용"이라고 적혀 있습니다. 파일을 만들 때의 설명이며, **현재 상태는 이 절이 기준**입니다(기존 SQL 파일은 고치지 않습니다). 35번 설명의 "압축파일은 application/octet-stream으로 올린다"도 실제와 달랐고, 그래서 37번을 추가했습니다.

## 지켜야 할 규칙
1. **기존 SQL 파일은 고치지 않습니다.** 바꿀 일이 생기면 새 SQL 파일을 만듭니다(새 테이블·함수·정책을 "추가"하는 방식). 운영 미적용 상태인 38번은 관리자 리뷰 요청에 따라 수정했습니다.
2. **SQL을 먼저, 화면(프런트) 배포는 나중에** 합니다. 화면이 먼저 나가면 없는 테이블을 읽으려다 오류가 납니다.
3. 실행하기 전에 **백업(CSV 내보내기)** 을 합니다. 방법은 `HANDOVER.md` 6번에 있습니다.
4. 파일 맨 위 설명에 "구간을 나눠서 하나씩 실행"이라고 적힌 파일은 `[1]`, `[2]`, `[3]` 구간을 **따로따로** 실행합니다. 해당 파일: `add_schedule_status`, `add_signup_application`, `add_member_removal`, `add_withdrawal_request`, `add_password_reset`, `add_member_events`, `add_unique_colors`, `add_member_order`.
5. 한 번 실행한 파일을 다시 실행하지 않습니다(이미 있는 테이블을 또 만들려다 오류가 납니다). 단, 아래 "함수를 덮어쓰는 파일"은 다시 실행하면 최신 내용이 옛 내용으로 되돌아갈 수 있어 더 위험합니다.

## 새 DB를 처음부터 만들 때의 실행 순서

| 순서 | 파일 | 하는 일 | 되돌리기 |
|---|---|---|---|
| 1 | `schema.sql` | 기본 테이블(프로필, 시간표, 토론, 의견, 결론), 가입 트리거, 권한(RLS), 시간표·프로필 보기용 뷰 | 새 DB 전용. 되돌리려면 프로젝트를 새로 만듭니다 |
| 2 | `add_schedule_status.sql` | 시간표 "입력 완료" 기록 | 파일 끝 `[R]` |
| 3 | `add_signup_application.sql` | 가입 신청서(학번·나이·가입 동기·자기소개) 저장, 가입 트리거 교체 | 파일 끝 `[R]` |
| 4 | `add_member_removal.sql` | 임원진의 부원 탈퇴 처리, 탈퇴자의 복귀 신청 | 파일 끝 `[R]` |
| 5 | `add_withdrawal_request.sql` | 부원의 탈퇴 신청 | 파일 끝 `[R]` |
| 6 | `add_password_reset.sql` | 내 정보 수정, 비밀번호 재설정 요청·임시 비밀번호 | 파일 끝 `[R]` |
| 7 | `add_events.sql` | 달력 일정(동아리 공식 일정) | 파일 끝 `[R]` |
| 8 | `add_event_repeat.sql` | 일정 매주 반복 | 파일 끝 `[R]` |
| 9 | `add_member_events.sql` | 부원 개인 일정, 부원별 색상 | 파일 끝 `[R]` |
| 10 | `add_unique_colors.sql` | 색이 겹치지 않게 하기, 색 자동 배정 | 파일 끝 `[R]` |
| 11 | `add_member_order.sql` | 관리 화면의 부원 순서 정하기 | 파일 끝 `[R]` |
| 12 | `add_member_purge.sql` | 탈퇴·거절된 계정 완전 삭제 | 파일 끝 `[R]`(지운 계정은 복구 불가) |
| 13 | `add_event_overrides.sql` | 반복 일정을 날짜마다 따로 수정 | 파일 끝 `[R]` |
| 14 | `add_schedule_privacy.sql` | 시간표 공개/비공개 설정 | 파일 끝 `[R]`(15번을 먼저 되돌려야 함) |
| 15 | `share_schedules.sql` | 공개 시간표 읽기 정책으로 교체(14번 다음에 실행) | 파일 끝 `[R]` |
| 16 | `logon_1_portfolio.sql` | 포트폴리오(예전)·자격증·활동 테이블 | 파일 끝 `[R]` |
| 17 | `logon_2_albums.sql` | 앨범·사진 목록 테이블 | 파일 끝 `[R]` |
| 18 | `logon_3_photo_storage.sql` | 사진 저장소(비공개 버킷 `logon-photos`) | 파일 끝 `[R]`(파일을 먼저 비워야 함) |
| 19 | `add_member_alumni.sql` | 졸업생 구분(`member_alumni`) | 파일 끝 `[R]` |
| 20 | `add_member_alumni_remove.sql` | 탈퇴 처리 때 졸업 표시도 함께 지우기(`remove_member` 최신 버전) | 파일 끝 `[R]`(옛 함수 문장 포함) |
| 21 | `add_meeting_notes.sql` **[검증 전]** | 회의 변경 이력(회의록) | 파일 끝 `[R]` |
| 22 | `add_content_permissions.sql` **[검증 전]** | 콘텐츠 권한 함수 3개(팀장 추가는 여기만 고침) | 파일 끝 `[R]`(23번을 먼저 되돌림) |
| 23 | `add_content_posts.sql` **[검증 전]** | 콘텐츠 플래너 게시물, 상태 변경·순서 교환 함수 | 파일 끝 `[R]` |
| 24 | `add_activity_records.sql` **[검증 전]** | 활동 기록(본인만) | 파일 끝 `[R]` |
| 25 | `add_projects.sql` **[검증 전]** | 공모전·프로젝트, 참여 부원과 역할 | 파일 끝 `[R]` |
| 26 | `add_notes.sql` **[검증 전]** | 개별 노트·토론 메모(본인만) | 파일 끝 `[R]` |
| 27 | `add_portfolio_documents.sql` **[검증 전]** | 직무별 포트폴리오 문서(본인만) | 파일 끝 `[R]` |
| 28 | `add_activity_feed.sql` **[검증 전]** | 활동 찾기 수집 저장본(서버 전용), 교내활동 즐겨찾기 | 파일 끝 `[R]` |
| 29 | `logon_4_album_interactions.sql` **[검증 전]** | 앨범 좋아요·댓글 | 파일 끝 `[R]` |
| 30 | `add_logistics_insight.sql` **[검증 전]** | 물류 인사이트·댓글·좋아요·북마크 | 파일 끝 `[R]` |
| 31 | `add_resource_library.sql` **[검증 전]** | 자료실·첨부파일·북마크 | 파일 끝 `[R]` |
| 32 | `add_career_hub.sql` **[검증 전]** | 기업·직무·채용·취업 정보 공유 | 파일 끝 `[R]` |
| 33 | `add_notices.sql` **[검증 전]** | 공지사항·회원별 확인 기록 | 파일 끝 `[R]` |
| 34 | `remove_signup_code.sql` | 가입 코드 검사 제거(가입 함수 파일 중 **마지막**에 실행) | 이 파일을 되돌리는 문장은 없고, 가입 코드 검사가 필요하면 `add_signup_application.sql`의 가입 함수 부분을 다시 실행합니다 |
| 35 | `add_library_archive_ext.sql` | 자료실 첨부에 zip·7z 허용(확장자 CHECK 제약 교체). 2026-11-24 운영 적용 완료 | 파일 끝 `[R]` |
| 36 | `add_library_size_50mb.sql` | 자료실 첨부 파일 1개당 상한 20MB → 50MB(size_bytes CHECK 제약 교체 + 버킷 file_size_limit). 2026-11-24 운영 적용 완료 | 파일 끝 `[R]` |
| 37 | `add_library_zip_mime.sql` | 자료실 버킷 허용 MIME에 `application/zip`, `application/x-zip-compressed`, `application/x-7z-compressed` 추가(압축파일 업로드가 거절되던 문제). 2026-11-24 운영 적용 완료 | 파일 끝 `[R]` |
| 38 | `add_debate_workflow.sql` **[개인 DB 시험 완료·운영 미적용]** | 단계별 토론 시스템, 신규 테이블 7개, 기존 테이블 agendas·opinions·decisions에 제한 정책 8개 추가(세션이 있는 안건에서 기존 방식 차단), MVP 익명 투표, 최종 통계 보존. **운영 미적용** | 파일 끝 `[R]` |
| 39 | `add_news_scrap_tasks.sql` **[개인 DB 주요 기능 검증·운영 미적용]** | 주차별 뉴스 스크랩 업무 배정, 담당자 제출, 기존 뉴스 게시물 연결 및 삭제 연동. 38번과 통합 완료했으며 운영 적용 전 백업 및 최종 점검이 필요합니다. | 파일 끝 `[R]` |

**34번이 가입 함수 파일 중 마지막인 이유:** 이 파일은 가입 확인 함수(`validate_signup`)에서 가입 코드 검사를 뺀 최신 버전입니다. 앞의 옛 파일(3번 등)을 나중에 다시 실행하면 가입 코드 검사가 되살아나서 새 가입이 막힙니다. 옛 파일을 다시 실행했다면 반드시 34번을 마지막에 다시 실행하세요. (35~37번은 자료실 설정만 바꾸고 가입 함수와 무관해서 순서에 영향을 주지 않습니다. 34번 다음에 실행합니다.)

**첫 임원진 만들기:** 37번까지 끝낸 뒤 임원진이 될 사람 2명이 앱에서 먼저 가입하고, 아래 "첫 임원진 지정"을 실행합니다(`HANDOVER.md` 8번에 문장이 있습니다).

## 새 DB에서는 실행하지 않는 파일

| 파일 | 이유 |
|---|---|
| `fix_signup_trigger.sql`, `fix_username_login.sql`, `fix_reopen_agenda.sql` | 예전 `schema.sql`로 만든 DB를 고치던 파일입니다. 지금의 `schema.sql`에 이미 합쳐져 있어서 새 DB에서 또 실행하면 "이미 있다"는 오류가 납니다 |
| `add_logon_tables.sql` | `logon_1`~`logon_3`으로 쪼개기 전의 원본입니다. 새 DB에서는 쪼갠 3개를 씁니다 |
| `copy_activities_to_records.sql`, `copy_portfolios_to_documents.sql` | 예전 데이터를 새 테이블로 **복사**하는 파일입니다. 옛 데이터가 있는 DB에서만 필요하고 새 DB에는 옮길 데이터가 없습니다 |
| `handover_cleanup_DRAFT.sql` | **실행 금지 초안**(인수인계 전 시험 계정·데이터 정리용). 쓰려면 반드시 백업과 파일 안의 SELECT 확인을 먼저 한 뒤에만, 관리자가 실행합니다. 시험 계정 `test`와 29~33번 신규 테이블·`logon-resources` 버킷은 빠져 있습니다(`HANDOVER.md` 3-5) |
| `migrate_existing_accounts_*.sql`, `seed_officer.sql` | 개인정보(이메일 등)가 들어 있어서 **저장소에 올리지 않는 파일**입니다(`.gitignore`로 막혀 있음). 새 DB에는 필요 없고, 첫 임원진 지정은 `HANDOVER.md` 8번의 문장을 씁니다 |

## 운영 DB에 적용한 개편 SQL(2026-11-22 적용 완료)
개편 작업으로 새로 만든 아래 파일(21~28번)은 2026-11-22에 운영 DB에 **적용을 마쳤습니다**. 선택 파일 `copy_*.sql` 2개는 **실행하지 않았습니다**(옛 데이터 복사용).
`add_meeting_notes.sql` → `add_content_permissions.sql` → `add_content_posts.sql` → `add_activity_records.sql` → (선택) `copy_activities_to_records.sql` → `add_projects.sql` → `add_notes.sql` → `add_portfolio_documents.sql` → (선택) `copy_portfolios_to_documents.sql` → `add_activity_feed.sql`

### 신규 통합 기능 SQL
29~33번(앨범 상호작용, 물류 인사이트, 자료실, 커리어 허브, 공지사항)은 2026-11-22에, 자료실 설정을 바꾸는 35~37번은 2026-11-24에 운영 DB에 적용을 마쳤습니다. **1~37번 전부 적용 상태**이며, 이미 적용한 파일은 다시 실행하지 않습니다.

### 적용 대기: 38번 토론 워크플로 (개인 DB 시험 완료, 운영 미적용)
`add_debate_workflow.sql`은 최종 통합 코드에 포함되어 있습니다. 새 테이블 7개와, 기존 `agendas`·`opinions`·`decisions`에 **제한 정책 8개**를 더합니다(토론 세션이 있는 안건에서 기존 방식의 쓰기를 막음). 기존 검토 사항과 2차 리뷰 반영 내용은 `HANDOVER.md`, 상세 시험 및 롤백 결과는 `docs/debate-workflow-test-report.md`를 참고합니다. 운영 적용 상태는 위 "운영 DB 현재 상태"를 기준으로 합니다.

### 적용 대기: 39번 뉴스 스크랩 업무 (개인 DB 주요 기능 검증, 운영 미적용)

`add_news_scrap_tasks.sql`은 최종 통합 브랜치 `feat/logon-final-clean`에 포함되어 있으며 개인 DB 주요 기능 및 설치 시험을 완료했습니다. 운영 DB에는 아직 적용하지 않았습니다.

- 선행 SQL: 1번, 19번, 22번, 30번. 개인 시험은 기존 1~37번 적용 DB를 기준으로 합니다.
- 신규 테이블 `news_scrap_tasks` 1개, 함수 8개, 트리거 2개, RLS 정책 1개, 명시적 인덱스 2개를 추가합니다.
- 기존 뉴스 게시물, 댓글, 좋아요, 북마크 및 콘텐츠 플래너의 테이블과 정책은 변경하지 않습니다.
- 업무 주차는 한국 시간 기준 월요일부터 일요일까지입니다.
- 승인된 현재 부원은 업무를 열람할 수 있으며, 졸업생에게는 신규 업무를 공개하지 않습니다.
- 업무 배정 및 관리는 기존 관리자 권한을 사용합니다.
- 지정된 담당자만 제출할 수 있으며 관리자 대리 제출은 허용하지 않습니다.
- 업무당 게시물은 1개만 연결합니다.
- 제출 완료된 업무는 담당자 변경 및 업무 삭제를 허용하지 않습니다.
- 지난 주차의 미제출 업무도 제출할 수 있습니다.
- 제출 게시물을 삭제하면 업무는 유지되고 미제출 상태로 복귀합니다.
- 기존 자유 스크랩 작성 및 수정 기능은 유지합니다.
- 첨부파일 기능은 SQL 40번에서 별도로 추가했습니다.
- 현재 설치 SQL은 `commit;`으로 끝나며 원본 실행 검증을 완료했습니다.
- 개인 DB 설치, 기본 업무 RPC 및 롤백 테스트, 관리자·부원·졸업생 주요 화면 테스트를 완료했습니다.
- 동시 요청 및 전체 통합 검증은 아직 진행하지 않았습니다.
- 운영 적용은 관리자 검토 및 백업 이후에만 진행합니다.
- 삭제형 롤백은 프런트엔드 복구 및 신규 업무 데이터 백업 이후에만 진행합니다.
- 롤백 시 기존 뉴스 게시물은 유지하지만 업무 배정 및 연결 정보는 별도 복원 절차가 필요합니다.
- 토론 SQL 38번과 통합 완료했으며 기존 시험 및 롤백 기록을 보존합니다. 설치 순서는 38→39→40→41→42입니다.

## 함수를 덮어쓰는 파일(다시 실행하면 최신 내용이 옛 내용으로 바뀝니다)

| 함수 | 정의하는 파일(실행 순서) | 지금 쓰는 최신 버전 |
|---|---|---|
| `remove_member` (부원 탈퇴 처리) | `add_member_removal` → `add_withdrawal_request` → `add_member_events` → `add_unique_colors` → `add_member_alumni_remove` | **`add_member_alumni_remove.sql`** |
| `validate_signup` (가입 확인) | `schema` → `add_signup_application` → `remove_signup_code` | **`remove_signup_code.sql`** |
| `handle_new_user` (가입 시 프로필 만들기) | `schema` → `add_signup_application` | **`add_signup_application.sql`** |
| `update_my_color` (내 색상 바꾸기) | `add_member_events` → `add_unique_colors` | **`add_unique_colors.sql`** |

## 파일 이름의 규칙
- `add_*.sql`: 새 기능을 위한 추가용 SQL.
- `fix_*.sql`: 예전 DB의 문제를 고치던 수정용 SQL(새 DB에서는 쓰지 않음).
- `copy_*.sql`: 예전 데이터를 새 테이블로 복사하는 SQL(선택).
- `logon_*.sql`: LOG:ON에서 가져온 포트폴리오·앨범·사진 기능.
- 새 SQL 파일을 만들 때는 맨 위에 설명, 맨 아래에 `[R]` 되돌리기 주석을 넣고, 기존 패턴(`is_approved()`, `is_officer()`, `security definer` + `set search_path = ''`, RLS 켜기)을 따릅니다.

## 38번 단계별 토론 시스템 변경 사항 [개인 DB 시험 완료·운영 미적용]

- 기존 테이블의 컬럼 및 제약 조건 변경과 기존 데이터 이전은 없다.
- 기존 안건은 토론 세션을 생성하지 않으므로 찬성·반대·보류, 결론 확정, 다시 논의하기 기능을 유지한다.
- 신규 안건은 단계별 토론 방식으로만 생성한다.
- 신규 토론에서는 보류 선택 및 종료 후 다시 논의하기를 지원하지 않는다.
- 승인된 참여자 4명 이상일 때 임원진이 참여자 명단을 확정할 수 있다.
- 확정 전 참여자 추가 및 삭제가 가능하며 확정 후에는 명단을 잠근다.
- 참여자 확정 전에는 사전 의견을 제출할 수 없다.
- 확정 이후 탈퇴로 유효 참여자가 4명 미만이 되면 사전 의견 제출 및 토론 시작을 차단한다.
- 진행 중인 토론에서는 탈퇴 참여자를 유효 집계에서 제외하되 기존 제출 기록은 삭제하지 않는다.
- 종료된 토론의 통계 및 MVP 득표수는 스냅샷으로 보존한다.
- 임원진도 공개 단계 이전에는 다른 참여자의 의견을 읽을 수 없다.
- 임원진은 전용 RPC를 통해 전체 제출 인원수만 확인한다.
- 사전 의견은 토론 시작 후, 사후 의견은 토론 종료 후 공개한다.
- 승인된 졸업생도 열람할 수 있으며 지정 참여자이면 의견 제출과 투표가 가능하다.
- 개별 MVP 투표 내역은 임원진을 포함한 일반 앱 계정에 공개하지 않는다.
- 종료 후 결과 스냅샷과 후보별 득표수를 보존한다.
- 롤백은 신규 토론 사용을 중단하고 프론트엔드를 이전 버전으로 먼저 복구한 뒤 진행한다.
- 신규 토론 데이터가 존재하면 백업 및 별도의 데이터 보존 계획 없이 삭제형 롤백을 실행하지 않는다.
- 개인 시험용 DB에서 1~37번 적용 후 기존 안건을 생성하고 38번을 실행하여 기존 토론 기능 유지 여부를 확인하였다.
- 1·2차 개인 DB 연동 및 롤백 시험을 완료하였다(2026-11-26~27).
- 2차 롤백 이후 신규 테이블·함수·정책·트리거 잔여 개수가 모두 0인 것을 확인하였다.
- 이전 프론트엔드에서 기존 토론의 재논의, 의견 수정, 신규 의견 등록 및 결론 재확정을 확인하였다.
- 모바일 일부 화면 잘림, 전체 권한 조합, 대규모 부하, 계정 완전 삭제 및 백업 복원은 추가 검증이 필요하다.
- 상세 시험 결과: `docs/debate-workflow-test-report.md`.
- 운영 DB에는 SQL 38번을 적용하지 않았다.
- 운영 적용은 관리자 최종 검토 및 백업 이후에만 진행한다.

### 40. add_insight_attachments.sql

- Purpose: News scrap image and document attachments.
- Dependencies: schema.sql, add_logistics_insight.sql.
- Storage: private logon-insights bucket.
- Limits: 5 files per post, 10 MB per file.
- Personal test DB: installed.
- Frontend build: PASS.
- Admin, member, alumni browser tests: PASS.
- Production DB: NOT APPLIED.
- Concurrent requests and failure recovery: pending final integration tests.
- Transaction: commit in original installation SQL.


### 41. add_insight_attachment_hardening.sql

- Purpose: Attachment permission hardening.
- Dependency: SQL 40.
- Personal test DB: installed.
- Admin attachment deletion: PASS.
- Member removal and permanent account deletion: PASS.
- Existing posts and attachments preserved: PASS.
- Concurrent requests and failure recovery: not fully verified.
- Production DB: NOT APPLIED.
- Transaction: commit in original installation SQL.


## SQL 39~41 운영 적용 주의사항

- 개인 시험 DB 적용 및 주요 기능 검증 완료.
- 운영 DB에는 아직 적용하지 않았습니다.
- SQL 38은 최종 통합 코드에 포함되며 개인 DB 통합 검증을 완료했습니다.
- SQL 39~42 원본 설치 트랜잭션은 commit으로 종료됩니다.
- 운영 적용 시 관리자 검토 및 백업 후 검증된 원본 SQL을 사용합니다.
- 적용 순서: SQL 38 -> SQL 39 -> SQL 40 -> SQL 41 -> SQL 42.
- 동시 업로드·삭제 및 네트워크 장애 복구는 추가 검증이 필요합니다.
- 프런트엔드 배포 전 운영 DB 적용 여부를 확인합니다.


## Final integration verification

- Frontend production build: PASS.
- Admin, member and alumni browser tests: PASS.
- Member removal and permanent deletion: PASS.
- Duplicate task submission test: PASS.
- Concurrent attachment registration test: PASS.
- Network interruption and retry test: PASS.
- Final attachment metadata count: 0.
- Final storage object count: 0.
- Orphan storage objects: 0.
- Missing attachment files: 0.
- Exhaustive server-side concurrency testing: pending.
- SQL 39~41 production deployment: NOT APPLIED.
- SQL 38 source integration: completed; browser tests PASS (user reported).


### 42. add_content_planner_overhaul.sql

- Purpose: Content planner overhaul.
- Dependencies: add_content_posts.sql, add_content_permissions.sql.
- Supports eight content types, custom types and legacy types.
- Supports multiple assignees per content post.
- Existing assignees are migrated to the new relation.
- Content creation and editing use save_content_post RPC.
- Assigned members can update shared content progress.
- Direct content insert and update are restricted.
- Personal test DB: installed.
- Frontend production build: PASS.
- Browser integration tests: user reported PASS.
- Production DB: NOT APPLIED.
- Transaction: commit in original installation SQL.

## SQL 39-42 deployment notes

- SQL 38-42 combined browser testing completed (user reported PASS).
- Proposed deployment order: 38 -> 39 -> 40 -> 41 -> 42 (verify production state and compatibility first).
- Verify SQL 38 compatibility before production deployment.
- Back up production data and storage before applying changes.
- SQL 42 is not backward compatible with legacy frontend writes.
- Coordinate database migration and frontend deployment.
- Do not rerun previously installed migrations blindly.
- Exhaustive server-side concurrency testing remains pending.

## Final integrated release verification

- Integration commit: b6d2f98.
- Merge conflicts: 0.
- TypeScript and Vite production build: PASS.
- Debate unit tests: 9/9 PASS.
- Personal test DB SQL 38-42: installed.
- Combined browser tests: 19/19 PASS (user reported).
- Admin, member and alumni access: PASS.
- Debate workflow and MVP voting: PASS.
- Content planner and multiple assignees: PASS.
- News scrap tasks and attachments: PASS.
- Existing debate records: PASS.
- Production DB: NOT APPLIED.
- Production deployment: PENDING.
- Production backup and recovery verification: PENDING.
- Exhaustive server-side concurrency testing: PENDING.
- Bundle size warning: non-blocking.

## Final migration verification (2026-12-04)

Environment: isolated personal Supabase project.
Production database: NOT APPLIED.

| Verification | Result |
|---|---|
| Baseline SQL 01-37 installation | PASS 37/37 |
| Synthetic legacy data creation | PASS |
| SQL 38-42 intentional error execution | PASS 5/5 |
| SQL 38-42 original installation | PASS 5/5 |
| SQL 38-42 duplicate rejection | PASS 5/5 |
| Legacy data counts and assignment migration | PASS |
| Installation and permission checks | PASS 15/15 |
| SQL 42 rollback verification | PASS 10/10 |
| SQL 42 reinstall and backup restoration | PASS 6/6 |

### Data preservation

- Legacy profiles: 5
- Legacy agendas: 2
- Legacy opinions: 4
- Legacy content posts: 5
- Legacy assigned posts: 4
- Migrated assignment rows: 4
- Rollback test posts: 6
- Rollback test assignment rows: 7
- Restored posts: 6
- Restored assignment rows: 7

### Verification scope and deployment restrictions

- Results are based on operator-reported personal DB tests.
- Original installation SQL was executed in Supabase SQL Editor.
- Intentional errors were injected before COMMIT in test-only copies.
- Full per-migration schema snapshots were not compared.
- SQL 41 function body was verified against the source.
- SQL 42 rollback preserves original types and multiple assignments
  in a restricted backup schema.
- Reinstallation requires explicit backup data restoration.
- Original update timestamps are not guaranteed to be restored.
- Rollback type conversion approved: ai_reels to reels, realtime to live, other new types to card_news. Original values remain archived.
- Production database and Storage backups remain mandatory.
- Coordinate SQL 42 with frontend deployment.
- Production changes require separate approval.

## Clean release verification

- Branch: feat/logon-final-clean.
- Base commit: 5b1cf15.
- Organization page and hardcoded member names excluded.
- Name-based assignee recommendations removed.
- Database-backed multiple assignee selection retained.
- TypeScript and Vite build: PASS.
- Known member-name scan: PASS.
- Organization source reference scan: PASS.
- Original SQL 38-42 installation transactions end with commit.
- Deployment and rollback instructions: HANDOVER.md.
- Direct debate permission tests: 55/55 expected behavior (54 automated PASS, 1 manually confirmed PASS).
- HWP/HWPX attachment tests: pending.
- Production DB: NOT APPLIED.

## Direct debate permission tests (2026-12-04)

- Environment: personal migration test DB.
- Method: authenticated PostgreSQL role and simulated JWT claims.
- Five account types, 11 checks each.
- Automated result: 54 PASS / 1 FAIL.
- Manual review: the remaining denial was correct.
- Approved member permission required was missing from the test matcher.
- Final reviewed result: 55/55 expected behavior.
- Nonparticipant fixture used a manually confirmed three-person session.
- All test data changes were rolled back.
- This is not exhaustive HTTP authentication or all-stage RPC testing.

| Account | Attempt | Expected | Actual | Result |
|---|---|---|---|---|
| Officer | Read session | 1 | 1 | PASS |
| Officer | Read participants | 4 | 4 | PASS |
| Officer | Read private pre-opinion | 0 | 0 | PASS |
| Officer | Direct session update | DENY | DENY: 42501 permission denied for table debate_sessions | PASS |
| Officer | Direct participant delete | DENY | DENY: 42501 permission denied for table debate_participants | PASS |
| Officer | Direct pre-opinion insert | DENY | DENY: 42501 permission denied for table debate_pre_opinions | PASS |
| Officer | Read individual MVP votes | DENY | DENY: 42501 permission denied for table debate_mvp_votes | PASS |
| Officer | Submit pre-opinion RPC | ALLOW | ALLOW | PASS |
| Officer | Submission counts RPC | ALLOW | ALLOW | PASS |
| Officer | Create debate RPC | ALLOW | ALLOW | PASS |
| Officer | Read MVP results before closing | DENY | DENY: P0001 Results are not available yet | PASS |
| Participant | Read session | 1 | 1 | PASS |
| Participant | Read participants | 4 | 4 | PASS |
| Participant | Read private pre-opinion | 1 | 1 | PASS |
| Participant | Direct session update | DENY | DENY: 42501 permission denied for table debate_sessions | PASS |
| Participant | Direct participant delete | DENY | DENY: 42501 permission denied for table debate_participants | PASS |
| Participant | Direct pre-opinion insert | DENY | DENY: 42501 permission denied for table debate_pre_opinions | PASS |
| Participant | Read individual MVP votes | DENY | DENY: 42501 permission denied for table debate_mvp_votes | PASS |
| Participant | Submit pre-opinion RPC | ALLOW | ALLOW | PASS |
| Participant | Submission counts RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Participant | Create debate RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Participant | Read MVP results before closing | DENY | DENY: P0001 Results are not available yet | PASS |
| Nonparticipant | Read session | 1 | 1 | PASS |
| Nonparticipant | Read participants | 3 | 3 | PASS |
| Nonparticipant | Read private pre-opinion | 0 | 0 | PASS |
| Nonparticipant | Direct session update | DENY | DENY: 42501 permission denied for table debate_sessions | PASS |
| Nonparticipant | Direct participant delete | DENY | DENY: 42501 permission denied for table debate_participants | PASS |
| Nonparticipant | Direct pre-opinion insert | DENY | DENY: 42501 permission denied for table debate_pre_opinions | PASS |
| Nonparticipant | Read individual MVP votes | DENY | DENY: 42501 permission denied for table debate_mvp_votes | PASS |
| Nonparticipant | Submit pre-opinion RPC | DENY | DENY: P0001 Not a participant | PASS |
| Nonparticipant | Submission counts RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Nonparticipant | Create debate RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Nonparticipant | Read MVP results before closing | DENY | DENY: P0001 Results are not available yet | PASS |
| Alumni | Read session | 1 | 1 | PASS |
| Alumni | Read participants | 4 | 4 | PASS |
| Alumni | Read private pre-opinion | 0 | 0 | PASS |
| Alumni | Direct session update | DENY | DENY: 42501 permission denied for table debate_sessions | PASS |
| Alumni | Direct participant delete | DENY | DENY: 42501 permission denied for table debate_participants | PASS |
| Alumni | Direct pre-opinion insert | DENY | DENY: 42501 permission denied for table debate_pre_opinions | PASS |
| Alumni | Read individual MVP votes | DENY | DENY: 42501 permission denied for table debate_mvp_votes | PASS |
| Alumni | Submit pre-opinion RPC | ALLOW | ALLOW | PASS |
| Alumni | Submission counts RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Alumni | Create debate RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Alumni | Read MVP results before closing | DENY | DENY: P0001 Results are not available yet | PASS |
| Pending | Read session | 0 | 0 | PASS |
| Pending | Read participants | 0 | 0 | PASS |
| Pending | Read private pre-opinion | 0 | 0 | PASS |
| Pending | Direct session update | DENY | DENY: 42501 permission denied for table debate_sessions | PASS |
| Pending | Direct participant delete | DENY | DENY: 42501 permission denied for table debate_participants | PASS |
| Pending | Direct pre-opinion insert | DENY | DENY: 42501 permission denied for table debate_pre_opinions | PASS |
| Pending | Read individual MVP votes | DENY | DENY: 42501 permission denied for table debate_mvp_votes | PASS |
| Pending | Submit pre-opinion RPC | DENY | DENY: P0001 Access denied | PASS |
| Pending | Submission counts RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Pending | Create debate RPC | DENY | DENY: P0001 Officer permission required | PASS |
| Pending | Read MVP results before closing | DENY | DENY: P0001 Approved member permission required | FAIL |

## HWP/HWPX attachment verification

- 업로드 직전에 `new File()`로 확장자별 MIME 타입을 지정하도록 수정했습니다.
- HWP, HWPX, PDF, DOCX, PPTX 및 지원 이미지 형식에 공통 적용합니다.
- Node.js 로컬 MIME 회귀 시험 18건 통과: 9개 확장자에 대해 application/octet-stream 및 빈 MIME 입력을 시험했습니다.
- 파일명, 크기, 원본 바이트, 수정 시각 보존 및 multipart Content-Type을 확인했습니다.
- 실제 HWP/HWPX 문서 대신 시험용 바이트를 사용했으며 실제 Storage 서버에 요청하지 않았습니다.
- 개인 DB 실물 업로드·다운로드 및 한글 미설치 기기 시험은 로그인 문제로 미검증 상태입니다.
- 운영 DB는 변경하지 않았습니다.
