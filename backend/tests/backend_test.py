"""Rector Stipend Portal - Backend API Tests"""
import os
import io
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001").rstrip("/")

SUPER_TOKEN = os.environ.get("TEST_SUPER_TOKEN", "test_session_super_1")
ADMIN_TOKEN = os.environ.get("TEST_ADMIN_TOKEN", "test_session_admin_1")
STUDENT_TOKEN = os.environ.get("TEST_STUDENT_TOKEN", "test_session_student_1")


def _h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def super_client():
    s = requests.Session()
    s.headers.update(_h(SUPER_TOKEN))
    return s


@pytest.fixture(scope="session")
def admin_client():
    s = requests.Session()
    s.headers.update(_h(ADMIN_TOKEN))
    return s


@pytest.fixture(scope="session")
def student_client():
    s = requests.Session()
    s.headers.update(_h(STUDENT_TOKEN))
    return s


@pytest.fixture(scope="session")
def anon_client():
    return requests.Session()


# ========== AUTH ==========
class TestAuth:
    def test_me_with_super(self, super_client):
        r = super_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        d = r.json()
        assert d["role"] == "superadmin"
        assert d["email"] == "rector@university.edu"

    def test_me_with_student(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        assert r.json()["role"] == "student"

    def test_me_without_auth(self, anon_client):
        r = anon_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_auth_session_missing_id(self, anon_client):
        r = anon_client.post(f"{BASE_URL}/api/auth/session", json={})
        assert r.status_code == 400


# ========== DASHBOARD ==========
class TestDashboard:
    def test_dashboard_student(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/dashboard")
        assert r.status_code == 200
        d = r.json()
        for key in ["semester", "score", "total_students", "top10_threshold", "points_to_top10", "recent_activity"]:
            assert key in d, f"missing {key}"
        assert d["semester"]["is_active"] is True
        assert d["total_students"] >= 40
        assert isinstance(d["score"]["total_pts"], (int, float))

    def test_dashboard_unauth(self, anon_client):
        r = anon_client.get(f"{BASE_URL}/api/dashboard")
        assert r.status_code == 401


# ========== LEADERBOARD ==========
class TestLeaderboard:
    def test_leaderboard_default(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/leaderboard")
        assert r.status_code == 200
        d = r.json()
        assert "entries" in d and "semester" in d
        entries = d["entries"]
        assert len(entries) >= 10
        # ranks ascending
        for i, e in enumerate(entries):
            assert e["rank"] == i + 1
        # sorted by total desc (excluding anonymized nones)
        visible = [e for e in entries if e["total_pts"] is not None]
        totals = [e["total_pts"] for e in visible]
        assert totals == sorted(totals, reverse=True)

    def test_leaderboard_anonymization_for_student(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/leaderboard")
        d = r.json()
        entries = d["entries"]
        if len(entries) > 20:
            # For student role, rank 21+ should be anonymized unless it's "me"
            for e in entries[20:]:
                if e.get("is_me"):
                    assert e["total_pts"] is not None, "student's own row must show full stats"
                else:
                    assert e["anonymized"] is True
                    assert e["total_pts"] is None

    def test_leaderboard_no_anonymization_for_super(self, super_client):
        r = super_client.get(f"{BASE_URL}/api/leaderboard")
        d = r.json()
        for e in d["entries"]:
            assert e["anonymized"] is False
            assert e["total_pts"] is not None

    def test_leaderboard_sort_social(self, super_client):
        r = super_client.get(f"{BASE_URL}/api/leaderboard?sort=social")
        assert r.status_code == 200
        vals = [e["social_pts"] for e in r.json()["entries"]]
        assert vals == sorted(vals, reverse=True)

    def test_leaderboard_unauth(self, anon_client):
        r = anon_client.get(f"{BASE_URL}/api/leaderboard")
        assert r.status_code == 401


# ========== SEMESTERS ==========
class TestSemesters:
    def test_list_semesters(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/semesters")
        assert r.status_code == 200
        sems = r.json()
        assert isinstance(sems, list) and len(sems) >= 2
        assert any(s["is_active"] for s in sems)


# ========== SUBMISSIONS ==========
class TestSubmissions:
    def test_submissions_mine(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/submissions/mine")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_submissions_mine_filter_pending(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/submissions/mine?status=pending")
        assert r.status_code == 200
        for s in r.json():
            assert s["status"] == "pending"

    def test_submission_invalid_category(self, student_client):
        files = {"file": ("t.pdf", io.BytesIO(b"%PDF-1.4 test"), "application/pdf")}
        data = {
            "category": "invalid_cat", "achievement_type": "volunteer",
            "title": "TEST_bad", "organization": "X",
            "date_achieved": "2026-01-01", "description": "t",
        }
        r = student_client.post(f"{BASE_URL}/api/submissions", files=files, data=data)
        assert r.status_code == 400

    def test_submission_invalid_type(self, student_client):
        files = {"file": ("t.pdf", io.BytesIO(b"%PDF-1.4 test"), "application/pdf")}
        data = {
            "category": "social", "achievement_type": "not_a_type",
            "title": "TEST_bad", "organization": "X",
            "date_achieved": "2026-01-01", "description": "t",
        }
        r = student_client.post(f"{BASE_URL}/api/submissions", files=files, data=data)
        assert r.status_code == 400

    def test_submission_create_and_admin_approve_flow(self, student_client, admin_client):
        # Create submission (may use storage which could fail - tolerate 500)
        files = {"file": ("cert.pdf", io.BytesIO(b"%PDF-1.4 test content"), "application/pdf")}
        data = {
            "category": "social", "achievement_type": "volunteer",
            "title": f"TEST_sub_{uuid.uuid4().hex[:6]}", "organization": "TEST Org",
            "date_achieved": "2026-01-01", "description": "test",
        }
        r = student_client.post(f"{BASE_URL}/api/submissions", files=files, data=data)
        if r.status_code != 200:
            pytest.skip(f"Storage upload failing: {r.status_code} {r.text[:100]}")
        sub_id = r.json()["id"]
        # Verify in mine
        mine = student_client.get(f"{BASE_URL}/api/submissions/mine?status=pending").json()
        assert any(s["id"] == sub_id for s in mine)
        # Admin lists
        adm_list = admin_client.get(f"{BASE_URL}/api/admin/submissions?status=pending").json()
        assert any(s["id"] == sub_id for s in adm_list)
        # Reject requires reason
        r2 = admin_client.post(f"{BASE_URL}/api/admin/submissions/{sub_id}/reject", json={"reason": ""})
        assert r2.status_code == 400
        # Approve
        r3 = admin_client.post(f"{BASE_URL}/api/admin/submissions/{sub_id}/approve", json={"points_awarded": 8})
        assert r3.status_code == 200
        # Verify approved
        mine2 = student_client.get(f"{BASE_URL}/api/submissions/mine").json()
        s = next(s for s in mine2 if s["id"] == sub_id)
        assert s["status"] == "approved"
        assert s["points_awarded"] == 8


# ========== GRADES ==========
class TestGrades:
    def test_grades_mine(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/grades/mine")
        assert r.status_code == 200
        d = r.json()
        assert "grades" in d and "gpa" in d and "academic_pts" in d
        if d["grades"]:
            # academic_pts mapping
            gpa = d["gpa"]
            ap = d["academic_pts"]
            if gpa >= 4.0:
                assert ap == 40
            elif gpa >= 3.5:
                assert ap == 30
            elif gpa >= 3.0:
                assert ap == 20
            else:
                assert ap == 10


# ========== NOTIFICATIONS ==========
class TestNotifications:
    def test_notifications_list(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/notifications")
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "unread" in d

    def test_mark_all_read(self, student_client):
        r = student_client.post(f"{BASE_URL}/api/notifications/read-all")
        assert r.status_code == 200
        # verify
        d = student_client.get(f"{BASE_URL}/api/notifications").json()
        assert d["unread"] == 0


# ========== ANNOUNCEMENTS & SUPERADMIN ==========
class TestAnnouncements:
    def test_list_announcements(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/announcements")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_delete_announcement_super(self, super_client, student_client):
        r = super_client.post(f"{BASE_URL}/api/superadmin/announcements",
                              json={"title": "TEST_ann", "body": "test", "is_urgent": True})
        assert r.status_code == 200
        ann_id = r.json()["id"]
        # Listed for student
        lst = student_client.get(f"{BASE_URL}/api/announcements").json()
        assert any(a["id"] == ann_id for a in lst)
        # Delete
        r2 = super_client.delete(f"{BASE_URL}/api/superadmin/announcements/{ann_id}")
        assert r2.status_code == 200

    def test_announcement_rbac(self, student_client, admin_client):
        r = student_client.post(f"{BASE_URL}/api/superadmin/announcements",
                                json={"title": "x", "body": "y"})
        assert r.status_code == 403
        r2 = admin_client.post(f"{BASE_URL}/api/superadmin/announcements",
                               json={"title": "x", "body": "y"})
        assert r2.status_code == 403


# ========== CRITERIA ==========
class TestCriteria:
    def test_get_criteria(self, student_client):
        r = student_client.get(f"{BASE_URL}/api/criteria")
        assert r.status_code == 200
        d = r.json()
        for k in ("social", "sports", "courses", "academic"):
            assert k in d
        assert d["academic"]["max"] == 40

    def test_put_criteria_rbac(self, student_client, admin_client):
        r = student_client.put(f"{BASE_URL}/api/criteria", json={"academic": {"max": 40}})
        assert r.status_code == 403
        r2 = admin_client.put(f"{BASE_URL}/api/criteria", json={"academic": {"max": 40}})
        assert r2.status_code == 403


# ========== SUPER USERS ==========
class TestSuperUsers:
    def test_list_users_super(self, super_client):
        r = super_client.get(f"{BASE_URL}/api/superadmin/users")
        assert r.status_code == 200
        assert len(r.json()) >= 40

    def test_list_users_admin_forbidden(self, admin_client, student_client):
        assert admin_client.get(f"{BASE_URL}/api/superadmin/users").status_code == 403
        assert student_client.get(f"{BASE_URL}/api/superadmin/users").status_code == 403

    def test_role_invalid(self, super_client):
        users = super_client.get(f"{BASE_URL}/api/superadmin/users").json()
        target = next(u for u in users if u["role"] == "student")
        r = super_client.post(f"{BASE_URL}/api/superadmin/users/{target['user_id']}/role",
                              json={"role": "badrole"})
        assert r.status_code == 400


# ========== ADMIN ==========
class TestAdmin:
    def test_admin_dashboard_rbac(self, student_client, admin_client):
        assert student_client.get(f"{BASE_URL}/api/admin/dashboard").status_code == 403
        assert admin_client.get(f"{BASE_URL}/api/admin/dashboard").status_code == 200

    def test_admin_students_list(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/students")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 40
        assert "total_pts" in data[0] and "rank" in data[0]

    def test_admin_reports(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/reports")
        assert r.status_code == 200
        d = r.json()
        for k in ("distribution", "category_avg", "faculty", "top_nominees"):
            assert k in d
        assert len(d["distribution"]) == 11

    def test_admin_sync_log(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/sync-log")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ========== PROFILE UPDATE ==========
class TestProfile:
    def test_update_me_only_allowed_fields(self, student_client):
        r = student_client.put(f"{BASE_URL}/api/me", json={
            "phone": "+1234567890", "picture": "https://x.com/a.jpg", "role": "superadmin"
        })
        assert r.status_code == 200
        u = r.json()
        assert u["phone"] == "+1234567890"
        assert u["role"] == "student"  # role should NOT be changed


# ========== RBAC ==========
class TestRBAC:
    def test_admin_routes_block_student(self, student_client):
        for path in ["/api/admin/dashboard", "/api/admin/submissions",
                     "/api/admin/students", "/api/admin/reports", "/api/admin/sync-log"]:
            r = student_client.get(f"{BASE_URL}{path}")
            assert r.status_code == 403, f"{path} -> {r.status_code}"

    def test_super_routes_block_admin(self, admin_client):
        assert admin_client.get(f"{BASE_URL}/api/superadmin/users").status_code == 403

    def test_protected_routes_need_auth(self, anon_client):
        for path in ["/api/dashboard", "/api/leaderboard", "/api/grades/mine",
                     "/api/notifications", "/api/admin/dashboard", "/api/superadmin/users"]:
            r = anon_client.get(f"{BASE_URL}{path}")
            assert r.status_code == 401, f"{path} -> {r.status_code}"
