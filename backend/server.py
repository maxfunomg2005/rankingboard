"""Rector Stipend Portal — Backend"""
import os
import uuid
import random
import secrets
import logging
import requests
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import List, Optional

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Response, UploadFile, File, Form, Query, Header
from fastapi.responses import Response as FastAPIResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')
APP_NAME = os.environ.get('APP_NAME', 'rector-stipend')

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI()
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("rector")

# ========== STORAGE ==========
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
storage_key = None

def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        storage_key = None
    return storage_key

def _require_storage_key():
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Object storage unavailable")
    return key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = _require_storage_key()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = _require_storage_key()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# ========== SCORING CONFIG ==========
DEFAULT_CRITERIA = {
    "social": {
        "max": 25,
        "types": {
            "national_journal": {"label": "Published article in national journal", "pts": 20},
            "university_journal": {"label": "Published article in university journal", "pts": 10},
            "competition_1st": {"label": "External competition 1st place", "pts": 20},
            "competition_2nd": {"label": "External competition 2nd place", "pts": 15},
            "competition_3rd": {"label": "External competition 3rd place", "pts": 10},
            "volunteer": {"label": "Certified community volunteer work", "pts": 8},
            "council_lead": {"label": "Student council leadership", "pts": 12},
            "event_participation": {"label": "University event participation", "pts": 3},
        }
    },
    "sports": {
        "max": 20,
        "types": {
            "national_gold": {"label": "National championship - gold", "pts": 20},
            "national_silver_bronze": {"label": "National championship - silver/bronze", "pts": 16},
            "regional_gold": {"label": "Regional championship - gold", "pts": 14},
            "regional_silver_bronze": {"label": "Regional championship - silver/bronze", "pts": 10},
            "university_medal": {"label": "University championship medal", "pts": 8},
            "team_member": {"label": "University sports team member", "pts": 5},
            "participation": {"label": "Participation certificate", "pts": 2},
        }
    },
    "courses": {
        "max": 15,
        "types": {
            "pro_cert": {"label": "Professional certification (AWS/Google/MS)", "pts": 15},
            "specialization": {"label": "Coursera/edX specialization", "pts": 12},
            "single_course": {"label": "Single Coursera/edX course", "pts": 6},
            "bootcamp": {"label": "Bootcamp completion", "pts": 8},
            "workshop": {"label": "Workshop certificate", "pts": 4},
        }
    },
    "academic": {"max": 40}
}

# ========== MODELS ==========
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    role: str = "student"  # student | admin | superadmin
    student_id: Optional[str] = None
    faculty: Optional[str] = None
    year_of_study: Optional[int] = None
    phone: Optional[str] = None
    is_active: bool = True
    created_at: str

# ========== AUTH ==========
async def get_user_from_session(request: Request) -> Optional[dict]:
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        return None
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user

async def require_user(request: Request) -> dict:
    user = await get_user_from_session(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

async def require_admin(request: Request) -> dict:
    user = await require_user(request)
    if user.get("role") not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

async def require_superadmin(request: Request) -> dict:
    user = await require_user(request)
    if user.get("role") != "superadmin":
        raise HTTPException(status_code=403, detail="Super admin access required")
    return user

# ========== AUTH ROUTES ==========
@api.post("/auth/session")
async def create_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    resp = requests.get(
        "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
        headers={"X-Session-ID": session_id}, timeout=15
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    data = resp.json()
    email = data["email"]
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        # refresh name/picture
        await db.users.update_one({"user_id": user_id}, {"$set": {"name": data["name"], "picture": data.get("picture")}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        # First user becomes superadmin; subsequent students by default
        count = await db.users.count_documents({})
        role = "superadmin" if count == 0 else "student"
        new_user = {
            "user_id": user_id,
            "email": email,
            "name": data["name"],
            "picture": data.get("picture"),
            "role": role,
            "student_id": f"STU{secrets.randbelow(90000) + 10000}",
            "faculty": "Engineering",
            "year_of_study": 2,
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.users.insert_one(new_user)
        # Initialize a score record for current semester
        sem = await get_active_semester()
        if sem:
            await db.scores.insert_one({
                "student_id": user_id,
                "semester_id": sem["id"],
                "academic_pts": 0, "social_pts": 0, "sports_pts": 0, "courses_pts": 0,
                "total_pts": 0, "rank": 0,
                "updated_at": datetime.now(timezone.utc).isoformat()
            })
    token = data["session_token"]
    expires = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": token,
        "expires_at": expires.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    response.set_cookie(
        key="session_token", value=token,
        httponly=True, secure=True, samesite="none",
        path="/", max_age=7*24*3600
    )
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user}

@api.get("/auth/me")
async def me(user: dict = Depends(require_user)):
    return user

@api.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}

# ========== HELPERS ==========
async def get_active_semester():
    sem = await db.semesters.find_one({"is_active": True}, {"_id": 0})
    return sem

async def get_criteria():
    c = await db.criteria.find_one({"id": "default"}, {"_id": 0})
    if c:
        return c["data"]
    return DEFAULT_CRITERIA

def gpa_to_pts(gpa: float) -> int:
    if gpa >= 4.0:
        return 40
    if gpa >= 3.5:
        return 30
    if gpa >= 3.0:
        return 20
    return 10

async def recompute_score(student_id: str):
    sem = await get_active_semester()
    if not sem:
        return
    # academic
    grades = await db.grades.find({"student_id": student_id, "semester_id": sem["id"]}, {"_id": 0}).to_list(200)
    if grades:
        total_pts = sum(g["grade_points"] * g["credit_hours"] for g in grades)
        total_credits = sum(g["credit_hours"] for g in grades)
        gpa = round(total_pts / total_credits, 2) if total_credits else 0
    else:
        gpa = 0
    academic_pts = gpa_to_pts(gpa)
    # submissions approved
    subs = await db.submissions.find({
        "student_id": student_id, "semester_id": sem["id"], "status": "approved"
    }, {"_id": 0}).to_list(500)
    criteria = await get_criteria()
    cat_pts = {"social": 0, "sports": 0, "courses": 0}
    for s in subs:
        cat = s["category"]
        if cat in cat_pts:
            cat_pts[cat] += s.get("points_awarded", 0)
    # cap
    for cat in cat_pts:
        cat_pts[cat] = min(cat_pts[cat], criteria[cat]["max"])
    total = academic_pts + sum(cat_pts.values())
    await db.scores.update_one(
        {"student_id": student_id, "semester_id": sem["id"]},
        {"$set": {
            "academic_pts": academic_pts,
            "social_pts": cat_pts["social"],
            "sports_pts": cat_pts["sports"],
            "courses_pts": cat_pts["courses"],
            "total_pts": total,
            "gpa": gpa,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    await recompute_ranks()

async def recompute_ranks():
    sem = await get_active_semester()
    if not sem:
        return
    scores = await db.scores.find({"semester_id": sem["id"]}, {"_id": 0}).sort("total_pts", -1).to_list(5000)
    for i, s in enumerate(scores):
        await db.scores.update_one(
            {"student_id": s["student_id"], "semester_id": sem["id"]},
            {"$set": {"rank": i + 1}}
        )

# ========== DASHBOARD ==========
@api.get("/dashboard")
async def dashboard(user: dict = Depends(require_user)):
    sem = await get_active_semester()
    if not sem:
        return {"semester": None}
    score = await db.scores.find_one({"student_id": user["user_id"], "semester_id": sem["id"]}, {"_id": 0})
    if not score:
        await db.scores.insert_one({
            "student_id": user["user_id"], "semester_id": sem["id"],
            "academic_pts": 0, "social_pts": 0, "sports_pts": 0, "courses_pts": 0,
            "total_pts": 0, "rank": 0, "gpa": 0,
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
        score = await db.scores.find_one({"student_id": user["user_id"], "semester_id": sem["id"]}, {"_id": 0})
    total_students = await db.users.count_documents({"role": "student", "is_active": True})
    # points to top 10
    top10 = await db.scores.find({"semester_id": sem["id"]}, {"_id": 0}).sort("total_pts", -1).limit(10).to_list(10)
    threshold = top10[-1]["total_pts"] if len(top10) >= 10 else 0
    # recent activity
    recent = await db.submissions.find(
        {"student_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).limit(5).to_list(5)
    return {
        "semester": sem,
        "score": score,
        "total_students": total_students,
        "top10_threshold": threshold,
        "points_to_top10": max(0, threshold - score["total_pts"] + 0.1) if threshold > score["total_pts"] else 0,
        "recent_activity": recent,
    }

# ========== LEADERBOARD ==========
@api.get("/leaderboard")
async def leaderboard(user: dict = Depends(require_user), semester_id: Optional[str] = None, sort: str = "total"):
    sem = None
    if semester_id:
        sem = await db.semesters.find_one({"id": semester_id}, {"_id": 0})
    if not sem:
        sem = await get_active_semester()
    if not sem:
        return {"entries": [], "semester": None}
    sort_field = {"total": "total_pts", "academic": "academic_pts", "social": "social_pts", "sports": "sports_pts", "courses": "courses_pts"}.get(sort, "total_pts")
    scores = await db.scores.find({"semester_id": sem["id"]}, {"_id": 0}).sort(sort_field, -1).to_list(5000)
    user_ids = [s["student_id"] for s in scores]
    users_map = {}
    if user_ids:
        async for u in db.users.find({"user_id": {"$in": user_ids}}, {"_id": 0}):
            users_map[u["user_id"]] = u
    entries = []
    for i, s in enumerate(scores):
        u = users_map.get(s["student_id"])
        if not u:
            continue
        rank = i + 1
        is_me = u["user_id"] == user["user_id"]
        anonymize = rank > 20 and not is_me and user.get("role") == "student"
        name = u["name"]
        if anonymize:
            parts = name.split()
            name = f"{parts[0][0]}. {parts[-1]}" if len(parts) > 1 else f"{name[0]}."
        entry = {
            "rank": rank,
            "user_id": u["user_id"],
            "name": name,
            "faculty": u.get("faculty") or "—",
            "picture": u.get("picture"),
            "total_pts": s["total_pts"] if not anonymize else None,
            "academic_pts": s["academic_pts"] if not anonymize else None,
            "social_pts": s["social_pts"] if not anonymize else None,
            "sports_pts": s["sports_pts"] if not anonymize else None,
            "courses_pts": s["courses_pts"] if not anonymize else None,
            "is_me": is_me,
            "anonymized": anonymize,
            "nominated": rank <= (sem.get("top_n", 10) if sem else 10),
        }
        entries.append(entry)
    return {"entries": entries, "semester": sem, "top_n": sem.get("top_n", 10)}

@api.get("/semesters")
async def list_semesters(user: dict = Depends(require_user)):
    return await db.semesters.find({}, {"_id": 0}).sort("start_date", -1).to_list(100)

# ========== SUBMISSIONS ==========
@api.get("/submissions/mine")
async def my_submissions(user: dict = Depends(require_user), status: Optional[str] = None):
    q = {"student_id": user["user_id"]}
    if status and status != "all":
        q["status"] = status
    subs = await db.submissions.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return subs

@api.post("/submissions")
async def create_submission(
    category: str = Form(...),
    achievement_type: str = Form(...),
    title: str = Form(...),
    organization: str = Form(...),
    date_achieved: str = Form(...),
    description: str = Form(""),
    file: UploadFile = File(...),
    user: dict = Depends(require_user)
):
    sem = await get_active_semester()
    if not sem:
        raise HTTPException(status_code=400, detail="No active semester")
    # deadline check
    deadline = sem.get("submission_deadline")
    if deadline:
        dl = datetime.fromisoformat(deadline).replace(tzinfo=timezone.utc) if "T" in deadline else datetime.fromisoformat(deadline + "T23:59:59+00:00")
        if datetime.now(timezone.utc) > dl:
            raise HTTPException(status_code=400, detail="Submission deadline passed")
    criteria = await get_criteria()
    if category not in ("social", "sports", "courses"):
        raise HTTPException(status_code=400, detail="Invalid category")
    if achievement_type not in criteria[category]["types"]:
        raise HTTPException(status_code=400, detail="Invalid achievement type")
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")
    ext = file.filename.split(".")[-1].lower() if "." in file.filename else "bin"
    path = f"{APP_NAME}/uploads/{user['user_id']}/{uuid.uuid4()}.{ext}"
    result = put_object(path, data, file.content_type or "application/octet-stream")
    sub_id = f"sub_{uuid.uuid4().hex[:12]}"
    suggested_pts = criteria[category]["types"][achievement_type]["pts"]
    await db.submissions.insert_one({
        "id": sub_id,
        "student_id": user["user_id"],
        "semester_id": sem["id"],
        "category": category,
        "achievement_type": achievement_type,
        "title": title,
        "organization": organization,
        "date_achieved": date_achieved,
        "description": description,
        "file_path": result["path"],
        "file_name": file.filename,
        "file_type": file.content_type,
        "status": "pending",
        "suggested_pts": suggested_pts,
        "points_awarded": 0,
        "admin_note": "",
        "reviewed_by": None,
        "reviewed_at": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    await db.notifications.insert_one({
        "id": f"n_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "type": "submission_created",
        "message": f"Submission '{title}' received. Awaiting review.",
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"id": sub_id, "status": "pending"}

@api.get("/files/{path:path}")
async def file_serve(path: str, user: dict = Depends(require_user)):
    data, ct = get_object(path)
    return FastAPIResponse(content=data, media_type=ct)

# ========== GRADES ==========
@api.get("/grades/mine")
async def my_grades(user: dict = Depends(require_user), semester_id: Optional[str] = None):
    sem = None
    if semester_id:
        sem = await db.semesters.find_one({"id": semester_id}, {"_id": 0})
    if not sem:
        sem = await get_active_semester()
    if not sem:
        return {"grades": [], "gpa": 0, "academic_pts": 0, "semester": None}
    grades = await db.grades.find({"student_id": user["user_id"], "semester_id": sem["id"]}, {"_id": 0}).to_list(100)
    if grades:
        total_pts = sum(g["grade_points"] * g["credit_hours"] for g in grades)
        total_credits = sum(g["credit_hours"] for g in grades)
        gpa = round(total_pts / total_credits, 2) if total_credits else 0
    else:
        gpa = 0
    return {"grades": grades, "gpa": gpa, "academic_pts": gpa_to_pts(gpa), "semester": sem}

# ========== NOTIFICATIONS ==========
@api.get("/notifications")
async def notifications(user: dict = Depends(require_user)):
    items = await db.notifications.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    unread = await db.notifications.count_documents({"user_id": user["user_id"], "is_read": False})
    return {"items": items, "unread": unread}

@api.post("/notifications/read-all")
async def mark_all_read(user: dict = Depends(require_user)):
    await db.notifications.update_many({"user_id": user["user_id"]}, {"$set": {"is_read": True}})
    return {"ok": True}

# ========== ANNOUNCEMENTS ==========
@api.get("/announcements")
async def list_announcements(user: dict = Depends(require_user)):
    now = datetime.now(timezone.utc).isoformat()
    items = await db.announcements.find(
        {"$or": [{"expires_at": None}, {"expires_at": {"$gt": now}}]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return items

# ========== ME PROFILE UPDATE ==========
@api.put("/me")
async def update_me(request: Request, user: dict = Depends(require_user)):
    body = await request.json()
    allowed = {"phone", "picture"}
    update = {k: v for k, v in body.items() if k in allowed}
    if update:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": update})
    return await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})

# ========== ADMIN ==========
@api.get("/admin/dashboard")
async def admin_dashboard(user: dict = Depends(require_admin)):
    sem = await get_active_semester()
    total_students = await db.users.count_documents({"role": "student"})
    pending = await db.submissions.count_documents({"status": "pending"})
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    approved_week = await db.submissions.count_documents({"status": "approved", "reviewed_at": {"$gte": week_ago}})
    rejected_week = await db.submissions.count_documents({"status": "rejected", "reviewed_at": {"$gte": week_ago}})
    recent = await db.submissions.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)
    top = await db.scores.find({"semester_id": sem["id"] if sem else ""}, {"_id": 0}).sort("total_pts", -1).limit(10).to_list(10)
    # enrich
    user_ids = [s["student_id"] for s in top] + [r["student_id"] for r in recent]
    users_map = {}
    if user_ids:
        async for u in db.users.find({"user_id": {"$in": user_ids}}, {"_id": 0}):
            users_map[u["user_id"]] = {"name": u["name"], "faculty": u.get("faculty"), "student_id": u.get("student_id")}
    for r in recent:
        r["student"] = users_map.get(r["student_id"], {})
    for t in top:
        t["student"] = users_map.get(t["student_id"], {})
    return {
        "semester": sem,
        "stats": {"total_students": total_students, "pending": pending, "approved_week": approved_week, "rejected_week": rejected_week},
        "recent": recent,
        "top": top,
    }

@api.get("/admin/submissions")
async def admin_submissions(
    user: dict = Depends(require_admin),
    status: Optional[str] = None, category: Optional[str] = None,
    faculty: Optional[str] = None, search: Optional[str] = None,
):
    q = {}
    if status and status != "all":
        q["status"] = status
    if category and category != "all":
        q["category"] = category
    subs = await db.submissions.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    user_ids = list({s["student_id"] for s in subs})
    users_map = {}
    if user_ids:
        async for u in db.users.find({"user_id": {"$in": user_ids}}, {"_id": 0}):
            users_map[u["user_id"]] = u
    out = []
    for s in subs:
        u = users_map.get(s["student_id"], {})
        if faculty and faculty != "all" and u.get("faculty") != faculty:
            continue
        if search:
            sv = search.lower()
            hay = f"{u.get('name','')} {u.get('student_id','')}".lower()
            if sv not in hay:
                continue
        s["student"] = {"name": u.get("name"), "student_id": u.get("student_id"), "faculty": u.get("faculty")}
        out.append(s)
    return out

@api.post("/admin/submissions/{sub_id}/approve")
async def approve_submission(sub_id: str, request: Request, user: dict = Depends(require_admin)):
    body = await request.json() if await _has_body(request) else {}
    pts = body.get("points_awarded")
    sub = await db.submissions.find_one({"id": sub_id}, {"_id": 0})
    if not sub:
        raise HTTPException(status_code=404, detail="Not found")
    if sub["student_id"] == user["user_id"]:
        raise HTTPException(status_code=400, detail="Cannot approve own submission")
    awarded = pts if pts is not None else sub["suggested_pts"]
    await db.submissions.update_one({"id": sub_id}, {"$set": {
        "status": "approved",
        "points_awarded": awarded,
        "reviewed_by": user["user_id"],
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }})
    await recompute_score(sub["student_id"])
    await db.notifications.insert_one({
        "id": f"n_{uuid.uuid4().hex[:12]}",
        "user_id": sub["student_id"],
        "type": "submission_approved",
        "message": f"Approved: '{sub['title']}' (+{awarded} pts)",
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"ok": True}

async def _has_body(request: Request) -> bool:
    try:
        b = await request.body()
        return bool(b)
    except Exception:
        return False

@api.post("/admin/submissions/{sub_id}/reject")
async def reject_submission(sub_id: str, request: Request, user: dict = Depends(require_admin)):
    body = await request.json()
    reason = body.get("reason", "")
    if not reason.strip():
        raise HTTPException(status_code=400, detail="Reason required")
    sub = await db.submissions.find_one({"id": sub_id}, {"_id": 0})
    if not sub:
        raise HTTPException(status_code=404, detail="Not found")
    await db.submissions.update_one({"id": sub_id}, {"$set": {
        "status": "rejected",
        "admin_note": reason,
        "reviewed_by": user["user_id"],
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }})
    await db.notifications.insert_one({
        "id": f"n_{uuid.uuid4().hex[:12]}",
        "user_id": sub["student_id"],
        "type": "submission_rejected",
        "message": f"Rejected: '{sub['title']}' — {reason}",
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"ok": True}

@api.get("/admin/students")
async def admin_students(user: dict = Depends(require_admin)):
    users = await db.users.find({"role": "student"}, {"_id": 0}).to_list(5000)
    sem = await get_active_semester()
    scores_map = {}
    if sem:
        async for s in db.scores.find({"semester_id": sem["id"]}, {"_id": 0}):
            scores_map[s["student_id"]] = s
    for u in users:
        s = scores_map.get(u["user_id"])
        u["total_pts"] = s["total_pts"] if s else 0
        u["rank"] = s["rank"] if s else 0
    return users

@api.post("/admin/students/{user_id}/toggle")
async def toggle_student(user_id: str, user: dict = Depends(require_admin)):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    await db.users.update_one({"user_id": user_id}, {"$set": {"is_active": not u.get("is_active", True)}})
    return {"ok": True}

@api.get("/admin/students/{user_id}")
async def admin_student_detail(user_id: str, user: dict = Depends(require_admin)):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not u:
        raise HTTPException(404, "Not found")
    sem = await get_active_semester()
    score = await db.scores.find_one({"student_id": user_id, "semester_id": sem["id"] if sem else ""}, {"_id": 0})
    grades = await db.grades.find({"student_id": user_id, "semester_id": sem["id"] if sem else ""}, {"_id": 0}).to_list(100)
    subs = await db.submissions.find({"student_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"user": u, "score": score, "grades": grades, "submissions": subs}

# ========== GRADE SYNC ==========
@api.post("/admin/grade-sync")
async def grade_sync(user: dict = Depends(require_admin)):
    sem = await get_active_semester()
    if not sem:
        raise HTTPException(400, "No active semester")
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(5000)
    subjects = [
        ("Advanced Mathematics", 4), ("Algorithms & Data Structures", 4),
        ("Database Systems", 3), ("Machine Learning", 3),
        ("Software Engineering", 3), ("Technical Writing", 2),
    ]
    letter_map = {"A": 4.0, "A-": 3.7, "B+": 3.3, "B": 3.0, "B-": 2.7, "C+": 2.3, "C": 2.0}
    updated = 0
    for stu in students:
        await db.grades.delete_many({"student_id": stu["user_id"], "semester_id": sem["id"]})
        for subj, cr in subjects:
            letter = random.choice(list(letter_map.keys()))
            await db.grades.insert_one({
                "id": f"g_{uuid.uuid4().hex[:10]}",
                "student_id": stu["user_id"],
                "semester_id": sem["id"],
                "subject_name": subj,
                "credit_hours": cr,
                "grade_letter": letter,
                "grade_points": letter_map[letter],
                "synced_at": datetime.now(timezone.utc).isoformat(),
            })
        await recompute_score(stu["user_id"])
        updated += 1
    await db.sync_log.insert_one({
        "id": f"sync_{uuid.uuid4().hex[:10]}",
        "ran_at": datetime.now(timezone.utc).isoformat(),
        "records_updated": updated,
        "triggered_by": user["user_id"],
    })
    return {"updated": updated}

@api.get("/admin/sync-log")
async def sync_log(user: dict = Depends(require_admin)):
    return await db.sync_log.find({}, {"_id": 0}).sort("ran_at", -1).limit(20).to_list(20)

# ========== REPORTS ==========
@api.get("/admin/reports")
async def reports(user: dict = Depends(require_admin)):
    sem = await get_active_semester()
    if not sem:
        return {"semester": None}
    scores = await db.scores.find({"semester_id": sem["id"]}, {"_id": 0}).to_list(5000)
    # distribution
    buckets = [0] * 11
    for s in scores:
        idx = min(10, int(s["total_pts"] // 10))
        buckets[idx] += 1
    # category averages
    if scores:
        avg = {
            "academic": round(sum(s["academic_pts"] for s in scores) / len(scores), 1),
            "social": round(sum(s["social_pts"] for s in scores) / len(scores), 1),
            "sports": round(sum(s["sports_pts"] for s in scores) / len(scores), 1),
            "courses": round(sum(s["courses_pts"] for s in scores) / len(scores), 1),
        }
    else:
        avg = {"academic": 0, "social": 0, "sports": 0, "courses": 0}
    # faculty comparison
    user_ids = [s["student_id"] for s in scores]
    fac_totals = {}
    fac_counts = {}
    async for u in db.users.find({"user_id": {"$in": user_ids}}, {"_id": 0}):
        for s in scores:
            if s["student_id"] == u["user_id"]:
                f = u.get("faculty") or "Unknown"
                fac_totals[f] = fac_totals.get(f, 0) + s["total_pts"]
                fac_counts[f] = fac_counts.get(f, 0) + 1
    faculty = [{"faculty": f, "avg": round(fac_totals[f]/fac_counts[f], 1)} for f in fac_totals]
    # top 10 nominees
    top = sorted(scores, key=lambda x: -x["total_pts"])[:sem.get("top_n", 10)]
    return {"distribution": buckets, "category_avg": avg, "faculty": faculty, "top_nominees": top, "semester": sem}

# ========== SUPER ADMIN ==========
@api.get("/criteria")
async def get_criteria_route(user: dict = Depends(require_user)):
    return await get_criteria()

@api.put("/criteria")
async def update_criteria(request: Request, user: dict = Depends(require_superadmin)):
    data = await request.json()
    await db.criteria.update_one({"id": "default"}, {"$set": {"id": "default", "data": data}}, upsert=True)
    return {"ok": True}

@api.get("/superadmin/users")
async def sa_users(user: dict = Depends(require_superadmin)):
    return await db.users.find({}, {"_id": 0}).to_list(5000)

@api.post("/superadmin/users/{user_id}/role")
async def sa_set_role(user_id: str, request: Request, user: dict = Depends(require_superadmin)):
    body = await request.json()
    role = body.get("role")
    if role not in ("student", "admin", "superadmin"):
        raise HTTPException(400, "Invalid role")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": role}})
    return {"ok": True}

@api.post("/superadmin/users/{user_id}/toggle")
async def sa_toggle(user_id: str, user: dict = Depends(require_superadmin)):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    await db.users.update_one({"user_id": user_id}, {"$set": {"is_active": not u.get("is_active", True)}})
    return {"ok": True}

@api.post("/superadmin/announcements")
async def create_announcement(request: Request, user: dict = Depends(require_superadmin)):
    body = await request.json()
    aid = f"ann_{uuid.uuid4().hex[:10]}"
    await db.announcements.insert_one({
        "id": aid,
        "title": body["title"],
        "body": body["body"],
        "is_urgent": bool(body.get("is_urgent", False)),
        "expires_at": body.get("expires_at"),
        "created_by": user["user_id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"id": aid}

@api.delete("/superadmin/announcements/{ann_id}")
async def delete_ann(ann_id: str, user: dict = Depends(require_superadmin)):
    await db.announcements.delete_one({"id": ann_id})
    return {"ok": True}

@api.get("/superadmin/semesters")
async def sa_semesters(user: dict = Depends(require_superadmin)):
    return await db.semesters.find({}, {"_id": 0}).sort("start_date", -1).to_list(100)

@api.put("/superadmin/semesters/{sem_id}")
async def sa_update_sem(sem_id: str, request: Request, user: dict = Depends(require_superadmin)):
    body = await request.json()
    update = {k: v for k, v in body.items() if k in ("name", "start_date", "end_date", "submission_deadline", "top_n", "is_active")}
    await db.semesters.update_one({"id": sem_id}, {"$set": update})
    return {"ok": True}

# ========== STARTUP / SEED ==========
FACULTIES = ["Engineering", "Medicine", "Business", "Arts & Humanities", "Sciences", "Law"]
FIRST_NAMES = ["Aisha", "Liam", "Noah", "Sofia", "Elena", "Kenji", "Priya", "Mateo", "Zara", "Leo", "Maya", "Omar", "Ivy", "Jian", "Ana", "Ethan", "Sara", "Daniel", "Nora", "Max", "Leila", "Marco", "Yuki", "Hana", "Theo", "Isla", "Adam", "Mira", "Arjun", "Ren", "Clara", "Finn", "Aya", "Raj", "Luna"]
LAST_NAMES = ["Kim", "Patel", "Ivanov", "Silva", "Abdullah", "Chen", "Dubois", "Rossi", "Park", "Nasir", "Okafor", "Müller", "Suzuki", "Fernandez", "Andersson", "Tanaka", "Sato", "Kumar", "Hassan", "Johansson"]

async def seed_if_empty():
    if await db.semesters.count_documents({}) == 0:
        now = datetime.now(timezone.utc)
        sid = f"sem_{uuid.uuid4().hex[:8]}"
        await db.semesters.insert_one({
            "id": sid,
            "name": "Spring 2026",
            "start_date": (now - timedelta(days=30)).isoformat(),
            "end_date": (now + timedelta(days=90)).isoformat(),
            "submission_deadline": (now + timedelta(days=60)).isoformat(),
            "top_n": 10,
            "is_active": True,
        })
        prev_sid = f"sem_{uuid.uuid4().hex[:8]}"
        await db.semesters.insert_one({
            "id": prev_sid, "name": "Fall 2025",
            "start_date": (now - timedelta(days=220)).isoformat(),
            "end_date": (now - timedelta(days=60)).isoformat(),
            "submission_deadline": (now - timedelta(days=80)).isoformat(),
            "top_n": 10, "is_active": False,
        })

    if await db.users.count_documents({"role": "student"}) == 0:
        sem = await get_active_semester()
        # seed admin + superadmin
        admin_id = f"user_{uuid.uuid4().hex[:12]}"
        sa_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_many([
            {"user_id": admin_id, "email": "admin@university.edu", "name": "Admin Staff",
             "role": "admin", "faculty": "Administration", "is_active": True,
             "created_at": datetime.now(timezone.utc).isoformat()},
            {"user_id": sa_id, "email": "rector@university.edu", "name": "Rector's Office",
             "role": "superadmin", "faculty": "Administration", "is_active": True,
             "created_at": datetime.now(timezone.utc).isoformat()},
        ])
        # seed 40 students
        letter_map = {"A": 4.0, "A-": 3.7, "B+": 3.3, "B": 3.0, "B-": 2.7, "C+": 2.3, "C": 2.0}
        subjects = [("Advanced Mathematics", 4), ("Algorithms & Data Structures", 4), ("Database Systems", 3), ("Machine Learning", 3), ("Software Engineering", 3), ("Technical Writing", 2)]
        for i in range(40):
            uid = f"user_{uuid.uuid4().hex[:12]}"
            fn = random.choice(FIRST_NAMES)
            ln = random.choice(LAST_NAMES)
            await db.users.insert_one({
                "user_id": uid,
                "email": f"{fn.lower()}.{ln.lower()}{i}@university.edu",
                "name": f"{fn} {ln}",
                "role": "student",
                "student_id": f"STU{10000+i}",
                "faculty": random.choice(FACULTIES),
                "year_of_study": random.randint(1, 4),
                "picture": f"https://i.pravatar.cc/150?img={i+1}",
                "is_active": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
            # grades
            for subj, cr in subjects:
                letter = random.choice(list(letter_map.keys()))
                await db.grades.insert_one({
                    "id": f"g_{uuid.uuid4().hex[:10]}",
                    "student_id": uid, "semester_id": sem["id"],
                    "subject_name": subj, "credit_hours": cr,
                    "grade_letter": letter, "grade_points": letter_map[letter],
                    "synced_at": datetime.now(timezone.utc).isoformat(),
                })
            # random social/sports/courses pts
            social = random.randint(0, 25)
            sports = random.randint(0, 20)
            courses = random.randint(0, 15)
            # recompute will set from grades; pre-add
            await db.scores.insert_one({
                "student_id": uid, "semester_id": sem["id"],
                "academic_pts": 0,
                "social_pts": social, "sports_pts": sports, "courses_pts": courses,
                "total_pts": 0, "rank": 0, "gpa": 0,
                "updated_at": datetime.now(timezone.utc).isoformat()
            })
            # Also seed a couple sample submissions
            cats = ["social", "sports", "courses"]
            titles = {
                "social": ("Volunteer at City Food Bank", "volunteer", "City Food Bank"),
                "sports": ("Regional Basketball Silver", "regional_silver_bronze", "Regional League"),
                "courses": ("AWS Cloud Practitioner", "pro_cert", "Amazon Web Services"),
            }
            for cat in random.sample(cats, 2):
                title, atype, org = titles[cat]
                await db.submissions.insert_one({
                    "id": f"sub_{uuid.uuid4().hex[:12]}",
                    "student_id": uid, "semester_id": sem["id"],
                    "category": cat, "achievement_type": atype,
                    "title": title, "organization": org,
                    "date_achieved": (datetime.now(timezone.utc) - timedelta(days=random.randint(1, 60))).date().isoformat(),
                    "description": "", "file_path": "", "file_name": "certificate.pdf", "file_type": "application/pdf",
                    "status": random.choice(["approved", "pending", "approved"]),
                    "suggested_pts": 10, "points_awarded": 10,
                    "admin_note": "", "reviewed_by": admin_id,
                    "reviewed_at": datetime.now(timezone.utc).isoformat(),
                    "created_at": datetime.now(timezone.utc).isoformat(),
                })
        # Compute scores based on grades
        async for u in db.users.find({"role": "student"}, {"_id": 0}):
            # simpler recompute — fetch grades once
            grs = await db.grades.find({"student_id": u["user_id"], "semester_id": sem["id"]}, {"_id": 0}).to_list(100)
            total_pts = sum(g["grade_points"] * g["credit_hours"] for g in grs)
            total_cr = sum(g["credit_hours"] for g in grs)
            gpa = round(total_pts/total_cr, 2) if total_cr else 0
            ap = gpa_to_pts(gpa)
            sc = await db.scores.find_one({"student_id": u["user_id"], "semester_id": sem["id"]}, {"_id": 0})
            total = ap + sc["social_pts"] + sc["sports_pts"] + sc["courses_pts"]
            await db.scores.update_one(
                {"student_id": u["user_id"], "semester_id": sem["id"]},
                {"$set": {"academic_pts": ap, "gpa": gpa, "total_pts": total}}
            )
        await recompute_ranks()

@app.on_event("startup")
async def startup():
    init_storage()
    await seed_if_empty()
    logger.info("Startup complete")

app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
